use base64::{engine::general_purpose::STANDARD, Engine};
use minisign_verify::{PublicKey, Signature};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{fs::File, io::Read, path::Path, sync::OnceLock};

pub const VERSION: &str = env!("CARGO_PKG_VERSION");
pub const DOCUMENT_LIMIT: usize = 16 * 1024;

#[derive(Clone, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Envelope {
    payload: String,
    signature: String,
}

pub fn version_parts(value: &str) -> Option<[u64; 3]> {
    let mut parts = value.split('.');
    let mut version = [0; 3];
    for number in &mut version {
        let part = parts.next()?;
        if part.is_empty()
            || (part.starts_with('0') && part.len() > 1)
            || !part.bytes().all(|byte| byte.is_ascii_digit())
        {
            return None;
        }
        *number = part.parse().ok()?;
    }
    parts.next().is_none().then_some(version)
}

fn public_key() -> Option<&'static PublicKey> {
    static KEY: OnceLock<Option<PublicKey>> = OnceLock::new();
    KEY.get_or_init(|| {
        let config: serde_json::Value =
            serde_json::from_str(include_str!("../tauri.conf.json")).ok()?;
        let key = STANDARD
            .decode(config["plugins"]["updater"]["pubkey"].as_str()?)
            .ok()?;
        PublicKey::decode(std::str::from_utf8(&key).ok()?).ok()
    })
    .as_ref()
}

impl Envelope {
    pub fn verify<T: DeserializeOwned>(&self) -> Option<T> {
        self.verify_with(public_key()?)
    }

    pub(crate) fn verify_with<T: DeserializeOwned>(&self, key: &PublicKey) -> Option<T> {
        if self.payload.len() > DOCUMENT_LIMIT || self.signature.len() > 4096 {
            return None;
        }
        let payload = STANDARD.decode(&self.payload).ok()?;
        let signature = STANDARD.decode(&self.signature).ok()?;
        let signature = Signature::decode(std::str::from_utf8(&signature).ok()?).ok()?;
        key.verify(&payload, &signature, true).ok()?;
        serde_json::from_slice(&payload).ok()
    }
}

pub fn read_bounded(path: &Path, limit: usize) -> std::io::Result<Vec<u8>> {
    let file = File::open(path)?;
    if file.metadata()?.len() > limit as u64 {
        return Err(std::io::Error::other("Update file exceeds its limit"));
    }
    let mut bytes = Vec::new();
    file.take(limit as u64 + 1).read_to_end(&mut bytes)?;
    if bytes.len() > limit {
        return Err(std::io::Error::other("Update file exceeds its limit"));
    }
    Ok(bytes)
}
