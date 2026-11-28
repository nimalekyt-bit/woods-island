use reqwest::{Client, Url};
use std::io::Cursor;
use std::sync::LazyLock;
use std::time::Duration;

const MAX_ICON_BYTES: usize = 512 * 1024;
static CLIENT: LazyLock<Option<Client>> = LazyLock::new(|| {
    Client::builder()
        .connect_timeout(Duration::from_secs(2))
        .timeout(Duration::from_secs(5))
        .redirect(reqwest::redirect::Policy::limited(4))
        .build()
        .ok()
});

pub fn favicon_url(site: &Url) -> Option<Url> {
    if !matches!(site.scheme(), "http" | "https") { return None; }
    Url::parse(&format!("{}/favicon.ico", site.origin().ascii_serialization())).ok()
}

pub async fn png_data_url(source: &str) -> Option<String> {
    let url = Url::parse(source).ok()?;
    if !matches!(url.scheme(), "http" | "https") { return None; }
    let mut response = CLIENT.as_ref()?.get(url).send().await.ok()?.error_for_status().ok()?;
    if response.content_length().is_some_and(|bytes| bytes > MAX_ICON_BYTES as u64) { return None; }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.ok()? {
        if bytes.len() + chunk.len() > MAX_ICON_BYTES { return None; }
        bytes.extend_from_slice(&chunk);
    }
    tauri::async_runtime::spawn_blocking(move || {
        let mut reader = image::ImageReader::new(Cursor::new(bytes)).with_guessed_format().ok()?;
        let mut limits = image::Limits::default();
        limits.max_image_width = Some(1024);
        limits.max_image_height = Some(1024);
        limits.max_alloc = Some(8 * 1024 * 1024);
        reader.limits(limits);
        let icon = reader.decode().ok()?.thumbnail(96, 96).into_rgba8();
        crate::capture::data_url(&icon).ok()
    }).await.ok().flatten()
}
