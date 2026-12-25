//! Files/Everything search, attachments, notifications, palette apps, power, dictation, and AI/STT commands.

use crate::{
    ai, ai_http, app_inventory, everything, notifications, speech, storage, system, AppState,
};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::{AppHandle, Manager};

#[tauri::command]
pub fn files_held() -> Vec<Value> {
    system::recent()
}

#[tauri::command]
pub async fn everything_status() -> Value {
    tauri::async_runtime::spawn_blocking(|| json!({ "available": everything::is_available() }))
        .await
        .unwrap_or_else(|_| json!({ "available": false }))
}

#[tauri::command]
pub async fn files_search(query: Option<String>, app: AppHandle) -> Vec<Value> {
    let state = app.state::<Arc<AppState>>();
    let (use_everything, folders) = {
        let s = state.settings.lock().unwrap();
        let ev = s["paletteEverything"].as_bool().unwrap_or(true);
        let dirs = s["paletteFolders"]
            .as_array()
            .map(|list| {
                list.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_owned)
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        (ev, dirs)
    };
    let q = query.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || {
        if use_everything {
            if let Some(results) = everything::search(&q, 50) {
                return results;
            }
        }
        system::search_files(&q, &folders)
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
pub async fn files_warm() -> bool {
    tauri::async_runtime::spawn_blocking(|| !system::apps().is_empty())
        .await
        .unwrap_or(false)
}

#[tauri::command]
pub fn attach_data(name: Option<String>, data: Option<String>) -> Result<Value, String> {
    ai::attachment_data(
        &name.ok_or("Attachment name is required")?,
        &data.ok_or("Attachment data is required")?,
    )
}

#[tauri::command]
pub fn attach_paths(paths: Option<Vec<String>>) -> Value {
    ai::attachment_paths(&paths.unwrap_or_default())
}

#[tauri::command]
pub async fn attach_pick() -> Result<Value, String> {
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    std::thread::Builder::new()
        .name("woods-file-dialog".into())
        .spawn(move || {
            let _ = tx.send(system::pick_files().map(|paths| ai::attachment_paths(&paths)));
        })
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv().map_err(|_| "File dialog thread closed".to_owned())?
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn attachments_prune(keep: Option<Vec<String>>) -> Result<bool, String> {
    ai::prune(&keep.unwrap_or_default()).map(|_| true)
}

#[tauri::command]
pub async fn notifications_access() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(notifications::status)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn notifications_request() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(notifications::request)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn notifications_icon(aumid: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || notifications::icon(&aumid))
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub async fn palette_apps() -> Vec<Value> {
    tauri::async_runtime::spawn_blocking(system::apps)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub async fn installed_browsers() -> Vec<String> {
    tauri::async_runtime::spawn_blocking(app_inventory::browsers)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub async fn open_programs() -> Vec<Value> {
    tauri::async_runtime::spawn_blocking(app_inventory::open_programs)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub async fn palette_recent() -> Vec<Value> {
    tauri::async_runtime::spawn_blocking(system::recent)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub async fn palette_icon(path: Option<String>) -> Option<String> {
    let path = path?;
    tauri::async_runtime::spawn_blocking(move || system::icon(&path))
        .await
        .ok()
        .flatten()
}

#[tauri::command]
pub fn power_action(action: Option<String>) -> bool {
    let act = action.unwrap_or_default().to_lowercase();
    match act.as_str() {
        "lock" => std::process::Command::new("rundll32.exe")
            .args(["user32.dll,LockWorkStation"])
            .spawn()
            .is_ok(),
        "sleep" => std::process::Command::new("rundll32.exe")
            .args(["powrprof.dll,SetSuspendState", "0,1,0"])
            .spawn()
            .is_ok(),
        "restart" => std::process::Command::new("shutdown.exe")
            .args(["/r", "/t", "0"])
            .spawn()
            .is_ok(),
        "shutdown" => std::process::Command::new("shutdown.exe")
            .args(["/s", "/t", "0"])
            .spawn()
            .is_ok(),
        _ => false,
    }
}

#[tauri::command]
pub fn power_schedule(restart: Option<bool>, seconds: Option<u64>) -> Result<bool, String> {
    let mut cmd = system::command("shutdown.exe");
    if let Some(seconds) = seconds {
        cmd.args([
            if restart.unwrap_or(false) { "/r" } else { "/s" },
            "/t",
            &seconds.min(86400).to_string(),
        ]);
    } else {
        cmd.arg("/a");
    }
    cmd.status()
        .map(|s| s.success())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn dictate_toggle(
    target: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    speech::toggle(app, state.settings.lock().unwrap().clone(), target)
}

#[tauri::command]
pub fn dictate_cancel(app: AppHandle) -> bool {
    speech::cancel(&app)
}

#[tauri::command]
pub async fn ai_models(state: tauri::State<'_, Arc<AppState>>) -> Result<Vec<String>, String> {
    let settings = state.settings.lock().unwrap().clone();
    ai::models(&settings).await.map(|items| {
        items
            .iter()
            .filter_map(|m| m["id"].as_str().map(str::to_owned))
            .collect()
    })
}

#[tauri::command]
pub fn ai_chat(
    id: Option<u64>,
    messages: Option<Vec<Value>>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let id = id.ok_or("Request ID is required")?;
    ai::start(
        app,
        id,
        state.settings.lock().unwrap().clone(),
        messages.unwrap_or_default(),
    );
    Ok(true)
}

#[tauri::command]
pub fn ai_run(
    id: Option<u64>,
    system: Option<String>,
    prompt: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let id = id.ok_or("Request ID is required")?;
    let messages = vec![
        json!({"role": "system", "content": system.unwrap_or_default()}),
        json!({"role": "user", "content": prompt.unwrap_or_default()}),
    ];
    ai::start(app, id, state.settings.lock().unwrap().clone(), messages);
    Ok(true)
}

#[tauri::command]
pub fn ai_cancel(id: Option<u64>) -> bool {
    id.map(ai::cancel).unwrap_or(false)
}

#[tauri::command]
pub fn ai_key_set(key: Option<String>) -> Result<bool, String> {
    let key = key.unwrap_or_default();
    storage::save_secret("ai", &key).map(|_| !key.is_empty())
}

#[tauri::command]
pub async fn ai_key_status() -> bool {
    tauri::async_runtime::spawn_blocking(|| {
        storage::load_secret("ai")
            .map(|s| !s.is_empty())
            .unwrap_or(false)
    })
    .await
    .unwrap_or(false)
}

#[tauri::command]
pub fn ai_proxy_set(
    proxy: String,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    ai_http::proxy(&proxy).map_err(|_| {
        ai_http::text(
            &state.settings.lock().unwrap(),
            "Укажи адрес HTTP или SOCKS5-прокси без пути и параметров.",
            "Enter an HTTP or SOCKS5 proxy address without a path or query.",
        )
    })?;
    let warnings = crate::settings_set(Some(json!({"aiProxy": proxy})), app, state);
    if warnings.is_empty() {
        Ok(true)
    } else {
        Err(warnings.join("\n"))
    }
}

#[tauri::command]
pub async fn ai_test(state: tauri::State<'_, Arc<AppState>>) -> Result<String, String> {
    let settings = state.settings.lock().unwrap().clone();
    let models = ai::models(&settings).await?;
    Ok(format!("{} models available", models.len()))
}

#[tauri::command]
pub fn stt_key_set(key: Option<String>) -> Result<bool, String> {
    let key = key.unwrap_or_default();
    storage::save_secret("stt", &key).map(|_| !key.is_empty())
}

#[tauri::command]
pub async fn stt_key_status() -> bool {
    tauri::async_runtime::spawn_blocking(|| {
        storage::load_secret("stt")
            .map(|s| !s.is_empty())
            .unwrap_or(false)
    })
    .await
    .unwrap_or(false)
}

#[tauri::command]
pub async fn stt_test(state: tauri::State<'_, Arc<AppState>>) -> Result<bool, String> {
    let settings = state.settings.lock().unwrap().clone();
    speech::test(&settings).await
}
