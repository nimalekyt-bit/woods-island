//! Shelf, Phone QR transfer, and Launcher Tauri commands.

use crate::{
    capture, launcher, launcher_icons, media, new_item_id, phone, register_hotkeys, storage,
    system, AppState,
};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use windows::Win32::Foundation::HWND;

pub(crate) fn shelf_snapshot(state: &AppState) -> Vec<Value> {
    let saved = state.shelf_items.lock().unwrap().clone();
    saved
        .into_iter()
        .map(|mut item| {
            if let Some(path) = item["path"].as_str() {
                let details = phone::shelf_item(std::path::Path::new(path));
                for key in ["exists", "size", "name", "icon", "preview", "isDir", "kind"] {
                    item[key] = details[key].clone();
                }
            }
            item
        })
        .collect()
}

#[tauri::command]
pub async fn shelf_list(state: tauri::State<'_, Arc<AppState>>) -> Result<Vec<Value>, String> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || shelf_snapshot(&state))
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn shelf_add(
    paths: Option<Vec<String>>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let paths = paths.unwrap_or_default();
        for path in &paths {
            if !std::path::Path::new(path).exists() {
                return Err(format!("File does not exist: {path}"));
            }
        }
        let fresh = paths
            .iter()
            .map(|path| phone::shelf_item(std::path::Path::new(path)))
            .collect::<Vec<_>>();
        let mut items = state.shelf_items.lock().unwrap();
        let before = items.clone();
        for mut value in fresh {
            if items.iter().any(|item| item["path"] == value["path"]) {
                continue;
            }
            value["id"] = json!(new_item_id("shelf"));
            value["added"] = json!(media::now_ms());
            value["fromPhone"] = json!(false);
            items.push(value);
        }
        if let Err(error) = storage::save_json_file("shelf.json", &json!(*items)) {
            *items = before;
            return Err(error);
        }
        let snapshot = items.clone();
        drop(items);
        let _ = app.emit("shelf:changed", &snapshot);
        Ok(snapshot)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn phone_value(state: phone::PhoneState) -> Result<Value, String> {
    serde_json::to_value(state).map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn phone_start() -> Result<Value, String> {
    phone_value(phone::phone_start().await?)
}

#[tauri::command]
pub async fn phone_state() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(|| phone::phone_state().and_then(phone_value))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn phone_stop() -> Result<Value, String> {
    phone_value(phone::phone_stop()?)
}

#[tauri::command]
pub fn phone_renew() -> Result<Value, String> {
    phone_value(phone::phone_renew()?)
}

#[tauri::command]
pub fn phone_allow(id: Option<String>) -> Result<Value, String> {
    phone_value(phone::phone_allow(id)?)
}

#[tauri::command]
pub fn phone_deny(id: String) -> Result<Value, String> {
    phone_value(phone::phone_deny(id)?)
}

#[tauri::command]
pub async fn phone_send(paths: Option<Vec<String>>) -> Result<Value, String> {
    phone_value(phone::phone_send(paths.unwrap_or_default()).await?)
}

#[tauri::command]
pub fn phone_unsend(id: String) -> Result<Value, String> {
    phone_value(phone::phone_unsend(id)?)
}

#[tauri::command]
pub async fn phone_firewall() -> Result<Value, String> {
    phone_value(phone::phone_firewall().await?)
}

#[tauri::command]
pub fn shelf_remove(
    id: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let target = id.ok_or("Item ID is required")?;
    let mut items = state.shelf_items.lock().unwrap();
    items.retain(|item| item["id"].as_str() != Some(&target));
    storage::save_json_file("shelf.json", &json!(*items))?;
    let _ = app.emit("shelf:changed", items.clone());
    Ok(items.clone())
}

#[tauri::command]
pub fn shelf_clear(
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let mut items = state.shelf_items.lock().unwrap();
    items.clear();
    storage::save_json_file("shelf.json", &json!([]))?;
    let _ = app.emit("shelf:changed", json!([]));
    Ok(vec![])
}

#[tauri::command]
pub fn launcher_list(state: tauri::State<'_, Arc<AppState>>) -> Vec<Value> {
    state.launcher_items.lock().unwrap().clone()
}

#[tauri::command]
pub async fn launcher_pick_paths() -> Result<Vec<String>, String> {
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    std::thread::Builder::new()
        .name("woods-launcher-dialog".into())
        .spawn(move || {
            let _ = tx.send(system::pick_files_for(HWND::default(), true));
        })
        .map_err(|error| error.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv().map_err(|_| "File dialog thread closed".to_owned())?
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn launcher_add(
    paths: Option<Vec<String>>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let additions = tauri::async_runtime::spawn_blocking(move || {
        paths
            .unwrap_or_default()
            .into_iter()
            .map(|path| {
                let mut value = system::app_item(&path)?;
                let mut icon = system::icon(&path);
                if icon.is_none() && path.to_ascii_lowercase().ends_with(".url") {
                    if let (Some(url_str), _, _) = system::parse_url_shortcut(&path) {
                        if let Ok(parsed) = reqwest::Url::parse(&url_str) {
                            if let Some(fav) = launcher_icons::favicon_url(&parsed) {
                                icon = Some(fav.to_string());
                            }
                        }
                    }
                }
                value["icon"] = json!(icon);
                Ok(value)
            })
            .collect::<Result<Vec<_>, String>>()
    })
    .await
    .map_err(|e| e.to_string())??;
    let updated = launcher::update_items(&app, &state, |items| {
        let mut keys = items
            .iter()
            .filter_map(|item| item["path"].as_str().map(launcher::path_key))
            .collect::<std::collections::HashSet<_>>();
        for mut value in additions {
            let Some(path) = value["path"].as_str() else {
                continue;
            };
            if keys.insert(launcher::path_key(path)) {
                value["id"] = json!(new_item_id("launcher"));
                items.push(value);
            }
        }
        Ok(())
    })?;
    launcher::queue_site_icons(&app, &updated);
    Ok(updated)
}

#[tauri::command]
pub fn launcher_add_link(
    link: Option<String>,
    name: Option<String>,
    icon: Option<Value>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let link = link.ok_or("URL is required")?;
    let url = launcher::site_url(&link)?;
    let item = json!({
        "id": new_item_id("link"),
        "path": link,
        "name": name.filter(|s| !s.trim().is_empty()).unwrap_or_else(|| url.host_str().unwrap_or("Website").into()),
        "icon": icon.map(|icon| launcher::site_icon(&icon, &url))
    });
    let updated = launcher::update_items(&app, &state, |items| {
        items.push(item.clone());
        Ok(())
    })?;
    launcher::queue_site_icons(&app, &[item]);
    Ok(updated)
}

#[tauri::command]
pub fn launcher_edit_link(
    id: Option<String>,
    link: Option<String>,
    name: Option<String>,
    icon: Option<Value>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let id = id.ok_or("Item ID is required")?;
    let link = link.ok_or("URL is required")?;
    let url = launcher::site_url(&link)?;
    let updated = launcher::update_items(&app, &state, |items| {
        let item = items
            .iter_mut()
            .find(|item| item["id"] == id)
            .ok_or("Launcher item no longer exists")?;
        item["path"] = json!(link);
        if let Some(name) = name {
            item["name"] = json!(name);
        }
        if let Some(icon) = icon.filter(|icon| icon["kind"] != "keep") {
            item["icon"] = launcher::site_icon(&icon, &url);
        }
        Ok(())
    })?;
    if let Some(item) = updated.iter().find(|item| item["id"] == id) {
        launcher::queue_site_icons(&app, std::slice::from_ref(item));
    }
    Ok(updated)
}

#[tauri::command]
pub fn launcher_remove(
    id: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let target = id.ok_or("Item ID is required")?;
    launcher::update_items(&app, &state, |items| {
        items.retain(|item| item["id"] != target);
        Ok(())
    })
}

#[tauri::command]
pub fn launcher_reorder(
    ids: Option<Vec<String>>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let order = ids.ok_or("Order list is required")?;
    launcher::update_items(&app, &state, |items| {
        *items = launcher::reorder_vec(items, &order);
        Ok(())
    })
}

#[tauri::command]
pub fn launcher_launch(
    id: Option<String>,
    force_new: Option<bool>,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let id = id.ok_or("Item ID is required")?;
    let item = state
        .launcher_items
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .find(|i| i["id"] == json!(id))
        .cloned()
        .ok_or("Launcher item no longer exists")?;
    let path = item["path"].as_str().ok_or("Invalid launcher path")?;
    let focus_existing = state
        .settings
        .lock()
        .unwrap_or_else(|e| e.into_inner())["launcherFocusExisting"]
        .as_bool()
        .unwrap_or(true);
    if !force_new.unwrap_or(false) && focus_existing && system::focus_existing_app(path) {
        return Ok(true);
    }
    system::open_path(path, false, false).map(|_| true)
}

#[tauri::command]
pub fn launcher_launch_admin(
    id: Option<String>,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let id = id.ok_or("Item ID is required")?;
    let item = state
        .launcher_items
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .find(|i| i["id"] == json!(id))
        .cloned()
        .ok_or("Launcher item no longer exists")?;
    let path = item["path"].as_str().ok_or("Invalid launcher path")?;
    system::open_path_as_admin(path).map(|_| true)
}

#[tauri::command]
pub fn launcher_edit_item(
    id: Option<String>,
    name: Option<String>,
    icon: Option<Value>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let id = id.ok_or("Item ID is required")?;
    let updated = launcher::update_items(&app, &state, |items| {
        let item = items
            .iter_mut()
            .find(|item| item["id"] == id)
            .ok_or("Launcher item no longer exists")?;
        if let Some(next_name) = name.map(|s| s.trim().to_owned()).filter(|s| !s.is_empty()) {
            item["name"] = json!(next_name);
        }
        if let Some(icon_spec) = icon {
            match icon_spec["kind"].as_str().unwrap_or("keep") {
                "image" => {
                    if let Some(val) = icon_spec["value"].as_str().filter(|s| s.starts_with("data:image/")) {
                        item["icon"] = json!(val);
                    }
                }
                "auto" => {
                    let next_icon = item["path"].as_str().and_then(system::icon);
                    item["icon"] = json!(next_icon);
                }
                _ => {}
            }
        }
        Ok(())
    })?;
    Ok(updated)
}

#[tauri::command]
pub fn launcher_link_icon(link: Option<String>) -> Option<String> {
    let url = reqwest::Url::parse(link.as_deref()?).ok()?;
    launcher_icons::favicon_url(&url).map(|url| url.to_string())
}

#[tauri::command]
pub async fn launcher_pick_icon() -> Result<Option<String>, String> {
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    std::thread::Builder::new()
        .name("woods-icon-dialog".into())
        .spawn(move || {
            let _ = tx.send((|| {
                let paths = system::pick_files()?;
                let Some(path) = paths.first() else {
                    return Ok(None);
                };
                let image = image::open(path).map_err(|e| e.to_string())?.into_rgba8();
                capture::data_url(&image).map(Some)
            })());
        })
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv().map_err(|_| "File dialog thread closed".to_owned())?
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn launcher_groups_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.launcher_groups.lock().unwrap().clone()
}

#[tauri::command]
pub fn launcher_groups_set(
    json: Option<String>,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let data = json.ok_or("Data is required")?;
    serde_json::from_str::<Value>(&data).map_err(|e| e.to_string())?;
    storage::save_string_file("launcher_groups.json", &data)?;
    *state.launcher_groups.lock().unwrap() = data;
    Ok(true)
}

#[tauri::command]
pub fn launcher_hotkeys_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.launcher_hotkeys.lock().unwrap().clone()
}

#[tauri::command]
pub fn launcher_hotkeys_set(
    json: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<String>, String> {
    let data = json.ok_or("Hotkey map is required")?;
    let value: Value = serde_json::from_str(&data).map_err(|e| e.to_string())?;
    let object = value.as_object().ok_or("Hotkey map must be an object")?;
    if !object.values().all(Value::is_string) {
        return Err("Hotkey values must be strings".into());
    }
    storage::save_string_file("launcher_hotkeys.json", &data)?;
    *state.launcher_hotkeys.lock().unwrap() = data;
    let errors = register_hotkeys(&app, &state.settings.lock().unwrap().clone());
    *state.hotkey_errors.lock().unwrap() = errors.clone();
    Ok(errors)
}
