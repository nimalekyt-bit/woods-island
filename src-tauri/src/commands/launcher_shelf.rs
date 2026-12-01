//! Shelf, Phone QR transfer, and Launcher Tauri commands.

use crate::{
    capture, launcher, launcher_icons, media, new_item_id, phone, register_hotkeys, storage,
    system, AppState,
};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};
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
pub async fn launcher_pick_paths(app: AppHandle) -> Result<Vec<String>, String> {
    let owner = app
        .get_window("main")
        .and_then(|window| window.hwnd().ok())
        .map_or(0, |hwnd| hwnd.0 as isize);
    tauri::async_runtime::spawn_blocking(move || system::pick_files_for(HWND(owner as _), true))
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
                value["icon"] = json!(system::icon(&path));
                Ok(value)
            })
            .collect::<Result<Vec<_>, String>>()
    })
    .await
    .map_err(|e| e.to_string())??;
    launcher::update_items(&app, &state, |items| {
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
    })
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
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let id = id.ok_or("Item ID is required")?;
    let item = state
        .launcher_items
        .lock()
        .unwrap()
        .iter()
        .find(|i| i["id"] == json!(id))
        .cloned()
        .ok_or("Launcher item no longer exists")?;
    system::open_path(
        item["path"].as_str().ok_or("Invalid launcher path")?,
        false,
        false,
    )
    .map(|_| true)
}

#[tauri::command]
pub fn launcher_link_icon(link: Option<String>) -> Option<String> {
    let url = reqwest::Url::parse(link.as_deref()?).ok()?;
    launcher_icons::favicon_url(&url).map(|url| url.to_string())
}

#[tauri::command]
pub fn launcher_pick_icon() -> Result<Option<String>, String> {
    let paths = system::pick_files()?;
    let Some(path) = paths.first() else {
        return Ok(None);
    };
    let image = image::open(path).map_err(|e| e.to_string())?.into_rgba8();
    capture::data_url(&image).map(Some)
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
