//! Launcher item persistence, icon hydration, site favicon resolution, and ordering.

use crate::{launcher_icons, storage, system, AppState};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};

pub(crate) fn path_key(path: &str) -> String {
    path.replace('/', "\\").to_lowercase()
}

pub(crate) fn update_items(
    app: &AppHandle,
    state: &AppState,
    edit: impl FnOnce(&mut Vec<Value>) -> Result<(), String>,
) -> Result<Vec<Value>, String> {
    let updated = {
        let mut items = state.launcher_items.lock().unwrap();
        let mut updated = items.clone();
        edit(&mut updated)?;
        if updated == *items {
            return Ok(updated);
        }
        storage::save_json_file("launcher.json", &json!(updated))?;
        *items = updated.clone();
        updated
    };
    // The native dock listener reads launcher_items synchronously.
    let _ = app.emit("launcher:changed", &updated);
    Ok(updated)
}

/// Repair older launcher entries outside the UI thread, preserving manual icons
/// and edits made while Windows is resolving a shortcut.
pub(crate) fn hydrate_icons(app: &AppHandle, state: &AppState) {
    let snapshot = state.launcher_items.lock().unwrap().clone();
    let found = snapshot
        .iter()
        .filter(|item| !item["icon"].is_string())
        .filter_map(|item| {
            let path = item["path"].as_str()?;
            if path.starts_with("http://") || path.starts_with("https://") {
                return None;
            }
            system::icon(path).map(|icon| (item["id"].clone(), path.to_owned(), icon))
        })
        .collect::<Vec<_>>();
    let _ = update_items(app, state, |items| {
        for (id, path, icon) in found {
            if let Some(item) = items
                .iter_mut()
                .find(|item| item["id"] == id && item["path"] == path && !item["icon"].is_string())
            {
                item["icon"] = json!(icon);
            }
        }
        Ok(())
    });
    queue_site_icons(app, &snapshot);
}

pub(crate) fn queue_site_icons(app: &AppHandle, items: &[Value]) {
    let jobs: Vec<_> = items
        .iter()
        .filter_map(|item| {
            let source = item["icon"].as_str()?;
            if !source.starts_with("https://") && !source.starts_with("http://") {
                return None;
            }
            let path = item["path"].as_str()?;
            Some((item["id"].clone(), path.to_owned(), source.to_owned()))
        })
        .collect();
    if jobs.is_empty() {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        for (id, path, source) in jobs {
            let Some(png) = launcher_icons::png_data_url(&source).await else {
                continue;
            };
            let app = app.clone();
            let _ = tauri::async_runtime::spawn_blocking(move || {
                let state = app.state::<Arc<AppState>>();
                update_items(&app, &state, |items| {
                    if let Some(item) = items.iter_mut().find(|item| {
                        item["id"] == id && item["path"] == path && item["icon"] == source
                    }) {
                        item["icon"] = json!(png);
                    }
                    Ok(())
                })
            })
            .await;
        }
    });
}

pub(crate) fn site_url(link: &str) -> Result<reqwest::Url, String> {
    let url = reqwest::Url::parse(link).map_err(|_| "Invalid URL")?;
    if launcher_icons::favicon_url(&url).is_none() {
        return Err("Launcher links must use HTTP or HTTPS".into());
    }
    Ok(url)
}

pub(crate) fn site_icon(icon: &Value, url: &reqwest::Url) -> Value {
    if icon["kind"] == "auto" {
        return json!(launcher_icons::favicon_url(url).map(|url| url.to_string()));
    }
    json!(icon["data"].as_str())
}

pub(crate) fn reorder_vec(items: &[Value], ids: &[String]) -> Vec<Value> {
    let mut reordered = Vec::with_capacity(items.len());
    let mut used = std::collections::HashSet::new();
    for id in ids {
        if let Some(idx) = items.iter().position(|item| {
            item["id"].as_str() == Some(id.as_str())
                || item["id"].as_i64().map(|n| n.to_string()) == Some(id.clone())
        }) {
            if used.insert(idx) {
                reordered.push(items[idx].clone());
            }
        }
    }
    for (idx, item) in items.iter().enumerate() {
        if used.insert(idx) {
            reordered.push(item.clone());
        }
    }
    reordered
}
