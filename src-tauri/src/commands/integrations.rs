//! Calendar, active calls, local plugins, second VPN, hotkey conflict owners, and anchor status commands.

use crate::{calendar, calls, discord_rpc, network, plugins, system, telemetry, win, AppState};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};

#[tauri::command]
pub fn calendar_list() -> Vec<Value> {
    calendar::list_all()
}

#[tauri::command]
pub fn calendar_upsert(event: Value, app: AppHandle) -> Result<Vec<Value>, String> {
    let all = calendar::upsert_local(event)?;
    let _ = app.emit("calendar:update", &all);
    Ok(all)
}

#[tauri::command]
pub fn calendar_remove(id: String, app: AppHandle) -> Result<Vec<Value>, String> {
    let all = calendar::remove_local(&id)?;
    let _ = app.emit("calendar:update", &all);
    Ok(all)
}

#[tauri::command]
pub async fn calendar_sync(
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let feeds: Vec<String> = state.settings.lock().unwrap()["calendarFeeds"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|v| v.as_str().map(str::to_owned))
        .collect();
    let all = calendar::sync_feeds(&feeds).await?;
    let _ = app.emit("calendar:update", &all);
    Ok(all)
}

#[tauri::command]
pub fn call_status() -> Value {
    calls::snapshot()
}

#[tauri::command]
pub fn call_focus() -> bool {
    calls::focus_call_window()
}

#[tauri::command]
pub fn plugins_list(state: tauri::State<'_, Arc<AppState>>) -> Vec<Value> {
    let disabled: Vec<String> = state.settings.lock().unwrap()["pluginsDisabled"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|v| v.as_str().map(str::to_owned))
        .collect();
    plugins::list(&disabled)
}

#[tauri::command]
pub fn plugins_toggle(
    id: String,
    enabled: bool,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Vec<Value> {
    let mut disabled: Vec<String> = state.settings.lock().unwrap()["pluginsDisabled"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|v| v.as_str().map(str::to_owned))
        .collect();
    disabled.retain(|x| !x.eq_ignore_ascii_case(&id));
    if !enabled {
        disabled.push(id);
    }
    let _ = crate::settings_set(Some(json!({"pluginsDisabled": disabled})), app, state.clone());
    plugins_list(state)
}

#[tauri::command]
pub fn plugins_run(
    plugin_id: String,
    command_id: String,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let disabled: Vec<String> = state.settings.lock().unwrap()["pluginsDisabled"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|v| v.as_str().map(str::to_owned))
        .collect();
    plugins::run_command(&plugin_id, &command_id, &disabled)
}

#[tauri::command]
pub fn plugins_open_dir() -> Result<bool, String> {
    plugins::ensure_sample_readme();
    system::open_path(&plugins::plugins_dir().to_string_lossy(), false, false).map(|_| true)
}

#[tauri::command]
pub fn plugins_create_sample() -> Result<bool, String> {
    plugins::create_sample().map(|()| true)
}

#[tauri::command]
pub async fn vpn_toggle_second() -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(network::toggle_second_vpn)
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn hotkey_conflict_owners(state: tauri::State<'_, Arc<AppState>>) -> Vec<Value> {
    let errors = state.hotkey_errors.lock().unwrap().clone();
    let procs = telemetry::running_processes();
    let known: &[(&str, &[(&str, &str)])] = &[
        (
            "alt+space",
            &[
                ("powertoys.powerlauncher.exe", "PowerToys Run"),
                ("flow.launcher.exe", "Flow Launcher"),
                ("utools.exe", "uTools"),
                ("everything.exe", "Everything"),
            ],
        ),
        (
            "printscreen",
            &[
                ("screenclippinghost.exe", "Windows Snipping Tool"),
                ("snippingtool.exe", "Windows Snipping Tool"),
                ("sharex.exe", "ShareX"),
                ("lightshot.exe", "Lightshot"),
                ("flameshot.exe", "Flameshot"),
            ],
        ),
        (
            "ctrl+alt+s",
            &[
                ("sharex.exe", "ShareX"),
                ("greenshot.exe", "Greenshot"),
                ("flameshot.exe", "Flameshot"),
            ],
        ),
        (
            "ctrl+alt+v",
            &[("ditto.exe", "Ditto Clipboard"), ("copyq.exe", "CopyQ")],
        ),
        (
            "ctrl+alt+r",
            &[
                ("nvidia overlay.exe", "NVIDIA App / ShadowPlay"),
                ("obs64.exe", "OBS Studio"),
                ("radeonsoftware.exe", "AMD Adrenalin"),
            ],
        ),
    ];
    errors
        .into_iter()
        .map(|err| {
            let lower = err.to_lowercase();
            let mut candidates = Vec::new();
            for (combo, apps) in known {
                if lower.contains(combo) {
                    for (exe, label) in *apps {
                        if procs.contains(*exe) {
                            candidates.push(*label);
                        }
                    }
                }
            }
            if candidates.is_empty() {
                for (exe, label) in [
                    ("powertoys.exe", "PowerToys"),
                    ("sharex.exe", "ShareX"),
                    ("autohotkey.exe", "AutoHotkey"),
                    ("autohotkey64.exe", "AutoHotkey"),
                    ("nvidia overlay.exe", "NVIDIA Overlay"),
                ] {
                    if procs.contains(exe) {
                        candidates.push(label);
                    }
                }
            }
            json!({"error": err, "likelyOwners": candidates})
        })
        .collect()
}

#[tauri::command]
pub fn resolved_position_mode() -> String {
    win::WindowManager::resolved_anchor().to_owned()
}

#[tauri::command]
pub fn discord_rpc_status(state: tauri::State<'_, Arc<AppState>>) -> Value {
    let settings = state
        .settings
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    discord_rpc::status(&settings)
}

#[tauri::command]
pub fn discord_rpc_reconnect() -> bool {
    discord_rpc::request_reconnect();
    true
}

#[tauri::command]
pub fn discord_rpc_test(mode: Option<String>) -> bool {
    discord_rpc::trigger_test_scene(mode);
    true
}

#[tauri::command]
pub fn discord_rpc_focus_sync(json: String) -> bool {
    discord_rpc::update_focus_snapshot(&json);
    true
}

#[tauri::command]
pub fn local_api_status() -> Value {
    crate::local_api::status()
}

#[tauri::command]
pub fn local_api_regenerate_token() -> Value {
    crate::local_api::regenerate_token()
}
