//! A signed frontend bundle is selected before the first webview is created.
use crate::update_signing::{read_bounded, Envelope, DOCUMENT_LIMIT, VERSION};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    borrow::Cow,
    collections::BTreeMap,
    io::{Cursor, Read},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};
use tauri::{
    utils::assets::{AssetKey, AssetsIter, CspHash},
    AppHandle, Assets, Emitter, Runtime,
};

const FEED: &str = "https://raw.githubusercontent.com/nimalekyt-bit/woods-island/ui-hotfixes";
const MAX_ARCHIVE: usize = 8 * 1024 * 1024;
const MAX_EXPANDED: usize = 24 * 1024 * 1024;
const MAX_FILE: usize = 6 * 1024 * 1024;
const MAX_CACHE: usize = MAX_ARCHIVE.div_ceil(3) * 4 + DOCUMENT_LIMIT;
const PAGES: [&str; 6] = [
    "index.html",
    "settings.html",
    "overlay.html",
    "editor.html",
    "web-ai.html",
    "snow.html",
];
static BOOT_PENDING: AtomicBool = AtomicBool::new(false);
static STATE: Mutex<State> = Mutex::new(State {
    active: None,
    pending: None,
    rejected: None,
    offer: None,
    boot: Journal::empty(),
    error: None,
});
static OPERATION: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Manifest {
    kind: String,
    schema_version: u32,
    base_version: String,
    revision: u32,
    bytes: usize,
    sha256: String,
}

impl Manifest {
    fn valid(&self, version: &str) -> bool {
        self.kind == "woods-island-ui-patch"
            && self.schema_version == 1
            && self.base_version == version
            && self.revision > 0
            && (1..=MAX_ARCHIVE).contains(&self.bytes)
            && self.sha256.len() == 64
            && self
                .sha256
                .bytes()
                .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    }

    fn accepts(&self, bytes: &[u8]) -> bool {
        bytes.len() == self.bytes && format!("{:x}", Sha256::digest(bytes)) == self.sha256
    }
}

#[derive(Clone)]
struct Offer {
    envelope: Envelope,
    manifest: Manifest,
}

impl Offer {
    fn from_signed(envelope: Envelope) -> Result<Self, &'static str> {
        let manifest: Manifest = envelope.verify().ok_or("signature")?;
        if !manifest.valid(VERSION) {
            return Err("invalidRelease");
        }
        Ok(Self { envelope, manifest })
    }
}

#[derive(Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Cache {
    envelope: Envelope,
    archive: String,
}

#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
struct Journal {
    confirmed: u32,
    rejected: u32,
    attempting: Option<u32>,
}

impl Journal {
    const fn empty() -> Self {
        Self {
            confirmed: 0,
            rejected: 0,
            attempting: None,
        }
    }

    fn recover(&mut self) -> Option<u32> {
        let failed = self.attempting.take()?;
        self.rejected = self.rejected.max(failed);
        Some(failed)
    }

    fn can_apply(self, revision: u32) -> bool {
        revision > self.rejected && revision >= self.confirmed
    }

    fn confirm(&mut self, revision: u32) {
        self.confirmed = self.confirmed.max(revision);
        self.attempting = None;
    }
}

struct State {
    active: Option<u32>,
    pending: Option<u32>,
    rejected: Option<u32>,
    offer: Option<Offer>,
    boot: Journal,
    error: Option<&'static str>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Snapshot {
    supported: bool,
    active: Option<u32>,
    pending: Option<u32>,
    rejected: Option<u32>,
    available: Option<u32>,
    error: Option<&'static str>,
}

fn state() -> std::sync::MutexGuard<'static, State> {
    STATE.lock().unwrap_or_else(|error| error.into_inner())
}

fn directory() -> PathBuf {
    crate::storage::get_storage_dir()
        .join("ui-patches")
        .join(VERSION)
}

fn supported() -> bool {
    !tauri::is_dev() && crate::updates::can_install()
}

fn snapshot() -> Snapshot {
    let supported = supported();
    let state = state();
    Snapshot {
        supported,
        active: state.active,
        pending: state.pending,
        rejected: state.rejected,
        available: state.offer.as_ref().map(|offer| offer.manifest.revision),
        error: state.error,
    }
}

pub fn status() -> serde_json::Value {
    serde_json::to_value(snapshot()).unwrap_or_default()
}

fn publish(app: &AppHandle) {
    let _ = app.emit("ui-patch:state", snapshot());
}

fn save_journal(path: &Path, journal: Journal) -> Result<(), String> {
    crate::storage::atomic_write(
        &path.join("boot.json"),
        &serde_json::to_vec(&journal).map_err(|error| error.to_string())?,
    )
}

fn valid_asset(name: &str) -> bool {
    if PAGES.contains(&name) || name == "runtime-manifest.json" {
        return true;
    }
    let Some(file) = name.strip_prefix("assets/") else {
        return false;
    };
    !file.is_empty()
        && !file.starts_with('.')
        && file.len() <= 128
        && file
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'_' | b'-'))
        && file.rsplit_once('.').is_some_and(|(_, extension)| {
            matches!(
                extension,
                "js" | "css" | "png" | "webp" | "svg" | "woff" | "woff2" | "jpg" | "ico"
            )
        })
}

#[derive(Deserialize)]
struct RuntimeManifest {
    version: String,
    files: Vec<RuntimeFile>,
}

#[derive(Deserialize)]
struct RuntimeFile {
    path: String,
    bytes: usize,
    sha256: String,
}

struct Bundle {
    files: BTreeMap<String, Vec<u8>>,
}

impl Bundle {
    fn read(bytes: &[u8], manifest: &Manifest) -> Result<Self, &'static str> {
        if !manifest.accepts(bytes) {
            return Err("signature");
        }
        let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).map_err(|_| "invalidRelease")?;
        if zip.len() > 512 {
            return Err("invalidRelease");
        }
        let mut files = BTreeMap::new();
        let mut expanded = 0;
        for index in 0..zip.len() {
            let file = zip.by_index(index).map_err(|_| "invalidRelease")?;
            let name = file.name().to_owned();
            if file.is_dir() && name == "assets/" {
                continue;
            }
            if !file.is_file() || !valid_asset(&name) || file.size() > MAX_FILE as u64 {
                return Err("invalidRelease");
            }
            let limit = MAX_FILE.min(MAX_EXPANDED - expanded);
            if file.size() > limit as u64 {
                return Err("packageTooLarge");
            }
            let mut bytes = Vec::new();
            file.take(limit as u64 + 1)
                .read_to_end(&mut bytes)
                .map_err(|_| "invalidRelease")?;
            if bytes.len() > limit {
                return Err("packageTooLarge");
            }
            expanded += bytes.len();
            if files.insert(name, bytes).is_some() {
                return Err("invalidRelease");
            }
        }
        let record = files.get("runtime-manifest.json").ok_or("invalidRelease")?;
        let runtime: RuntimeManifest =
            serde_json::from_slice(record).map_err(|_| "invalidRelease")?;
        if runtime.version != manifest.base_version
            || runtime.files.len() + 1 != files.len()
            || PAGES.iter().any(|page| !files.contains_key(*page))
        {
            return Err("invalidRelease");
        }
        let mut listed = std::collections::BTreeSet::new();
        for file in &runtime.files {
            let content = files.get(&file.path).ok_or("invalidRelease")?;
            if file.path == "runtime-manifest.json"
                || !listed.insert(&file.path)
                || content.len() != file.bytes
                || format!("{:x}", Sha256::digest(content)) != file.sha256
            {
                return Err("invalidRelease");
            }
        }
        Ok(Self { files })
    }
}

impl<R: Runtime> Assets<R> for Bundle {
    fn get(&self, key: &AssetKey) -> Option<Cow<'_, [u8]>> {
        self.files
            .get(key.as_ref().trim_start_matches('/'))
            .map(|file| Cow::Borrowed(file.as_slice()))
    }

    fn iter(&self) -> Box<AssetsIter<'_>> {
        Box::new(self.files.iter().map(|(name, bytes)| {
            (
                Cow::Borrowed(name.as_str()),
                Cow::Borrowed(bytes.as_slice()),
            )
        }))
    }

    fn csp_hashes(&self, _: &AssetKey) -> Box<dyn Iterator<Item = CspHash<'_>> + '_> {
        Box::new(std::iter::empty())
    }
}

fn cached_bundle(path: &Path, journal: Journal) -> Result<Option<(u32, Bundle)>, &'static str> {
    let bytes = match read_bounded(&path.join("package.json"), MAX_CACHE) {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(_) => return Err("storage"),
    };
    let cache: Cache = serde_json::from_slice(&bytes).map_err(|_| "invalidRelease")?;
    let offer = Offer::from_signed(cache.envelope)?;
    let revision = offer.manifest.revision;
    if !journal.can_apply(revision) {
        return Ok(None);
    }
    let zip = STANDARD
        .decode(cache.archive)
        .map_err(|_| "invalidRelease")?;
    Ok(Some((revision, Bundle::read(&zip, &offer.manifest)?)))
}

pub fn select_assets(context: &mut tauri::Context<tauri::Wry>) {
    // The current desktop build has no CSP hash rewriting for inline assets.
    if !supported() || context.config().app.security.csp.is_some() {
        return;
    }
    let path = directory();
    let mut state = state();
    state.boot = read_bounded(&path.join("boot.json"), 4096)
        .ok()
        .and_then(|raw| serde_json::from_slice(&raw).ok())
        .unwrap_or_else(Journal::empty);
    state.rejected = (state.boot.rejected > 0).then_some(state.boot.rejected);
    if let Some(rejected) = state.boot.recover() {
        state.rejected = Some(rejected);
        if save_journal(&path, state.boot).is_err() {
            state.error = Some("storage");
            return;
        }
    }
    match cached_bundle(&path, state.boot) {
        Ok(Some((revision, bundle))) => {
            state.boot.attempting = Some(revision);
            if save_journal(&path, state.boot).is_err() {
                state.error = Some("storage");
                return;
            }
            context.set_assets(Box::new(bundle));
            state.active = Some(revision);
            BOOT_PENDING.store(true, Ordering::Release);
        }
        Ok(None) => {}
        Err(error) => state.error = Some(error),
    }
}

pub fn mark_ready() {
    if !BOOT_PENDING.swap(false, Ordering::AcqRel) {
        return;
    }
    let mut state = state();
    if let Some(revision) = state.active {
        state.boot.confirm(revision);
        if save_journal(&directory(), state.boot).is_err() {
            state.error = Some("storage");
        }
    }
}

pub fn recover_unready(app: AppHandle) {
    if !BOOT_PENDING.load(Ordering::Acquire) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(25)).await;
        while BOOT_PENDING.load(Ordering::Acquire) {
            if let Some(_idle) = crate::watchdog::protect_idle_update() {
                if !crate::commands::capture::overlay_active(&app)
                    && BOOT_PENDING.swap(false, Ordering::AcqRel)
                {
                    crate::app_log(
                        "UI patch did not report a ready island; restarting with built-in assets",
                    );
                    let _ = crate::restart_island(app);
                    return;
                }
            }
            tokio::time::sleep(Duration::from_secs(2)).await;
        }
    });
}

pub fn fallback(app: &AppHandle) -> Result<bool, String> {
    let mut state = state();
    let Some(revision) = state.active.into_iter().chain(state.pending).max() else {
        return Ok(false);
    };
    let journal = Journal {
        rejected: state.boot.rejected.max(revision),
        attempting: None,
        ..state.boot
    };
    save_journal(&directory(), journal)?;
    BOOT_PENDING.store(false, Ordering::Release);
    state.boot = journal;
    state.rejected = Some(journal.rejected);
    state.pending = None;
    if state
        .offer
        .as_ref()
        .is_some_and(|offer| offer.manifest.revision <= journal.rejected)
    {
        state.offer = None;
    }
    drop(state);
    publish(app);
    Ok(true)
}

async fn fetch(path: &str, limit: usize) -> Result<Option<Vec<u8>>, &'static str> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "configuration")?;
    let url = format!("{FEED}/v{VERSION}/{path}");
    let mut response = client.get(url).send().await.map_err(|_| "offline")?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    if !response.status().is_success() {
        return Err("downloadFailed");
    }
    if response
        .content_length()
        .is_some_and(|size| size > limit as u64)
    {
        return Err("packageTooLarge");
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "downloadFailed")? {
        if chunk.len() > limit - bytes.len() {
            return Err("packageTooLarge");
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(Some(bytes))
}

async fn stage(offer: &Offer) -> Result<bool, &'static str> {
    let hash = &offer.manifest.sha256;
    let zip = fetch(&format!("{hash}.zip"), offer.manifest.bytes)
        .await?
        .ok_or("downloadFailed")?;
    let offer = offer.clone();
    tauri::async_runtime::spawn_blocking(move || {
        Bundle::read(&zip, &offer.manifest)?;
        let mut state = state();
        let revision = offer.manifest.revision;
        if !state.boot.can_apply(revision) || Some(revision) <= state.active.max(state.pending) {
            return Ok(false);
        }
        let cache = Cache {
            envelope: offer.envelope,
            archive: STANDARD.encode(zip),
        };
        let bytes = serde_json::to_vec(&cache).map_err(|_| "storage")?;
        crate::storage::atomic_write(&directory().join("package.json"), &bytes)
            .map_err(|_| "storage")?;
        state.pending = Some(revision);
        state.offer = None;
        Ok(true)
    })
    .await
    .map_err(|_| "storage")?
}

async fn find_offer() -> Result<Option<Offer>, &'static str> {
    let Some(raw) = fetch("latest.json", DOCUMENT_LIMIT).await? else {
        return Ok(None);
    };
    let envelope = serde_json::from_slice(&raw).map_err(|_| "invalidRelease")?;
    let offer = Offer::from_signed(envelope)?;
    let state = state();
    let revision = offer.manifest.revision;
    Ok(
        (state.boot.can_apply(revision) && Some(revision) > state.active.max(state.pending))
            .then_some(offer),
    )
}

pub async fn check(app: &AppHandle, auto_download: bool) {
    if !supported() {
        return;
    }
    let Ok(_operation) = OPERATION.try_lock() else {
        return;
    };
    let result = async {
        let offer = find_offer().await?;
        state().offer = offer.clone();
        if let Some(offer) = offer.filter(|_| auto_download) {
            stage(&offer).await?;
        }
        Ok::<_, &'static str>(())
    }
    .await;
    state().error = result.err();
    publish(app);
}

pub async fn download(app: &AppHandle) -> Result<bool, String> {
    if !supported() {
        return Err("notInstalled".into());
    }
    let _operation = OPERATION.try_lock().map_err(|_| "busy")?;
    let offer = state().offer.clone().ok_or("checkFirst")?;
    let result = stage(&offer).await;
    state().error = result.as_ref().err().copied();
    publish(app);
    result.map_err(str::to_owned)
}

pub fn verify_release_patch(document: &[u8], archive: &[u8]) -> Result<(), &'static str> {
    if document.len() > DOCUMENT_LIMIT {
        return Err("packageTooLarge");
    }
    let envelope = serde_json::from_slice(document).map_err(|_| "invalidRelease")?;
    let offer = Offer::from_signed(envelope)?;
    Bundle::read(archive, &offer.manifest)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn failed_boot_rejects_a_revision_and_prevents_older_signed_patches() {
        let mut journal = Journal::empty();
        journal.attempting = Some(3);
        assert_eq!(journal.recover(), Some(3));
        assert!(!journal.can_apply(3) && !journal.can_apply(2));
        assert!(journal.can_apply(4));
        journal.attempting = Some(4);
        journal.confirm(4);
        assert!(journal.can_apply(4));
        assert_eq!(journal.recover(), None);
    }

    #[test]
    fn patch_assets_are_version_bound_and_never_escape_the_runtime() {
        let manifest = Manifest {
            kind: "woods-island-ui-patch".into(),
            schema_version: 1,
            base_version: "1.4.7".into(),
            revision: 1,
            bytes: 3,
            sha256: format!("{:x}", Sha256::digest(b"zip")),
        };
        assert!(manifest.valid("1.4.7"));
        assert!(!manifest.valid("1.4.8"));
        assert!(manifest.accepts(b"zip"));
        assert!(!manifest.accepts(b"bad"));
        assert!(valid_asset("assets/index-AB1.js") && valid_asset("settings.html"));
        for file in [
            "../index.html",
            "assets/../index.js",
            "assets\\else.js",
            "assets/.hidden.js",
            "assets/app.exe",
        ] {
            assert!(!valid_asset(file));
        }
    }

    #[test]
    fn a_complete_runtime_can_be_served_and_a_modified_archive_cannot() {
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        let options = zip::write::SimpleFileOptions::default();
        let mut records = Vec::new();
        for name in PAGES.into_iter().chain(["assets/index-test.js"]) {
            let content = format!("fixture for {name}");
            zip.start_file(name, options).unwrap();
            zip.write_all(content.as_bytes()).unwrap();
            records.push(serde_json::json!({
                "path": name, "bytes": content.len(),
                "sha256": format!("{:x}", Sha256::digest(content.as_bytes()))
            }));
        }
        zip.start_file("runtime-manifest.json", options).unwrap();
        zip.write_all(
            &serde_json::to_vec(&serde_json::json!({"version": VERSION, "files": records}))
                .unwrap(),
        )
        .unwrap();
        let mut archive = zip.finish().unwrap().into_inner();
        let manifest = Manifest {
            kind: "woods-island-ui-patch".into(),
            schema_version: 1,
            base_version: VERSION.into(),
            revision: 1,
            bytes: archive.len(),
            sha256: format!("{:x}", Sha256::digest(&archive)),
        };
        let assets = Bundle::read(&archive, &manifest).unwrap();
        let settings =
            <Bundle as Assets<tauri::Wry>>::get(&assets, &AssetKey::from("settings.html")).unwrap();
        assert_eq!(settings.as_ref(), b"fixture for settings.html");
        archive[0] ^= 1;
        assert!(matches!(
            Bundle::read(&archive, &manifest),
            Err("signature")
        ));
    }
}
