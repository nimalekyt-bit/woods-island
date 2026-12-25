#[cfg(all(test, target_env = "msvc"))]
#[link(name = "resource", kind = "static", modifiers = "-bundle")]
extern "C" {}

pub mod audio;
mod audio_mixer;
mod brightness;
mod system_load;
pub mod speech;
pub mod recorder;
pub mod agents;
pub mod documents;
pub mod network;
pub mod webai;
pub mod notifications;
pub mod telemetry;
mod file_owners;
pub mod peripherals;
pub mod steam;
pub mod epic;
pub mod notes;
pub mod ai;
mod ai_http;
pub mod capture;
pub mod everything;
pub mod system;
mod app_inventory;
pub mod clipboard;
pub mod media;
pub mod lyrics;
pub mod music_bridge;
pub mod obs;
pub mod storage;
pub mod weather;
mod weather_places;
pub mod win;
mod visibility;
pub mod pets;
pub mod updates;
mod update_signing;
mod update_policy;
mod ui_patches;
pub mod watchdog;
pub mod phone;
pub mod snow_surface;
pub mod appbar;
pub mod local_api;
pub mod clips;
pub mod diagnostics;
pub mod calendar;
pub mod discord_rpc;
pub mod plugins;
pub mod calls;
pub mod mirror;
pub mod dock;
mod launcher_icons;
mod geometry;
mod placement;
mod placement_guides;
mod taskbar_placement;
mod cursor_loop;
mod launcher;
mod tray;
mod commands;
#[cfg(test)]
mod update_tests;

use clipboard::ClipboardStore;
use commands::launcher_shelf::shelf_snapshot;
use geometry::apply_island_geometry;
use launcher::hydrate_icons as hydrate_launcher_icons;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Listener, Manager};
use tray::{finalize_background, restore_island_visible, setup as setup_tray};
use windows::Win32::Foundation::HWND;

static ISLAND_LOW_POWER: AtomicBool = AtomicBool::new(false);
pub(crate) static ISLAND_FULLSCREEN: AtomicBool = AtomicBool::new(false);
pub(crate) static SETTINGS_VERSION: AtomicU64 = AtomicU64::new(1);

pub fn is_low_power() -> bool {
    ISLAND_LOW_POWER.load(Ordering::Relaxed)
}

pub fn is_fullscreen_active() -> bool {
    ISLAND_FULLSCREEN.load(Ordering::Relaxed)
}

pub(crate) fn update_low_power(app: &AppHandle, tucked: bool, hidden: bool, fullscreen: bool) {
    let low = tucked || hidden || fullscreen;
    let prev = ISLAND_LOW_POWER.swap(low, Ordering::Relaxed);
    if prev && !low {
        media::notify_wake();
    }
    if prev != low {
        system_load::configure();
        set_webview_memory_low(app, "main", low);
        discord_rpc::notify();
    }
}

static AUX_WINDOW_BUILD: std::sync::Mutex<()> = std::sync::Mutex::new(());
pub(crate) fn ensure_aux_window(app: &AppHandle, label: &str) -> Result<tauri::WebviewWindow, String> {
    let _build = AUX_WINDOW_BUILD.lock().map_err(|_| "Window creation lock poisoned")?;
    if let Some(window) = app.get_webview_window(label) { return Ok(window); }
    let config = app.config().app.windows.iter().find(|config| config.label == label).ok_or("Window configuration unavailable")?;
    let window = tauri::WebviewWindowBuilder::from_config(app, config).map_err(|e|e.to_string())?.build().map_err(|e|e.to_string())?;
    if win::WindowManager::passive_qa() { window.set_focusable(false).map_err(|e|e.to_string())?; }
    if let Some(webview) = app.get_webview(label) { watchdog::attach_process_failed(&webview); }
    if label == "settings" {
        // On high-DPI screens (e.g. 4K @ 250-300%), clamp settings window cleanly inside the monitor work area.
        if let Ok(Some(monitor)) = window.current_monitor().or_else(|_| app.primary_monitor()) {
            let scale = monitor.scale_factor().max(1.0);
            let max_w = ((monitor.size().width as f64 / scale) * 0.92).floor().max(660.0);
            let max_h = ((monitor.size().height as f64 / scale) * 0.88).floor().max(480.0);
            if config.width > max_w || config.height > max_h {
                let _ = window.set_size(tauri::LogicalSize::new(config.width.min(max_w), config.height.min(max_h)));
                let _ = window.center();
            }
        }
        win::track_settings_visibility(&window)?;
    } else if label == "overlay" {
        let win_clone = window.clone();
        let app_clone = app.clone();
        window.on_window_event(move |event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = win_clone.hide();
                suspend_hidden_webview(&app_clone, "overlay");
            }
        });
    }
    // Auxiliary windows close normally, releasing their renderer. Reopening creates
    // them from the same configuration; persisted settings and the image source remain native.
    Ok(window)
}

#[derive(Clone, Copy, Debug)]
pub struct IslandRect {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
    pub expanded: bool,
}

pub struct AppState {
    pub is_expanded: AtomicBool,
    pub is_tall: AtomicBool,
    pub is_tucked: AtomicBool,
    pub is_hidden: AtomicBool,
    pub click_through: AtomicBool,
    pub clipboard_store: ClipboardStore,
    pub settings: std::sync::Mutex<Value>,
    pub settings_target: std::sync::Mutex<Option<String>>,
    pub hotkey_errors: std::sync::Mutex<Vec<String>>,
    pub island_rect: std::sync::Mutex<IslandRect>,
    pub main_hwnd: std::sync::Mutex<Option<isize>>,
    pub active_monitor: std::sync::Mutex<Option<String>>,
    pub controls: std::sync::Mutex<Value>,
    pub launcher_groups: std::sync::Mutex<String>,
    pub launcher_hotkeys: std::sync::Mutex<String>,
    pub timer_data: std::sync::Mutex<String>,
    pub reminders_data: std::sync::Mutex<String>,
    pub note_data: std::sync::Mutex<String>,
    pub note_folders_data: std::sync::Mutex<String>,
    pub chat_data: std::sync::Mutex<String>,
    pub shelf_items: std::sync::Mutex<Vec<Value>>,
    pub launcher_items: std::sync::Mutex<Vec<Value>>,
}

fn default_settings() -> Value {
    serde_json::from_str(r###"{
    "autostart": true,
    "hideTrayIcon": false,
    "hoverDelayMs": 150,
    "openOnHover": false,
    "collapseDelayMs": 350,
    "style": "notch",
    "snow": "auto",
    "snowFrom": "12-15",
    "snowTo": "01-15",
    "snowAmount": 100,
    "snowFall": true,
    "snowCap": true,
    "snowScreen": false,
    "snowFollowHideApps": true,
    "snowHideForApps": [],
    "garland": "off",
    "hideInFullscreen": true,
    "mediaHidden": [],
    "hideOnlyUnder": false,
    "fullscreenEdge": false,
    "releaseHotkeysInFullscreen": false,
    "captureVisible": false,
    "autoHide": false,
    "autoHideMusic": false,
    "hotkeyAutoHide": "",
    "showOnDesktop": false,
    "through": false,
    "opacityThrough": 45,
    "offsetX": 0,
    "underTaskbar": true,
    "notchBar": false,
    "notchLook": "black",
    "monitor": "",
    "monitorFollowCursor": false,
    "fullscreenMoveToOtherMonitor": false,
    "positionMode": "top",
    "positionX": -1,
    "positionY": -1,
    "positionFlush": false,
    "allMonitors": false,
    "batteryBar": false,
    "batteryBarHeight": 2,
    "touchpadGestures": true,
    "showCallStatus": true,
    "launcherDock": false,
    "launcherDockSide": "right",
    "characterTint": "",
    "calendarFeeds": [],
    "pluginsDisabled": [],
    "sefirahBridge": true,
    "agentAura": true,
    "liquidSpectrum": false,
    "opacityRest": 100,
    "opacityOpen": 100,
    "scale": 100,
    "islandRadius": 100,
    "dropZoneOrder": "shelf_first",
    "theme": "dark",
    "islandColor": "",
    "shotDraw": false,
    "showClock": true,
    "clockSeconds": false,
    "clockFormat": "auto",
    "showBattery": true,
    "showPeripherals": true,
    "deviceBattery": "off",
    "deviceBatteryLow": 20,
    "loadInPill": [],
    "peripheralHidden": [],
    "peripheralLimit": 3,
    "peripheralUnknown": true,
    "peripheralCharging": true,
    "peripheralSort": "type",
    "peripheralAlerts": false,
    "peripheralLowThreshold": 20,
    "peripheralNotifyLow": true,
    "peripheralNotifyCharging": true,
    "peripheralNotifyUnplugged": true,
    "peripheralNotifyFull": true,
    "peripheralNotifyConnection": false,
    "peripheralNotifyDisconnection": false,
    "peripheralNames": "{}",
    "peripheralMuted": [],
    "mediaPill": "normal",
    "lyrics": false,
    "lyricsInPlayer": true,
    "lyricsInHome": true,
    "homePlayer": "soft",
    "alertSound": "",
    "downloadsInPill": "full",
    "gpuAcceleration": true,
    "pasteOnClick": true,
    "hotkeyToggle": "Ctrl+Alt+I",
    "hotkeyArea": "Ctrl+Alt+S",
    "hotkeyScreen": "Ctrl+Alt+Shift+S",
    "hotkeyOcr": "Ctrl+Alt+O",
    "hotkeyClipboard": "Ctrl+Alt+V",
    "hotkeyPlainPaste": "Ctrl+Alt+Shift+V",
    "hotkeyMic": "Ctrl+Alt+M",
    "hotkeyColor": "Ctrl+Alt+C",
    "hotkeyQr": "Ctrl+Alt+Q",
    "hotkeyPalette": "Alt+Space",
    "hotkeyRecord": "Ctrl+Alt+R",
    "hotkeyChat": "Ctrl+Alt+A",
    "hotkeyDictate": "Ctrl+Alt+D",
    "hotkeyVoiceCommand": "",
    "hotkeyThrough": "",
    "hotkeyVpn": "",
    "hotkeyVpn2": "",
    "hotkeyMediaPill": "",
    "hotkeyTheme": "",
    "hotkeyFullscreen": "",
    "hotkeyWebAi": "",
    "cardTime": "normal",
    "homeHidden": [],
    "tabsHidden": [],
    "liquidWith": false,
    "favoriteCharacters": [],
    "recordFormat": "mp4",
    "recordingFps": 30,
    "recordingSound": "system",
    "recordingQuality": "normal",
    "clipLimit": 200,
    "clipExcludedApps": ["KeePass.exe", "KeePassXC.exe", "1Password.exe", "Bitwarden.exe"],
    "screenshotDir": "",
    "recordingDir": "",
    "uploadService": "",
    "uploadKey": "",
    "showNotifications": false,
    "notifyMuted": [],
    "paletteFiles": true,
    "paletteEverything": true,
    "paletteFolders": [],
    "hideForApps": [],
    "keepForApps": [],
    "hideForAppsMode": "hide",
    "searchEngine": "auto",
    "searchUrl": "",
    "moduleMedia": true,
    "moduleShelf": true,
    "moduleLauncher": true,
    "launcherFocusExisting": true,
    "moduleControls": true,
    "controlsNet": "auto",
    "vpnCustomName": "",
    "vpnCustomOn": "",
    "vpnCustomOff": "",
    "vpnCustomAdmin": false,
    "vpnCustom2Name": "",
    "vpnCustom2On": "",
    "vpnCustom2Off": "",
    "vpnCustom2Admin": false,
    "audioOutput": "",
    "audioInput": "",
    "showVolume": true,
    "showLayout": true,
    "layoutInPill": false,
    "desktopInPill": false,
    "showCaps": true,
    "showDownloads": true,
    "steamDownloads": true,
    "epicDownloads": true,
    "ocrLanguage": "auto",
    "obsStatus": false,
    "obsPort": 4455,
    "discordRpc": false,
    "discordRpcClientId": "",
    "discordRpcMusic": true,
    "discordRpcVideoWatching": true,
    "discordRpcPauseMode": "grace",
    "discordRpcMediaFilter": "all",
    "discordRpcDisplayHeader": "artist",
    "discordRpcCardStyle": "classic",
    "discordRpcTimestampMode": "bar",
    "discordRpcFocus": true,
    "discordRpcFocusShowLabel": false,
    "discordRpcObs": true,
    "discordRpcObsUrl": "",
    "discordRpcAgents": false,
    "discordRpcIdleMode": "off",
    "discordRpcIdleDetails": "",
    "discordRpcIdleState": "",
    "discordRpcFullscreenMode": "music_only",
    "discordRpcShowWoodsButton": true,
    "discordRpcActionButton": "auto",
    "discordRpcCustomButtonLabel": "",
    "discordRpcCustomButtonUrl": "",
    "agentsStatus": true,
    "agentsAsk": true,
    "showPrivacy": true,
    "showVpn": true,
    "vpnLookupIp": true,
    "downloadsDir": "",
    "downloadsIgnore": [],
    "downloadsTorrents": false,
    "checkUpdates": true,
    "autoDownloadUpdates": true,
    "autoInstallUpdates": false,
    "onboardingCompleted": false,
    "reducedMotion": "auto",
    "weatherTimezone": "",
    "weatherUtcOffset": null,
    "mascot": true,
    "character": "liquid",
    "characterMusic": "",
    "characterSize": "normal",
    "language": "auto",
    "aiBaseUrl": "http://127.0.0.1:11434/v1",
    "aiModel": "",
    "aiProxy": "",
    "sttBaseUrl": "https://api.groq.com/openai/v1",
    "sttModel": "whisper-large-v3-turbo",
    "sttLanguage": "",
    "obsidianVaultPath": "",
    "dictatePaste": false,
    "moduleWeather": true,
    "weatherCity": "",
    "weatherPlaces": "[]",
    "weatherLat": 0,
    "weatherLon": 0,
    "weatherUnits": "metric",
    "showWeather": true,
    "weatherAlerts": true,
    "localApiEnabled": false,
    "localApiPort": 47821
}"###).expect("Valid default settings JSON")
}

fn start_cursor_loop(app: AppHandle, state: Arc<AppState>) {
    cursor_loop::start(app, state);
}

/* ==========================================================================
   AUTHENTIC ISLAND IPC COMMAND HANDLERS (100% 1-TO-1 FIDELITY)
   ========================================================================== */

/// Called on app startup to initialize the entire frontend Zustand store
#[tauri::command]
async fn bootstrap(state: tauri::State<'_, Arc<AppState>>) -> Result<Value, String> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        app_log("bootstrap worker entered");
        let telemetry = telemetry::snapshot();
        let current_media = media::get_current_media();
        let cover = current_media.as_ref().and_then(|track| track["cover"].as_str());
        let result = json!({
            "settings":state.settings.lock().unwrap().clone(),"shelf":shelf_snapshot(&state),
            "launcher":state.launcher_items.lock().unwrap().clone(),"media":current_media,"cover":cover,
            "hotkeyErrors":state.hotkey_errors.lock().unwrap().clone(),"audio":audio::state().ok(),
            "privacy":telemetry["privacy"],"downloads":telemetry::downloads_snapshot(),"vpn":null,"update":null,
            "version":env!("CARGO_PKG_VERSION"),"capsLock":telemetry["capsLock"],"layout":telemetry["layout"],
            "license":license_status(),"recoveryWarnings":storage::recovery_warnings(),
            "clipboardTemporary":state.clipboard_store.is_temporary(),"clipboardPreviewLimit":clipboard::PREVIEW_LIMIT,
            "trialOver":false,"news":news_get(),"battery":telemetry["battery"],"vdesk":telemetry["vdesk"]
        });
        app_log("bootstrap worker completed");
        result
    }).await.map_err(|error| error.to_string())
}

#[tauri::command]
async fn pets_catalog()->Result<Value,String>{tauri::async_runtime::spawn_blocking(||pets::import_profile(&storage::get_storage_dir(),false)).await.map_err(|e|e.to_string())}
#[tauri::command]
async fn pets_import_codex(app:AppHandle)->Result<Value,String>{let result=tauri::async_runtime::spawn_blocking(||pets::import_profile(&storage::get_storage_dir(),true)).await.map_err(|e|e.to_string())?;let _=app.emit("pets:changed",&result);Ok(result)}
#[tauri::command]
async fn pets_asset(id:String)->Result<String,String>{tauri::async_runtime::spawn_blocking(move||pets::load_asset(&storage::get_storage_dir(),&id)).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn report_page_scale(width: Option<f64>, state: tauri::State<'_, Arc<AppState>>) {
    if width.map(|w|w.is_finite()&&w>0.0).unwrap_or(false) {
        if let Some(value) = *state.main_hwnd.lock().unwrap() {
            win::WindowManager::report_page_width(HWND(value as _), width.unwrap());
            let rect = *state.island_rect.lock().unwrap();
            if rect.w > 0 && rect.h > 0 && !state.is_tucked.load(Ordering::Relaxed) {
                win::WindowManager::refresh_pill_region(HWND(value as _), (rect.x, rect.y, rect.x + rect.w, rect.y + rect.h));
            }
        }
    }
}

#[tauri::command]
fn report_island_rect(
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    expanded: bool,
    tucked: bool,
    through: bool,
    attachment_right: Option<f64>,
    attachment_bottom: Option<f64>,
    settling: Option<bool>,
    attachment_left: Option<f64>,
    attachment_top: Option<f64>,
    side_preview: Option<f64>,
    webview: tauri::Webview,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Value {
    if placement::dragging() || ![x,y,w,h].iter().all(|v|v.is_finite()) || w<0.0 || h<0.0 { return Value::Null; }
    if webview.label() == "main" && w > 0.0 && h > 0.0 { ui_patches::mark_ready(); }
    let right = win::safe_visual_inset(attachment_right, 128.0);
    let bottom = win::safe_visual_inset(attachment_bottom, 128.0);
    let insets = win::PaintInsets {
        left: win::safe_visual_inset(attachment_left, 128.0),
        top: win::safe_visual_inset(attachment_top, 128.0),
        right,
        bottom,
        side_preview: win::safe_visual_inset(side_preview, 320.0),
    };
    let hwnd_value = *state.main_hwnd.lock().unwrap();
    let canvas = hwnd_value.filter(|value| *value != 0).map(|value| {
        win::WindowManager::ensure_attachment_canvas(windows::Win32::Foundation::HWND(value as _), right, bottom, settling.unwrap_or(true))
    });
    let mut rect = state.island_rect.lock().unwrap();
    rect.x = (x + canvas.as_ref().map(|canvas| canvas.shift_x).unwrap_or(0.0)).floor() as i32;
    rect.y = y.floor() as i32;
    rect.w = w.ceil() as i32;
    rect.h = h.ceil() as i32;
    rect.expanded = expanded;
    let bottom_anchor = matches!(win::WindowManager::resolved_anchor(), "bottom" | "taskbar");
    let actually_tucked = tucked && if win::WindowManager::placed_canvas().is_some() {
        true
    } else if bottom_anchor {
        canvas.as_ref().is_some_and(|canvas| rect.y as f64 >= canvas.layout_height)
    } else {
        rect.y + rect.h <= 0
    };
    if state.is_tucked.swap(actually_tucked,Ordering::Relaxed)!=actually_tucked{
        snow_surface::set_island_visible(!actually_tucked);
        update_low_power(&app, actually_tucked, state.is_hidden.load(Ordering::Relaxed), ISLAND_FULLSCREEN.load(Ordering::Relaxed));
    }
    if state.is_expanded.swap(expanded, Ordering::Relaxed) != expanded {
        if let Some(hwnd) = hwnd_value.filter(|value| *value != 0) {
            win::WindowManager::set_activatable(HWND(hwnd as _), expanded);
        }
    }
    win::WindowManager::set_click_through(through && state.click_through.load(Ordering::Relaxed));
    mirror::set_active_visible(!actually_tucked && !placement::dragging() && !state.is_hidden.load(Ordering::Relaxed), expanded);

    if let Some(hwnd_val) = hwnd_value {
        if hwnd_val != 0 {
            let hwnd = windows::Win32::Foundation::HWND(hwnd_val as _);
            // Keep CURRENT_BOUNDS strictly equal to `[data-island]` (visual_bounds() separately
            // adds shadow/snow/garland overscan to SetWindowRgn without blocking clicks behind it).
            let x1 = rect.x.max(0);
            let y1 = rect.y.max(0);
            let x2 = (rect.x + rect.w).max(x1);
            let y2 = (rect.y + rect.h).max(y1);
            win::WindowManager::update_island_region_ex(
                hwnd,
                if actually_tucked {None}else{Some((x1, y1, x2, y2))},
                insets,
                settling.unwrap_or(true),
            );
            if settling.unwrap_or(true) && !expanded && !tucked && insets.side_preview == 0.0
                && (rect.h <= 64 || matches!(win::WindowManager::resolved_anchor(), "left" | "right")) {
                mirror::request_compact_frame(&app, hwnd);
            }
        }
    }
    canvas.map(|canvas| json!({"layoutViewportHeight":canvas.layout_height,"canvasOverscanWidth":canvas.overscan_width,"canvasOverscanBottom":canvas.overscan_bottom})).unwrap_or(Value::Null)
}

#[tauri::command]
fn web_ai_popped()->Option<String>{webai::popped()}

#[tauri::command]
fn web_ai_open(service:Option<String>,app:AppHandle)->Result<bool,String>{webai::open(&app,service.as_deref()).map(|_|true)}

#[tauri::command]
async fn web_ai_embed(service:Option<String>,x:Option<f64>,y:Option<f64>,width:Option<f64>,height:Option<f64>,focus:Option<bool>,word:Option<u64>,app:AppHandle)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||webai::embed(&app,&service.ok_or("AI service is required")?,x.unwrap_or(0.),y.unwrap_or(0.),width.unwrap_or(0.),height.unwrap_or(0.),focus.unwrap_or(false),word.unwrap_or(0)).map(|_|true)).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn web_ai_hide(word:Option<u64>,app:AppHandle)->Result<bool,String>{webai::hide(&app,word.unwrap_or(0)).map(|_|true)}

#[tauri::command]
fn web_ai_browser(service:Option<String>)->Result<bool,String>{webai::browser(&service.ok_or("AI service is required")?).map(|_|true)}

#[tauri::command]
async fn web_ai_window(service:Option<String>,app:AppHandle)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||webai::window(&app,&service.ok_or("AI service is required")?).map(|_|true)).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn web_ai_status(app:AppHandle)->Value{webai::status_live(&app).await}

#[tauri::command]
async fn web_ai_window_attach(service:String,x:f64,y:f64,width:f64,height:f64,app:AppHandle)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||webai::window_attach(&app,&service,x,y,width,height).map(|_|true)).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn web_ai_reload(service:String,target:String,app:AppHandle)->Result<bool,String>{webai::reload(&app,&service,&target).map(|_|true)}

#[tauri::command]
async fn web_ai_window_close(return_to_pill:Option<bool>,app:AppHandle)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||webai::window_close(&app,return_to_pill.unwrap_or(false)).map(|_|true)).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn web_ai_window_present(service:String,app:AppHandle)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||webai::window_present(&app,&service).map(|_|true)).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn web_ai_window_reveal(service:String,navigation:u64,app:AppHandle)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||webai::window_reveal(&app,&service,navigation)).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn web_ai_window_show(app:AppHandle)->Result<bool,String>{webai::window_show(&app).map(|_|true)}

#[tauri::command]
fn agents_now()->Vec<Value>{agents::current()}

#[tauri::command]
fn agents_connect(agent:Option<String>,on:Option<bool>,beside:Option<bool>)->Result<Value,String>{agents::connect(agent.as_deref().ok_or("Agent is required")?,on.unwrap_or(false),beside.unwrap_or(false))}

#[tauri::command]
fn agents_connections()->Value{agents::connections()}

#[tauri::command]
fn agents_answer(id:Option<String>,verdict:Option<String>,answers:Option<Value>)->Result<bool,String>{agents::answer(id.as_deref().ok_or("Question ID is required")?,verdict.as_deref().ok_or("Verdict is required")?,answers)}

#[tauri::command]
fn runs_as_admin()->bool{unsafe{windows::Win32::UI::Shell::IsUserAnAdmin().as_bool()}}

#[tauri::command]
fn news_told()->Result<bool,String>{storage::save_json_file("news.json",&json!({"told":true,"version":env!("CARGO_PKG_VERSION")})).map(|_|true)}

#[tauri::command]
fn news_get()->Value{json!({"version":env!("CARGO_PKG_VERSION"),"from":env!("CARGO_PKG_VERSION"),"told":true})}

#[tauri::command]
async fn whatsnew_clip(version:String,name:String,lang:String)->Result<Vec<u8>,String>{
 clips::fetch(&version,&name,&lang).await
}

#[tauri::command]
fn page_pong(webview:tauri::Webview,sequence:u64,ready:bool)->bool{watchdog::page_pong(&webview,sequence,ready)}

#[tauri::command]
fn watchdog_status(app:AppHandle)->Value{watchdog::status(&app)}

#[tauri::command]
fn license_status()->Value{json!({"pro":true,"source":"free","serial":"","trialDaysLeft":null})}

#[tauri::command]
fn license_activate(key:Option<String>)->Value{let _=key;license_status()}

#[tauri::command]
fn license_remove()->Value{license_status()}

#[tauri::command]
fn settings_get(state: tauri::State<'_, Arc<AppState>>) -> Value {
    app_log("settings_get invoked");
    state.settings.lock().unwrap().clone()
}

#[tauri::command]
fn settings_set(settings:Option<Value>,app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Vec<String>{
 let Some(mut patch)=settings else{return Vec::new();};if !patch.is_object(){return vec!["Settings must be an object".into()];}
 if let Some(key)=patch.get("uploadKey").and_then(Value::as_str){if let Err(error)=storage::save_secret("upload",key){return vec![error];}}
 patch.as_object_mut().unwrap().remove("uploadKey");
 if let Some(raw)=patch["aiProxy"].as_str(){match ai_http::proxy(raw){Ok((public,secret))=>{if let Err(error)=storage::save_secret("ai-proxy",&secret){return vec![error];}patch["aiProxy"]=json!(public);},Err(error)=>return vec![error]}}
 let mut warnings=Vec::new();let (before,updated)={
   let mut saved=state.settings.lock().unwrap();let before=saved.clone();let mut updated=before.clone();
   merge_settings(&mut updated,&patch);weather_places::remember(&before,&mut updated);
   if let Err(e)=storage::save_json_file("settings.json",&updated){return vec![e];}
   *saved=updated.clone();SETTINGS_VERSION.fetch_add(1,Ordering::Relaxed);(before,updated)
 };
 if patch["audioOutput"].is_string() || patch["audioInput"].is_string() {audio::configure(&updated);}
 if patch["loadInPill"].is_array() {system_load::configure();}
 if patch["mediaHidden"].is_array() {media::configure(&updated);}
 if let Some(enabled)=patch["sefirahBridge"].as_bool(){music_bridge::configure(enabled);}
 if patch["agentsAsk"].is_boolean(){agents::configure(updated["agentsAsk"]!=false);}
 if patch.as_object().unwrap().keys().any(|key|key.starts_with("vpnCustom")||key=="showVpn") {network::configure_vpn(&updated);}
 if patch["captureVisible"].is_boolean() {if let Some(window)=app.get_window("main"){if let Err(e)=window.set_content_protected(!updated["captureVisible"].as_bool().unwrap_or(false)){warnings.push(e.to_string());}}}
 if patch["allMonitors"].as_bool() == Some(false) { *state.active_monitor.lock().unwrap() = None; mirror::sync(mirror::MirrorState::default()); }
 if patch["monitor"].is_string() && before["monitor"] != updated["monitor"] { *state.active_monitor.lock().unwrap() = None; }
 if patch.as_object().unwrap().keys().any(|k|["scale","monitor","offsetX","underTaskbar","notchBar","style","positionMode","positionX","positionY","positionFlush","allMonitors","captureVisible","launcherDock","launcherDockSide","hideInFullscreen"].contains(&k.as_str())) {if let Err(e)=apply_island_geometry(&app,&state){warnings.push(e);}}
 if patch.as_object().unwrap().keys().any(|key|key.starts_with("snow")||["garland","reducedMotion","monitor"].contains(&key.as_str())){snow_surface::refresh();}
 if patch.as_object().unwrap().keys().any(|key|["notchBar","notchLook","monitor","scale","style","underTaskbar","offsetX","positionMode","positionFlush"].contains(&key.as_str())){appbar::refresh();}
 if let Some(on)=patch["autostart"].as_bool(){if std::env::var_os("WOODS_ISLAND_DATA_DIR").is_none(){if let Err(e)=system::autostart(on){warnings.push(e);}}}
 if let Some(hide_tray)=patch["hideTrayIcon"].as_bool(){if let Some(tray)=app.tray_by_id("woods-tray"){let _=tray.set_visible(!hide_tray);}}
 if patch.as_object().unwrap().keys().any(|k|k.starts_with("hotkey")||k=="showVpn"){warnings.extend(register_hotkeys(&app,&updated));}
 if patch["through"].is_boolean(){let on=updated["through"].as_bool().unwrap_or(false);state.click_through.store(on,Ordering::Relaxed);win::WindowManager::set_click_through(on);}
 if ["weatherCity","weatherLat","weatherLon","weatherUnits","weatherUtcOffset","weatherTimezone"].iter().any(|key|before[*key]!=updated[*key]){
   let weather_settings=updated.clone();let weather_app=app.clone();let weather_state=state.inner().clone();
   tauri::async_runtime::spawn(async move{if !weather_settings["weatherCity"].as_str().unwrap_or_default().is_empty(){let result=weather::forecast(&weather_settings,false).await;let current=weather_state.settings.lock().unwrap().clone();if ["weatherCity","weatherLat","weatherLon","weatherUnits","weatherUtcOffset","weatherTimezone"].iter().any(|key|current[*key]!=weather_settings[*key]){return;}match result{Ok(data)=>{let _=weather_app.emit("weather:update",data);},Err(error)=>{let _=weather_app.emit("weather:error",error);}}}});
 }
 if patch.as_object().unwrap().keys().any(|k|k.starts_with("discordRpc")||k=="character"||k=="language") {discord_rpc::notify();}
 if patch.as_object().unwrap().keys().any(|k|k=="localApiEnabled"||k=="localApiPort") {local_api::configure(&updated);}
 *state.hotkey_errors.lock().unwrap()=warnings.clone();let _=app.emit("settings:changed",updated);warnings
}

#[tauri::command]
fn settings_target(state: tauri::State<'_, Arc<AppState>>) -> Option<String> {
    state.settings_target.lock().unwrap().clone()
}

#[tauri::command]
fn monitors_list(app: AppHandle) -> Vec<Value> {
    taskbar_placement::request(&app);
    let primary = app.primary_monitor().ok().flatten();
    let zoom = win::WindowManager::zoom();
    app.available_monitors().unwrap_or_default().into_iter().map(|m| {
        let is_primary = primary.as_ref().is_some_and(|p| p.position() == m.position() && p.name() == m.name());
        let screen = placement::Screen::new(&m);
        json!({"name":m.name().cloned().unwrap_or_default(),"left":m.position().x,"top":m.position().y,
            "width":m.size().width,"height":m.size().height,"primary":is_primary,"scale":m.scale_factor(),
            "taskbar":taskbar_placement::presets(screen.bounds, screen.work, screen.dpi * zoom)})
    }).collect()
}

#[tauri::command]
fn controls_get(state:tauri::State<'_, Arc<AppState>>)->Value{state.controls.lock().unwrap().clone()}

#[tauri::command]
async fn audio_mixer_get(refresh:Option<bool>) -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(move||audio_mixer::list(refresh.unwrap_or(false))).await.map_err(|_|"Audio controls were interrupted".to_owned())?
}

#[tauri::command]
async fn audio_mixer_set(id: String, level: Option<f64>, mute: Option<bool>) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || audio_mixer::set(&id,level,mute)).await.map_err(|_|"Audio controls were interrupted".to_owned())?
}

#[tauri::command]
async fn brightness_get() -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(brightness::list).await.map_err(|_|"Monitor controls were interrupted".to_owned())?
}

#[tauri::command]
async fn brightness_set(id: String, level: f64) -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(move || brightness::set(&id,level)).await.map_err(|_|"Monitor controls were interrupted".to_owned())?
}

#[tauri::command]
fn system_load_get() -> Value {system_load::request()}

#[tauri::command]
fn system_load_status() -> Value {system_load::status()}

#[tauri::command]
async fn task_manager_open()->Result<bool,String> {
    tauri::async_runtime::spawn_blocking(||{
        let mut directory=[0u16;32768];
        let count=unsafe{windows::Win32::System::SystemInformation::GetSystemDirectoryW(Some(&mut directory))} as usize;
        if count==0||count>=directory.len(){return Err("Could not locate Windows Task Manager".to_owned());}
        let path=format!("{}\\Taskmgr.exe",String::from_utf16_lossy(&directory[..count]));
        system::open_path(&path,false,false).map(|_|true)
    }).await.map_err(|_|"Could not open Windows Task Manager".to_owned())?
}

#[tauri::command]
async fn controls_set(what:Option<String>,on:Option<bool>,app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<Value,String>{let state=state.inner().clone();tauri::async_runtime::spawn_blocking(move||{let what=what.ok_or("Control is required")?;let on=on.ok_or("Control state is required")?;let what=what.strip_prefix("vpn:").unwrap_or(&what);match what{"wifi"=>system::radio_set(windows::Devices::Radios::RadioKind::WiFi,on)?,"bluetooth"=>system::radio_set(windows::Devices::Radios::RadioKind::Bluetooth,on)?,"ethernet"=>system::open_path("ms-settings:network-ethernet",false,false)?,"dark"|"theme"|"darkTheme"=>{let current=system::controls();if current["dark"].as_bool()!=Some(on)&&!theme_flip(){return Err("Cannot change Windows theme".into());}},key if key.starts_with("app:")||key.starts_with("ras:")||key.starts_with("service:")=>network::vpn_toggle(key,on)?,_=>return Err("This control is not available on this computer".into())}let mut current=system::controls();current["vpns"]=json!(network::vpn_profiles());*state.controls.lock().unwrap()=current.clone();let _=app.emit("controls:changed",&current);Ok(current)}).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn obs_state(state:tauri::State<'_, Arc<AppState>>)->Result<Value,String>{let port=state.settings.lock().unwrap()["obsPort"].as_u64().unwrap_or(4455) as u16;Ok(obs::state(port).await)}

#[tauri::command]
fn obs_password_set(password:Option<String>)->Result<bool,String>{storage::save_secret("obs",&password.unwrap_or_default()).map(|_|true)}

#[tauri::command]
fn obs_password_status()->bool{storage::load_secret("obs").map(|s|!s.is_empty()).unwrap_or(false)}

#[tauri::command]
async fn weather_get(app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<Value,String>{let settings=state.settings.lock().unwrap().clone();if settings["weatherCity"].as_str().unwrap_or_default().is_empty(){return Ok(Value::Null);}Ok(match weather::forecast(&settings,false).await{Ok(data)=>{let _=app.emit("weather:update",&data);data},Err(error)=>{let _=app.emit("weather:error",error);Value::Null}})}

#[tauri::command]
async fn weather_refresh(app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<Value,String>{let settings=state.settings.lock().unwrap().clone();let data=weather::forecast(&settings,true).await?;let _=app.emit("weather:update",&data);Ok(data)}

#[tauri::command]
async fn weather_search(query: Option<String>) -> Vec<Value> {
    weather::search_cities(&query.unwrap_or_default()).await
}

#[tauri::command]
async fn rates()->Result<Value,String>{weather::rates().await}

fn move_webview_focus(webview: &tauri::Webview) {
    let _ = webview.set_focus();
    let _ = webview.with_webview(|platform| unsafe {
        let _ = platform.controller().MoveFocus(
            webview2_com::Microsoft::Web::WebView2::Win32::COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC,
        );
    });
}

fn focus_main_window_now(app: &AppHandle) {
    if win::WindowManager::passive_qa() { return; }
    // Use get_window + get_webview separately: Tauri's get_webview_window("main") returns
    // None once an embedded Web AI child webview is attached to the main window.
    if let Some(window) = app.get_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        if let Ok(hwnd) = window.hwnd() {
            win::WindowManager::keyboard_focus(HWND(hwnd.0 as _), true);
        }
        let _ = window.set_focus();
    }
    if let Some(webview) = app.get_webview("main") {
        move_webview_focus(&webview);
    }
}

pub(crate) fn focus_overlay_now(app: &AppHandle) {
    if win::WindowManager::passive_qa() { return; }
    if let Some(overlay) = app.get_webview_window("overlay") {
        let _ = overlay.set_focusable(true);
        if let Ok(hwnd) = overlay.hwnd() {
            win::WindowManager::activate_window(HWND(hwnd.0 as _));
        }
        let _ = overlay.set_focus();
    }
    if let Some(webview) = app.get_webview("overlay") {
        move_webview_focus(&webview);
    }
}

#[tauri::command]
fn take_focus(app: AppHandle) {
    if win::WindowManager::passive_qa() { return; }
    let on_main_thread = app
        .get_window("main")
        .and_then(|w| w.hwnd().ok())
        .map(|hwnd| unsafe {
            let owner_tid = windows::Win32::UI::WindowsAndMessaging::GetWindowThreadProcessId(
                HWND(hwnd.0 as _),
                None,
            );
            owner_tid != 0 && owner_tid == windows::Win32::System::Threading::GetCurrentThreadId()
        })
        .unwrap_or(false);
    if on_main_thread {
        focus_main_window_now(&app);
        return;
    }
    let (tx, rx) = std::sync::mpsc::sync_channel::<()>(1);
    let app_clone = app.clone();
    if app.run_on_main_thread(move || {
        focus_main_window_now(&app_clone);
        let _ = tx.send(());
    }).is_ok() {
        let _ = rx.recv_timeout(std::time::Duration::from_millis(250));
    }
}

#[tauri::command]
fn release_focus(app: AppHandle) {
    let app_clone = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Some(window) = app_clone.get_window("main") {
            if let Ok(hwnd) = window.hwnd() {
                win::WindowManager::keyboard_focus(HWND(hwnd.0 as _), false);
            }
        }
    });
}

#[tauri::command]
async fn clip_list(query:Option<String>,state:tauri::State<'_,Arc<AppState>>)->Result<Vec<Value>,String>{let state=state.inner().clone();tauri::async_runtime::spawn_blocking(move||{let limit=state.settings.lock().unwrap()["clipLimit"].as_u64().unwrap_or(200).clamp(1,5000) as usize;state.clipboard_store.list_previews(limit,query.as_deref())}).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn clip_paste(id:i64,paste:Option<bool>,state:tauri::State<'_, Arc<AppState>>)->Result<(),String>{let item=state.clipboard_store.get_item(id).map_err(|e|e.to_string())?;if item.item_type=="files"{let paths:Vec<String>=serde_json::from_str(&item.content).map_err(|e|e.to_string())?;clipboard::set_files(&paths)?;if paste.unwrap_or(true){clipboard::paste_current()?;}Ok(())}else if item.item_type=="image"{clipboard::set_png(&item.content)?;if paste.unwrap_or(true){clipboard::paste_current()?;}Ok(())}else if paste.unwrap_or(true){clipboard::paste_to_focused_window(&item.content)}else{clipboard::set_text(&item.content)}}

#[tauri::command]
fn clip_pin(id:i64,pinned:Option<bool>,app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<(),String>{if let Some(pinned)=pinned{state.clipboard_store.set_pin(id,pinned)}else{state.clipboard_store.toggle_pin(id)}.map_err(|e|e.to_string())?;let _=app.emit("clipboard:new",json!({"own":true,"again":true}));Ok(())}

#[tauri::command]
fn clip_delete(id:i64,app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<(),String>{state.clipboard_store.delete_item(id).map_err(|e|e.to_string())?;let _=app.emit("clipboard:new",json!({"own":true,"again":true}));Ok(())}

#[tauri::command]
fn clip_clear(app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<(),String>{state.clipboard_store.clear_unpinned().map_err(|e|e.to_string())?;let _=app.emit("clipboard:new",json!({"own":true,"again":true}));Ok(())}

#[tauri::command]
fn clip_current_text() -> Option<String> {
    if win::WindowManager::passive_qa() && std::env::var("WOODS_QA_LAUNCHER_CLIPBOARD").as_deref() == Ok("1") {
        return std::fs::read_to_string(storage::get_storage_dir().join("launcher-qa-clipboard.txt")).ok();
    }
    arboard::Clipboard::new().ok()?.get_text().ok()
}

#[tauri::command]
fn clip_text(id: i64, state: tauri::State<'_, Arc<AppState>>) -> Result<String, String> {
    let item = state.clipboard_store.get_item(id).map_err(|e|e.to_string())?;
    if item.item_type != "text" { return Err("This clipboard entry is not text".into()); }
    Ok(item.content)
}

#[tauri::command]
fn clip_set_text(text:Option<String>)->Result<bool,String>{clipboard::set_text(&text.ok_or("Text is required")?).map(|_|true)}

#[tauri::command]
fn clip_set_png(data_url:Option<String>)->Result<bool,String>{clipboard::set_png(&data_url.ok_or("Image is required")?).map(|_|true)}

#[tauri::command]
async fn media_control(action:Option<String>,playing:Option<bool>)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||{let action=action.ok_or("Media action is required")?;let action=if action=="toggle"{playing.map(|on|if on{"play"}else{"pause"}).unwrap_or("toggle")}else{&action};if media::media_control(action){Ok(true)}else{Err("The active media player could not perform this action".into())}}).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn media_sources()->Vec<Value>{tauri::async_runtime::spawn_blocking(move||{
    media::get_media_sources()
}).await.unwrap_or_default()}

#[tauri::command]
async fn media_pick(id:Option<String>)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||{let id=id.filter(|s|!s.is_empty());if let Some(id)=id.as_ref(){if !media::get_media_sources().iter().any(|source|source["id"].as_str()==Some(id)&&source["hidden"]!=true){return Err("Media source is hidden or no longer exists".into());}}media::set_picked_source(id);Ok(true)}).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn media_rename(app_id:Option<String>,name:Option<String>)->Result<bool,String>{let id=app_id.ok_or("Media source ID is required")?;let name=name.unwrap_or_default();let mut names=storage::load_json_file("media_names.json").unwrap_or(json!({}));let map=names.as_object_mut().ok_or("Invalid media name store")?;if name.trim().is_empty(){map.remove(&id);}else{map.insert(id,json!(name.trim()));}storage::save_json_file("media_names.json",&names)?;media::invalidate_names_cache();Ok(true)}

#[tauri::command]
async fn media_seek(ms:Option<u64>)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||{if media::media_seek(ms.ok_or("Playback position is required")?){Ok(true)}else{Err("The active player does not allow seeking".into())}}).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn media_cover_recover(key:String,failed_cover:String,app:AppHandle)->bool {media::recover_cover(&app,key,failed_cover).await}

#[tauri::command]
async fn lyrics_get(artist: Option<String>, title: Option<String>, album: Option<String>, duration_ms: Option<u64>) -> Result<Value, String> {
    lyrics::get(artist.unwrap_or_default(), title.unwrap_or_default(), album.unwrap_or_default(), duration_ms).await
}

#[tauri::command]
async fn player_volume()->Result<Value,String>{tauri::async_runtime::spawn_blocking(move||{audio::player_volume()}).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn player_volume_set(level:Option<f64>,mute:Option<bool>)->Result<bool,String>{tauri::async_runtime::spawn_blocking(move||{audio::set_player_volume(level,mute).map(|_|true)}).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn audio_devices()->Result<Vec<Value>,String>{tauri::async_runtime::spawn_blocking(||audio::devices(false)).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn audio_inputs()->Result<Vec<Value>,String>{tauri::async_runtime::spawn_blocking(||audio::devices(true)).await.map_err(|e|e.to_string())?}

#[tauri::command]
fn audio_set_default(id:Option<String>)->Result<bool,String>{audio::set_default(&id.ok_or("Device ID is required")?).map(|_|true)}

#[tauri::command]
fn volume_set(level:Option<f64>)->Result<bool,String>{audio::set_volume(level.ok_or("Volume is required")?).map(|_|true)}

#[tauri::command]
fn volume_step(delta:Option<f64>)->Result<bool,String>{audio::step_volume(delta.ok_or("Volume delta is required")?).map(|_|true)}

#[tauri::command]
fn volume_mute_toggle()->Result<bool,String>{audio::toggle_mute(false).map(|_|true)}

#[tauri::command]
fn mic_toggle()->Result<bool,String>{audio::toggle_mute(true).map(|_|true)}

#[tauri::command]
async fn wifi_networks()->Result<Vec<Value>,String>{tauri::async_runtime::spawn_blocking(network::wifi_networks).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn wifi_join(ssid:Option<String>,password:Option<String>)->Result<Value,String>{let ssid=ssid.ok_or("Network SSID is required")?;tauri::async_runtime::spawn_blocking(move||network::wifi_join(&ssid,password.as_deref())).await.map_err(|e|e.to_string())?}

#[tauri::command]
async fn wifi_leave()->Result<bool,String>{tauri::async_runtime::spawn_blocking(network::wifi_leave).await.map_err(|e|e.to_string())?.map(|_|true)}

#[tauri::command]
async fn bt_devices()->Vec<Value>{tauri::async_runtime::spawn_blocking(network::bt_devices).await.unwrap_or_default()}

#[tauri::command]
fn peripherals_get()->Value{peripherals::snapshot()}

#[tauri::command]
fn peripherals_refresh(){peripherals::request_refresh();}

#[tauri::command]
async fn peripherals_g435_measure(id:String,allow_audio_pause:bool,app:AppHandle)->Result<Value,String>{
    tauri::async_runtime::spawn_blocking(move||peripherals::measure_g435(&id,allow_audio_pause,&app)).await.map_err(|_|"g435Io".to_string())?
}

#[tauri::command]
async fn bt_switch(id:Option<String>,on:Option<bool>)->Result<bool,String>{let id=id.ok_or("Bluetooth device ID is required")?;tauri::async_runtime::spawn_blocking(move||network::bt_switch(&id,on.unwrap_or(true))).await.map_err(|e|e.to_string())?.map(|_|true)}

#[tauri::command]
async fn vpn_chip(app:AppHandle)->Result<bool,String>{if app.state::<Arc<AppState>>().settings.lock().unwrap()["showVpn"]==false{return Ok(false);}let profiles=tauri::async_runtime::spawn_blocking(network::vpn_profiles).await.map_err(|e|e.to_string())?;let available:Vec<_>=profiles.iter().filter(|p|p["ready"]==json!(true)).collect();if available.is_empty(){return Err("No supported VPN connection is installed".into());}if let Some(profile)=available.iter().find(|p|p["on"]==json!(true)){let id=profile["id"].as_str().unwrap_or_default().to_owned();tauri::async_runtime::spawn_blocking(move||network::vpn_toggle(&id,false)).await.map_err(|e|e.to_string())??;vpn_refresh(app).await?;return Ok(false);}if available.len()==1 && available[0]["onSource"]!="command"{let id=available[0]["id"].as_str().unwrap_or_default().to_owned();tauri::async_runtime::spawn_blocking(move||network::vpn_toggle(&id,true)).await.map_err(|e|e.to_string())??;vpn_refresh(app).await?;return Ok(false);}let _=app.emit("vpn:choose",());Ok(true)}

#[tauri::command]
async fn vpn_refresh(app:AppHandle)->Result<Value,String>{
    let state=app.state::<Arc<AppState>>();
    let settings=state.settings.lock().unwrap().clone();
    if settings["showVpn"]==false{let _=app.emit("vpn:update",Value::Null);return Ok(Value::Null);}
    let profiles=tauri::async_runtime::spawn_blocking(network::vpn_profiles).await.map_err(|e|e.to_string())?;
    let initial=network::vpn_summary(&profiles);let mut country=None;
    if settings["vpnLookupIp"]!=false {
        let client=reqwest::Client::builder().timeout(std::time::Duration::from_secs(5)).build().map_err(|_|"Could not check VPN location".to_owned())?;
        if let Ok(response)=client.get("https://api.country.is").send().await {
            if let Ok(data)=response.json::<Value>().await{country=Some(data);}
        }
    }
    let profiles=tauri::async_runtime::spawn_blocking(network::vpn_profiles).await.map_err(|e|e.to_string())?;
    let mut payload=network::vpn_summary(&profiles);
    let latest=state.settings.lock().unwrap().clone();
    if latest["showVpn"]==false{let _=app.emit("vpn:update",Value::Null);return Ok(Value::Null);}
    // A response for the previous tunnel or a disabled IP lookup cannot win.
    if latest["vpnLookupIp"]!=false&&initial["active"]==payload["active"]&&initial["via"]==payload["via"] {
        if let Some(data)=country {
            if data["ip"].as_str().is_some_and(|ip|ip.parse::<std::net::IpAddr>().is_ok())&&data["country"].as_str().is_some_and(|code|code.len()==2&&code.bytes().all(|c|c.is_ascii_uppercase())) {
                payload["ip"]=data["ip"].clone();payload["country"]=data["country"].clone();payload["countryCode"]=data["country"].clone();
            }
        }
    }
    let _=app.emit("vpn:update",&payload);Ok(payload)
}

#[tauri::command]
async fn vpn_toggle_now(app:AppHandle)->Result<bool,String>{vpn_chip(app).await}

#[tauri::command]
fn theme_flip() -> bool {
    use windows::Win32::System::Registry::{
        RegOpenKeyExW, RegSetValueExW, RegQueryValueExW, RegCloseKey,
        HKEY_CURRENT_USER, KEY_READ, KEY_WRITE, REG_DWORD,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        SendMessageTimeoutW, HWND_BROADCAST, WM_SETTINGCHANGE, SMTO_ABORTIFHUNG,
    };
    use windows::core::w;

    unsafe {
        let subkey = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize");
        let mut hkey = windows::Win32::System::Registry::HKEY::default();
        if RegOpenKeyExW(HKEY_CURRENT_USER, subkey, 0, KEY_READ | KEY_WRITE, &mut hkey).is_ok() {
            let mut current: u32 = 0;
            let mut size = 4u32;
            let val_name = w!("AppsUseLightTheme");
            if RegQueryValueExW(hkey, val_name, None, None, Some(&mut current as *mut _ as _), Some(&mut size)).is_err() { let _=RegCloseKey(hkey);return false; }
            
            let new_val: u32 = if current == 0 { 1 } else { 0 };
            let val_bytes = new_val.to_ne_bytes();
            if RegSetValueExW(hkey, val_name, 0, REG_DWORD, Some(&val_bytes)).is_err() { let _=RegCloseKey(hkey);return false; }
            let sys_name = w!("SystemUsesLightTheme");
            if RegSetValueExW(hkey, sys_name, 0, REG_DWORD, Some(&val_bytes)).is_err() { let _=RegCloseKey(hkey);return false; }
            let _ = RegCloseKey(hkey);

            let param = w!("ImmersiveColorSet");
            let mut result = 0usize;
            let _ = SendMessageTimeoutW(
                HWND_BROADCAST,
                WM_SETTINGCHANGE,
                windows::Win32::Foundation::WPARAM(0),
                windows::Win32::Foundation::LPARAM(param.as_ptr() as isize),
                SMTO_ABORTIFHUNG,
                1000,
                Some(&mut result),
            );
            return true;
        }
    }
    false
}

#[tauri::command]
fn through_toggle(app:AppHandle,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{
    let on=!state.click_through.load(Ordering::Relaxed);
    win::WindowManager::set_click_through(on);
    state.click_through.store(on,Ordering::Relaxed);
    let mut settings=state.settings.lock().unwrap();
    settings["through"]=json!(on);
    storage::save_json_file("settings.json",&settings)?;
    SETTINGS_VERSION.fetch_add(1, Ordering::Relaxed);
    let _=app.emit("settings:changed",settings.clone());
    Ok(on)
}

#[tauri::command]
fn auto_hide_toggle(app: AppHandle, state: tauri::State<'_, Arc<AppState>>) -> Result<bool, String> {
    let mut settings = state.settings.lock().unwrap();
    let on = !settings["autoHide"].as_bool().unwrap_or(false);
    let mut updated = settings.clone();
    updated["autoHide"] = json!(on);
    storage::save_json_file("settings.json", &updated)?;
    *settings = updated.clone();
    SETTINGS_VERSION.fetch_add(1, Ordering::Relaxed);
    drop(settings);
    let _ = app.emit("settings:changed", updated);
    Ok(on)
}

#[tauri::command]
async fn web_ai_permissions_reset(service: Option<String>, app: AppHandle) -> Result<u32, String> {
    let result=webai::permissions::reset(&app,service.as_deref()).await;
    result.map(|count|count as u32).map_err(|_|ai_http::text(&app.state::<Arc<AppState>>().settings.lock().unwrap(),
        "Не удалось сбросить разрешения сайта. Проверь, что WebView2 обновлён, и попробуй ещё раз.",
        "Could not reset site permissions. Update WebView2 and try again."))
}

#[tauri::command]
fn hover(state:Option<bool>,app:AppHandle)->bool{let _=app.emit("hover",state.unwrap_or(false));true}

#[tauri::command]
fn island_tall(on: Option<bool>, app: AppHandle, state: tauri::State<'_, Arc<AppState>>) -> Result<bool, String> {
    if win::WindowManager::placed_canvas().is_some() { return Ok(true); }
    let tall = on.unwrap_or(false);
    if state.is_tall.swap(tall, Ordering::Relaxed) == tall { return Ok(true); }
    apply_island_geometry(&app, &state).map(|_| true)
}

#[tauri::command]
fn island_layout() -> Value {
    win::WindowManager::placed_canvas().map_or(Value::Null, |canvas| canvas.layout())
}

#[tauri::command]
fn island_placement_drag(grab_x: f64, grab_y: f64, webview: tauri::Webview, app: AppHandle, state: tauri::State<'_, Arc<AppState>>) -> bool {
    webview.label() == "main" && placement::start_drag(&app, &state, grab_x, grab_y)
}

#[tauri::command]
fn island_placement_flush(webview: tauri::Webview, app: AppHandle, state: tauri::State<'_, Arc<AppState>>) -> bool {
    webview.label() == "main" && placement::toggle_flush(&app, &state)
}

#[tauri::command]
fn set_island_hidden(hidden:Option<bool>,app:AppHandle,state:tauri::State<'_,Arc<AppState>>)->Result<bool,String>{let window=app.get_window("main").ok_or("Main window unavailable")?;let hidden=hidden.unwrap_or(false);if hidden{window.hide()}else{window.show()}.map_err(|e|e.to_string())?;state.is_hidden.store(hidden,Ordering::Relaxed);snow_surface::refresh();appbar::refresh();Ok(true)}

#[tauri::command]
fn snow_state()->Value{snow_surface::state()}

#[tauri::command]
fn notch_pill(height:f64){appbar::set_pill_height(height);}

#[tauri::command]
fn notch_state()->Value{appbar::state()}

#[tauri::command]
fn fullscreen(state:tauri::State<'_, Arc<AppState>>)->bool{state.main_hwnd.lock().unwrap().map(|h|win::WindowManager::system_context(HWND(h as _))["fullscreen"].as_bool().unwrap_or(false)).unwrap_or(false)}

#[tauri::command]
fn fullscreen_hide_toggle(app:AppHandle,state:tauri::State<'_,Arc<AppState>>)->Result<bool,String>{
 let on=!state.settings.lock().unwrap()["hideInFullscreen"].as_bool().unwrap_or(true);
 let _=settings_set(Some(json!({"hideInFullscreen":on})),app,state);
 Ok(on)
}

#[tauri::command]
fn hotkeys_check(app:AppHandle,state:tauri::State<'_,Arc<AppState>>)->Vec<String>{use tauri_plugin_global_shortcut::{GlobalShortcutExt,Shortcut};let settings=state.settings.lock().unwrap().clone();let settings=visibility::shortcut_settings(&settings,false);settings.as_object().into_iter().flatten().filter(|(k,_)|k.starts_with("hotkey")).filter_map(|(_,v)|v.as_str()).filter(|s|!s.is_empty()).filter_map(|s|match s.parse::<Shortcut>(){Ok(shortcut)if app.global_shortcut().is_registered(shortcut)=>None,_=>Some(format!("Shortcut unavailable: {s}"))}).collect()}

#[tauri::command]
async fn open_settings(section: Option<String>, app: AppHandle, state: tauri::State<'_, Arc<AppState>>) -> Result<bool, String> {
    app_log(&format!("open_settings entered with section: {:?}", section));
    if let Some(sec) = &section {
        *state.settings_target.lock().unwrap() = Some(sec.clone());
    }

    let window_app = app.clone();
    let window = tauri::async_runtime::spawn_blocking(move || ensure_aux_window(&window_app, "settings")).await.map_err(|e|e.to_string())??;
        app_log("showing settings window");
        let _ = window.unminimize();
        let _ = window.show();
        if !win::WindowManager::passive_qa() { let _ = window.set_focus(); }
        if let Some(sec) = section {
            let _ = app.emit("settings:goto", sec);
        }
        Ok(true)
}

#[tauri::command]
fn open_path(path:Option<String>,reveal:Option<bool>,elevated:Option<bool>)->Result<bool,String>{system::open_path(&path.ok_or("Path is required")?,reveal.unwrap_or(false),elevated.unwrap_or(false)).map(|_|true)}

#[tauri::command]
fn open_captures(kind:Option<String>,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{let settings=state.settings.lock().unwrap().clone();let path=capture::output_dir(&settings,kind.as_deref().unwrap_or("screenshot"))?;system::open_path(&path.to_string_lossy(),false,false).map(|_|true)}

#[tauri::command]
fn run_shell(shell:Option<String>,command:Option<String>)->Result<bool,String>{system::run_shell(&shell.unwrap_or_default(),&command.ok_or("Command is required")?).map(|_|true)}

#[tauri::command]
fn quit(app: AppHandle, state: tauri::State<'_, Arc<AppState>>) {
    app_log("quit command invoked by frontend!");
    let auto_install = state.settings.lock().unwrap()["autoInstallUpdates"] == true;
    updates::quit(app, auto_install);
}

#[tauri::command]
fn restart_island(app: AppHandle) -> bool {
    if let Err(error) = watchdog::spawn_replacement() {
        app_log(&format!("Island restart failed: {error}"));
        let _ = app.emit("island:warn", error);
        return false;
    }
    finalize_background(&app);
    app.exit(0);
    true
}

#[tauri::command]
async fn update_check(app:AppHandle)->Result<Option<Value>,String> {
    let (release, ()) = tokio::join!(updates::check(app.clone()), ui_patches::check(&app, false));
    release
}

fn start_update_monitor(app: AppHandle, state: Arc<AppState>) {
    tauri::async_runtime::spawn(async move {
        // Isolated acceptance runs never check or install production updates.
        if win::WindowManager::passive_qa() { return; }
        tokio::time::sleep(std::time::Duration::from_secs(30)).await;
        loop {
            if state.settings.lock().unwrap()["checkUpdates"].as_bool().unwrap_or(true) {
                let download = state.settings.lock().unwrap()["autoDownloadUpdates"].as_bool().unwrap_or(true);
                let full_update = async {
                    match updates::check(app.clone()).await {
                        Ok(Some(_)) => {
                            let still_enabled = state.settings.lock().unwrap()["autoDownloadUpdates"] != false;
                            let status = updates::status();
                            if download && still_enabled && status["canInstall"] == true && status["status"] == "available" {
                                let _ = updates::download(app.clone()).await;
                            }
                        }
                        Ok(None) => {}
                        Err(error) => app_log(&format!("Update check: {error}")),
                    }
                };
                tokio::join!(full_update, ui_patches::check(&app, download));
            }
            tokio::time::sleep(std::time::Duration::from_secs(6 * 60 * 60)).await;
        }
    });
}

#[tauri::command]
async fn update_install(app:AppHandle)->Result<bool,String>{updates::install(app).await}

#[tauri::command]
async fn update_status(app:AppHandle)->Value{
    let _=tauri::async_runtime::spawn_blocking(move || updates::restore(&app)).await;
    updates::status()
}
#[tauri::command]
async fn update_download(app:AppHandle)->Result<bool,String>{updates::download(app).await}
#[tauri::command]
fn update_cancel()->bool{updates::cancel()}
#[tauri::command]
fn ui_patch_status()->Value{ui_patches::status()}
#[tauri::command]
async fn ui_patch_download(app:AppHandle)->Result<bool,String>{ui_patches::download(&app).await}
#[tauri::command]
fn ui_patch_fallback(app:AppHandle)->Result<bool,String>{ui_patches::fallback(&app)}
#[tauri::command]
fn upload_key_status()->bool{storage::load_secret("upload").is_some_and(|key|!key.is_empty())}
#[tauri::command]
fn upload_key_set(key:String)->Result<bool,String>{storage::save_secret("upload",key.trim())?;Ok(!key.trim().is_empty())}
#[tauri::command]
async fn diagnostics_summary(state:tauri::State<'_,Arc<AppState>>)->Result<Value,String>{let state=state.inner().clone();tauri::async_runtime::spawn_blocking(move||diagnostics::summary(&state)).await.map_err(|_|"Diagnostics unavailable".into())}
#[tauri::command]
async fn diagnostics_report(app:AppHandle,state:tauri::State<'_,Arc<AppState>>)->Result<String,String>{let state=state.inner().clone();tauri::async_runtime::spawn_blocking(move||diagnostics::text_report(&app,&state)).await.map_err(|_|"Diagnostics unavailable".into())}
#[tauri::command]
fn frontend_log_error(source:String,message:String,stack:Option<String>){
    let clean_source:String=source.chars().take(64).collect();
    let clean_msg:String=message.chars().take(500).collect();
    app_log(&format!("[frontend:{clean_source}] {clean_msg}"));
    if let Some(st)=stack.filter(|s|!s.trim().is_empty()){
        let truncated:String=st.chars().take(1500).collect();
        app_log(&format!("[frontend:{clean_source}:stack] {truncated}"));
    }
}

#[tauri::command]
fn timer_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.timer_data.lock().unwrap().clone()
}

#[tauri::command]
fn timer_set(json:Option<String>,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{let data=json.ok_or("Data is required")?;serde_json::from_str::<Value>(&data).map_err(|e|e.to_string())?;storage::save_string_file("timer.json",&data)?;*state.timer_data.lock().unwrap()=data;discord_rpc::notify();Ok(true)}

#[tauri::command]
fn reminders_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.reminders_data.lock().unwrap().clone()
}

#[tauri::command]
fn reminders_set(json:Option<String>,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{let data=json.ok_or("Data is required")?;serde_json::from_str::<Value>(&data).map_err(|e|e.to_string())?;storage::save_string_file("reminders.json",&data)?;*state.reminders_data.lock().unwrap()=data;Ok(true)}

#[tauri::command]
fn note_folders_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.note_folders_data.lock().unwrap().clone()
}

#[tauri::command]
fn note_folders_set(json:Option<String>,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{let data=json.ok_or("Data is required")?;serde_json::from_str::<Value>(&data).map_err(|e|e.to_string())?;storage::save_string_file("note_folders.json",&data)?;*state.note_folders_data.lock().unwrap()=data;Ok(true)}

#[tauri::command]
fn note_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.note_data.lock().unwrap().clone()
}

#[tauri::command]
fn note_set(text:Option<String>,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{let data=text.ok_or("Data is required")?;storage::save_string_file("notes.json",&data)?;*state.note_data.lock().unwrap()=data;Ok(true)}

#[tauri::command]
fn note_export(id:Option<String>,title:Option<String>,text:Option<String>,state:tauri::State<'_,Arc<AppState>>)->Result<Value,String>{
 let folders=state.note_folders_data.lock().unwrap().clone();
 let current=state.note_data.lock().unwrap().clone();
 let (title,text)=notes::selected(id.as_deref(),title,text,&folders,&current)?;
 let vault=state.settings.lock().unwrap()["obsidianVaultPath"].as_str().unwrap_or("").to_owned();
 notes::export(std::path::Path::new(&vault),&title,&text)
}

#[tauri::command]
fn chat_get(state: tauri::State<'_, Arc<AppState>>) -> String {
    state.chat_data.lock().unwrap().clone()
}

#[tauri::command]
fn chat_set(json:Option<String>,state:tauri::State<'_, Arc<AppState>>)->Result<bool,String>{let data=json.ok_or("Data is required")?;serde_json::from_str::<Value>(&data).map_err(|e|e.to_string())?;storage::save_string_file("chat.json",&data)?;*state.chat_data.lock().unwrap()=data;Ok(true)}

pub(crate) fn set_webview_memory_low(app: &AppHandle, label: &str, low: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows_core_webview::Interface;
    if let Some(view) = app.get_webview(label) {
        let level = if low {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
        } else {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
        };
        let _ = view.with_webview(move |platform| unsafe {
            if let Ok(core) = platform.controller().CoreWebView2() {
                if let Ok(core19) = core.cast::<ICoreWebView2_19>() {
                    let _ = core19.SetMemoryUsageTargetLevel(level);
                }
            }
        });
    }
}

static OVERLAY_WANTS_VISIBLE: AtomicBool = AtomicBool::new(false);

pub(crate) fn resume_webview(app: &AppHandle, label: &str) {
    use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_3;
    use windows_core_webview::Interface;
    if label == "overlay" {
        OVERLAY_WANTS_VISIBLE.store(true, Ordering::SeqCst);
    }
    set_webview_memory_low(app, label, false);
    if let Some(view) = app.get_webview(label) {
        let _ = view.with_webview(|platform| unsafe {
            if let Ok(core) = platform.controller().CoreWebView2() {
                if let Ok(core3) = core.cast::<ICoreWebView2_3>() {
                    let _ = core3.Resume();
                }
            }
        });
    }
}

pub(crate) fn suspend_hidden_webview(app: &AppHandle, label: &str) {
    use webview2_com::{Microsoft::Web::WebView2::Win32::ICoreWebView2_3, TrySuspendCompletedHandler};
    use windows_core_webview::Interface;
    let is_overlay = label == "overlay";
    if is_overlay {
        OVERLAY_WANTS_VISIBLE.store(false, Ordering::SeqCst);
    }
    set_webview_memory_low(app, label, true);
    if let Some(view) = app.get_webview(label) {
        let _ = view.with_webview(move |platform| unsafe {
            if let Ok(core) = platform.controller().CoreWebView2() {
                if let Ok(core3) = core.cast::<ICoreWebView2_3>() {
                    let completed_core = core3.clone();
                    let handler = TrySuspendCompletedHandler::create(Box::new(move |_, _| {
                        // A new capture can overtake the asynchronous suspension completion.
                        if is_overlay && OVERLAY_WANTS_VISIBLE.load(Ordering::SeqCst) {
                            let _ = completed_core.Resume();
                        }
                        Ok(())
                    }));
                    let _ = core3.TrySuspend(&handler);
                }
            }
        });
    }
}

pub(crate) fn run_power_action(action: &str) -> bool {
    commands::files_ai::power_action(Some(action.to_owned()))
}

#[tauri::command]
fn click(app:AppHandle){let _=app.emit("island:toggle",json!({}));}

#[tauri::command]
fn clipboard(app:AppHandle){let _=app.emit("island:toggle",json!({"tab":"clipboard"}));}

#[tauri::command]
fn text(app:AppHandle){let _=app.emit("island:toggle",json!({"tab":"text"}));}

#[tauri::command]
fn chat(app:AppHandle){let _=app.emit("island:toggle",json!({"tab":"chat"}));}

#[tauri::command]
fn note(app:AppHandle){let _=app.emit("island:toggle",json!({"tab":"note"}));}


static ITEM_SEQUENCE:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(0);
pub(crate) fn new_item_id(prefix:&str)->String{format!("{}-{}-{}",prefix,media::now_ms(),ITEM_SEQUENCE.fetch_add(1,Ordering::Relaxed))}
fn merge_settings(target: &mut Value, patch: &Value) {
    let (Some(target), Some(patch)) = (target.as_object_mut(), patch.as_object()) else { return; };
    for (key, value) in patch {
        let Some(existing) = target.get(key) else { continue; };
        let valid = if key == "weatherUtcOffset" {
            value.is_null() || value.as_i64().is_some_and(|n| (-86399..=86399).contains(&n))
        } else {
            (existing.is_boolean() && value.is_boolean()) || (existing.is_number() && value.is_number())
                || (existing.is_string() && value.is_string()) || (existing.is_array() && value.is_array())
                || (existing.is_object() && value.is_object())
        };
        if valid { target.insert(key.clone(), value.clone()); }
    }
}
#[cfg(test)]
#[test]
fn optional_weather_offset_can_be_reset_without_accepting_invalid_settings() {
    let mut settings=default_settings();
    merge_settings(&mut settings,&json!({"weatherUtcOffset":3600,"autostart":"wrong","unknown":true}));
    assert_eq!(settings["weatherUtcOffset"],3600);assert_eq!(settings["autostart"],true);assert!(settings["unknown"].is_null());
    merge_settings(&mut settings,&json!({"weatherUtcOffset":999999}));assert_eq!(settings["weatherUtcOffset"],3600);
    merge_settings(&mut settings,&json!({"weatherUtcOffset":null}));assert!(settings["weatherUtcOffset"].is_null());
}
pub(crate) static FULLSCREEN_SHORTCUTS:AtomicBool=AtomicBool::new(false);
pub(crate) static HOTKEY_RECORDING_UNTIL:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(0);
pub(crate) fn settings_is_foreground(app:&AppHandle)->bool{app.get_webview_window("settings").and_then(|window|window.hwnd().ok()).is_some_and(|hwnd|unsafe{windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow().0 as isize==hwnd.0 as isize})}
#[tauri::command]
fn hotkeys_recording(on:bool,app:AppHandle,state:tauri::State<'_,Arc<AppState>>)->bool{
 if win::WindowManager::passive_qa(){return true;}
 if on&&!settings_is_foreground(&app){return false;}
 let next=if on{media::now_ms()+15000}else{0};let previous=HOTKEY_RECORDING_UNTIL.swap(next,Ordering::Relaxed);
 if !on||previous==0||previous<=media::now_ms(){let errors=register_hotkeys(&app,&state.settings.lock().unwrap());*state.hotkey_errors.lock().unwrap()=errors;}
 true
}
pub(crate) fn register_hotkeys(app:&AppHandle,settings:&Value)->Vec<String>{
 if win::WindowManager::passive_qa() { return Vec::new(); }
 let filtered=visibility::shortcut_settings(settings,FULLSCREEN_SHORTCUTS.load(Ordering::Relaxed));let settings=&filtered;
 use tauri_plugin_global_shortcut::{GlobalShortcutExt,Shortcut,ShortcutState};let manager=app.global_shortcut();let _=manager.unregister_all();let mut errors=Vec::new();
 if HOTKEY_RECORDING_UNTIL.load(Ordering::Relaxed)>media::now_ms(){return errors;}
 for(key,value)in settings.as_object().into_iter().flatten(){if !key.starts_with("hotkey"){continue;}let Some(text)=value.as_str().filter(|s|!s.is_empty())else{continue;};let shortcut=match text.parse::<Shortcut>(){Ok(s)=>s,Err(_)=>{errors.push(format!("Invalid shortcut: {text}"));continue;}};let key=key.clone();if let Err(error)=manager.on_shortcut(shortcut,move|app,_,event|{if event.state==ShortcutState::Pressed{handle_hotkey(app,&key);}}){errors.push(format!("{text}: {error}"));}}

 if FULLSCREEN_SHORTCUTS.load(Ordering::Relaxed) {return errors;}
 let launcher:Value=serde_json::from_str(&storage::load_string_file("launcher_hotkeys.json","{}")).unwrap_or(json!({}));
 for (id,value) in launcher.as_object().into_iter().flatten(){
    let Some(text)=value.as_str().filter(|s|!s.is_empty())else{continue;};
    let shortcut=match text.parse::<Shortcut>(){Ok(shortcut)=>shortcut,Err(_)=>{errors.push(format!("Invalid launcher shortcut: {text}"));continue;}};
    if manager.is_registered(shortcut){errors.push(format!("Duplicate shortcut: {text}"));continue;}
    let id=id.clone();if let Err(error)=manager.on_shortcut(shortcut,move|app,_,event|{if event.state==ShortcutState::Pressed{if let Err(error)=commands::launcher_shelf::launcher_launch(Some(id.clone()),None,app.state::<Arc<AppState>>()){let _=app.emit("island:warn",error);}}}){errors.push(format!("{text}: {error}"));}
 }
 errors
}
fn handle_hotkey(app:&AppHandle,key:&str){let state=app.state::<Arc<AppState>>();match key{
 "hotkeyAutoHide"=>{if let Err(error)=auto_hide_toggle(app.clone(),state){let _=app.emit("island:warn",error);}},
 "hotkeyFullscreen"=>{let on=!state.settings.lock().unwrap()["hideInFullscreen"].as_bool().unwrap_or(true);let _=settings_set(Some(json!({"hideInFullscreen":on})),app.clone(),state);},
 "hotkeyPalette"=>{if state.click_through.load(Ordering::Relaxed){let _=through_toggle(app.clone(),state.clone());}take_focus(app.clone());let _=app.emit("island:palette",());},"hotkeyToggle"=>{let _=app.emit("island:toggle",json!({}));},"hotkeyClipboard"=>{let _=app.emit("island:toggle",json!({"tab":"clipboard"}));},"hotkeyChat"=>{let _=app.emit("island:toggle",json!({"tab":"chat"}));},
 "hotkeyArea"|"hotkeyScreen"|"hotkeyOcr"|"hotkeyQr"|"hotkeyColor"|"hotkeyRecord"=>{let mode=match key{"hotkeyScreen"=>"screen","hotkeyOcr"=>"ocr","hotkeyQr"=>"qr","hotkeyColor"=>"color","hotkeyRecord"=>"record",_=>"area"};let app=app.clone();let state=state.inner().clone();tauri::async_runtime::spawn(async move{let _=commands::capture::start_capture_flow(Some(mode.into()),app,state).await;});},
 "hotkeyPlainPaste"=>{if let Some(text)=clip_current_text(){let _=clipboard::paste_to_focused_window(&text);}},"hotkeyMic"=>{let _=audio::toggle_mute(true);},"hotkeyThrough"=>{let _=through_toggle(app.clone(),state);},"hotkeyTheme"=>{let mut settings=state.settings.lock().unwrap();let next=if settings["theme"]==json!("dark"){"light"}else{"dark"};settings["theme"]=json!(next);let _=storage::save_json_file("settings.json",&settings);let _=app.emit("settings:changed",settings.clone());},
 "hotkeyMediaPill"=>{let mut settings=state.settings.lock().unwrap();let kinds=["normal","title","player","lyrics"];let current=settings["mediaPill"].as_str().unwrap_or("normal");let next=kinds[(kinds.iter().position(|s|*s==current).unwrap_or(0)+1)%kinds.len()];settings["mediaPill"]=json!(next);let _=storage::save_json_file("settings.json",&settings);let _=app.emit("settings:changed",settings.clone());},
 "hotkeyDictate"=>{let _=speech::toggle(app.clone(),state.settings.lock().unwrap().clone(),None);},
 "hotkeyVoiceCommand"=>{if let Err(error)=speech::toggle(app.clone(),state.settings.lock().unwrap().clone(),Some("command".into())){let _=app.emit("dictation:error",error);}},
 "hotkeyVpn"=>{let app=app.clone();tauri::async_runtime::spawn(async move{let _=vpn_toggle_now(app).await;});},
 "hotkeyVpn2"=>{let app=app.clone();tauri::async_runtime::spawn(async move{if let Err(error)=commands::integrations::vpn_toggle_second().await{let _=app.emit("island:warn",error);}});},
 "hotkeyWebAi"=>{let _=webai::open(app,None);},
 _=>{let _=app.emit("island:warn","This shortcut integration is unavailable");}}}

#[tauri::command]
fn window_diagnostics(snapshot:Option<bool>,state:tauri::State<'_, Arc<AppState>>)->Value{
    let handle = *state.main_hwnd.lock().unwrap();
    let Some(handle) = handle else { return Value::Null; };
    let hwnd = HWND(handle as _);
    let mut diagnostics = win::WindowManager::diagnostics(hwnd);
    if mirror::passive_frame_qa() {
        diagnostics["mirrorFrame"] = mirror::frame_diagnostics().unwrap_or(Value::Null);
    }
    if snapshot.unwrap_or(false) {
        if let Some(rect) = win::WindowManager::get_window_rect(hwnd) {
            match capture::screenshot(rect).and_then(|image| capture::data_url(&image)) {
                Ok(image) => diagnostics["snapshot"] = json!(image),
                Err(error) => diagnostics["snapshotError"] = json!(error),
            }
        }
    }
    diagnostics
}

/* ==========================================================================
   APPLICATION ENTRYPOINT
   ========================================================================== */

pub fn app_log(msg: &str) {
    use std::io::Write;
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    static LOG_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _guard = LOG_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let app_dir = storage::get_storage_dir();
    let log_path = app_dir.join("app.log");
    if std::fs::metadata(&log_path).is_ok_and(|meta| meta.len() > 2 * 1024 * 1024) {
        let _ = std::fs::rename(&log_path, app_dir.join("app.previous.log"));
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(log_path) {
        let _ = writeln!(f, "[+{}] {}", ts, msg);
    }
}

pub fn run() {
    std::panic::set_hook(Box::new(|info| {
        let payload = if let Some(s) = info.payload().downcast_ref::<&str>() {
            *s
        } else if let Some(s) = info.payload().downcast_ref::<String>() {
            s.as_str()
        } else {
            "non-string payload"
        };
        app_log(&format!("FATAL PANIC: {} at {:?}", payload, info.location()));
    }));
    app_log("run() entered");
    let _mta_lifetime = audio::MtaLifetime::new().expect("Cannot keep Windows MTA alive");

    // Single instance protection via named mutex in user local session
    let mutex_name = if win::WindowManager::passive_qa() {
        use std::hash::{Hash,Hasher};let mut hash=std::collections::hash_map::DefaultHasher::new();storage::get_storage_dir().hash(&mut hash);format!("Local\\WoodsIslandQA{:x}",hash.finish())
    }else{"Local\\WoodsIslandSingleInstance".into()};
    let mutex_name:Vec<u16>=mutex_name.encode_utf16().chain(Some(0)).collect();
    let mutex = unsafe { windows::Win32::System::Threading::CreateMutexW(None, true, windows::core::PCWSTR(mutex_name.as_ptr())) };
    if let Ok(_m) = mutex {
        let err = unsafe { windows::Win32::Foundation::GetLastError() };
        if err == windows::Win32::Foundation::ERROR_ALREADY_EXISTS {
            if win::WindowManager::passive_qa() {return;}
            app_log("Instance already running. Focusing settings window and exiting second instance cleanly.");
            unsafe {
                let win_name = windows::core::w!("Woods Island — настройки");
                if let Ok(hwnd) = windows::Win32::UI::WindowsAndMessaging::FindWindowW(None, win_name) {
                    if !hwnd.0.is_null() {
                        let _ = windows::Win32::UI::WindowsAndMessaging::ShowWindow(hwnd, windows::Win32::UI::WindowsAndMessaging::SW_SHOW);
                        let _ = windows::Win32::UI::WindowsAndMessaging::SetForegroundWindow(hwnd);
                    }
                }
            }
            return;
        }
    }
    app_log("step 1: mutex OK");

    let app_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| std::path::PathBuf::from("."));
    let db_path = storage::get_storage_dir().join("woods_island.db");
    let old_db = app_dir.join("woods_island.db");
    if !db_path.exists() && old_db.exists() && std::env::var_os("WOODS_ISLAND_DATA_DIR").is_none() { let _ = std::fs::copy(old_db, &db_path); }
    let clipboard_store = ClipboardStore::open_resilient(db_path).expect("Unable to initialize temporary clipboard");
    app_log("step 2: clipboard db OK");

    let mut loaded_settings = default_settings();
    if let Some(saved) = storage::load_json_file("settings.json") {
        loaded_settings["onboardingCompleted"]=json!(true);
        merge_settings(&mut loaded_settings, &saved);
    }
    if storage::migrate_upload_key(&mut loaded_settings).is_err() {
        storage::warn("Не удалось перенести ключ загрузки изображений. Исходные настройки сохранены.");
        loaded_settings.as_object_mut().unwrap().remove("uploadKey");
    }
    audio::configure(&loaded_settings);
    media::configure(&loaded_settings);
    music_bridge::configure(loaded_settings["sefirahBridge"].as_bool().unwrap_or(true));
    network::configure_vpn(&loaded_settings);
    agents::configure(loaded_settings["agentsAsk"]!=false);
    let mut browser_args = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();
    if loaded_settings["gpuAcceleration"]==false {
        if !browser_args.contains("--disable-gpu") {
            browser_args = format!("{browser_args} --disable-gpu").trim().to_string();
        }
    } else if !browser_args.contains("SkiaGraphite") {
        // Edge WebView2's Skia Graphite (Dawn D3D12) compiles HLSL PSOs synchronously on first draw
        // (130-390ms freezes on first open/tab switches and 100ms+ stalls on window resize).
        // Ganesh (ANGLE D3D11) keeps hardware GPU compositing with locked 6ms frame times.
        browser_args = format!("{browser_args} --disable-features=SkiaGraphite").trim().to_string();
    }
    if !browser_args.is_empty() {
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", browser_args);
    }
    // WinRT radio discovery requires MTA; the window thread belongs to OLE/STA.
    let loaded_controls = std::thread::spawn(system::controls).join()
        .unwrap_or_else(|_| json!({"wifi":null,"bluetooth":null,"dark":null,"ethernet":null,"vpns":[]}));

    let loaded_launcher_groups = storage::load_string_file("launcher_groups.json", "[]");
    let loaded_launcher_hotkeys = storage::load_string_file("launcher_hotkeys.json", "{}");
    let loaded_timer = storage::load_string_file("timer.json", "");
    let loaded_reminders = storage::load_string_file("reminders.json", "[]");
    let loaded_notes = storage::load_string_file("notes.json", "");
    let loaded_note_folders = storage::load_string_file("note_folders.json", "{}");
    let loaded_chat = storage::load_string_file("chat.json", "[]");
    app_log("step 3: storage files loaded OK");

    let state = Arc::new(AppState {
        is_expanded: AtomicBool::new(false),
        is_tall: AtomicBool::new(false),
        is_tucked: AtomicBool::new(false),
        is_hidden: AtomicBool::new(false),
        click_through: AtomicBool::new(loaded_settings["through"].as_bool().unwrap_or(false)),
        clipboard_store,
        settings: std::sync::Mutex::new(loaded_settings),
        settings_target: std::sync::Mutex::new(None),
        hotkey_errors: std::sync::Mutex::new(Vec::new()),
        island_rect: std::sync::Mutex::new(IslandRect {
            x: 270,
            y: 0,
            w: 220,
            h: 42,
            expanded: false,
        }),
        main_hwnd: std::sync::Mutex::new(None),
        active_monitor: std::sync::Mutex::new(None),
        controls: std::sync::Mutex::new(loaded_controls),
        launcher_groups: std::sync::Mutex::new(loaded_launcher_groups),
        launcher_hotkeys: std::sync::Mutex::new(loaded_launcher_hotkeys),
        timer_data: std::sync::Mutex::new(loaded_timer),
        reminders_data: std::sync::Mutex::new(loaded_reminders),
        note_data: std::sync::Mutex::new(loaded_notes),
        note_folders_data: std::sync::Mutex::new(loaded_note_folders),
        chat_data: std::sync::Mutex::new(loaded_chat),
        shelf_items: std::sync::Mutex::new(storage::load_json_file("shelf.json").and_then(|v|v.as_array().cloned()).unwrap_or_default()),
        launcher_items: std::sync::Mutex::new(storage::load_json_file("launcher.json").and_then(|v|v.as_array().cloned()).unwrap_or_default()),
    });
    app_log("step 3.5: AppState Arc created OK");

    let state_clone = state.clone();
    app_log("step 4: calling tauri::Builder::default()");
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_drag::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(state)
        .setup(move |app| {
            app_log("setup hook executing");
            phone::initialize(app.handle().clone(),state_clone.clone());
            let surface_app=app.handle().clone();
            app.listen("settings:changed",move |_|{let app=surface_app.clone();tauri::async_runtime::spawn_blocking(move||webai::refresh_surfaces(&app));});
            if let Some(window) = app.get_window("main") {
                app_log("found main webview window");
                let _win_clone = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        app_log("main window CloseRequested prevented");
                    }
                });
                if let Ok(hwnd) = window.hwnd() {
                    app_log(&format!("main hwnd: {:?}", hwnd.0));
                    let hwnd_val = hwnd.0 as isize;
                    *state_clone.main_hwnd.lock().unwrap() = Some(hwnd_val);
                    if win::WindowManager::passive_qa() { window.set_focusable(false)?; }
                    win::WindowManager::setup_island_window(windows::Win32::Foundation::HWND(hwnd.0 as _), 760, 480);
                    app_log("setup_island_window completed");
                    window.set_content_protected(!state_clone.settings.lock().unwrap()["captureVisible"].as_bool().unwrap_or(false))?;
                    apply_island_geometry(app.handle(), &state_clone).map_err(std::io::Error::other)?;
                    if let Some(main_webview) = app.get_webview("main") {
                        watchdog::attach_process_failed(&main_webview);
                    }
                    watchdog::start(app.handle().clone(), hwnd_val);
                    snow_surface::start(app.handle().clone(),state_clone.clone());
                    mirror::start();
                    let dock_app = app.handle().clone();
                    let dock_state = state_clone.clone();
                    dock::start(Arc::new(move || {
                        restore_island_visible(&dock_app, &dock_state, true);
                    }));
                    let dock_l_app = app.handle().clone();
                    let dock_l_state = state_clone.clone();
                    app.listen("launcher:changed", move |_| {
                        let _ = apply_island_geometry(&dock_l_app, &dock_l_state);
                    });
                    appbar::start(app.handle().clone(),state_clone.clone(),apply_island_geometry);
                    if !win::WindowManager::passive_qa() {
                        setup_tray(app.handle(), state_clone.clone());
                    }
                }
            }
            if !(win::WindowManager::passive_qa() && std::env::var("WOODS_QA_SKIP_CLIPBOARD").as_deref()==Ok("1")) {
                clipboard::start_watcher(app.handle().clone(), state_clone.clone());
            }
            obs::start_loop(app.handle().clone(), state_clone.clone());
            agents::start(app.handle().clone());
            local_api::start(app.handle().clone(), &state_clone.settings.lock().unwrap().clone());
            start_update_monitor(app.handle().clone(), state_clone.clone());
            ui_patches::recover_unready(app.handle().clone());
            notifications::start(app.handle().clone(), state_clone.clone());
            telemetry::start(app.handle().clone(), state_clone.clone());
            calendar::start(app.handle().clone(), state_clone.clone());
            calls::start(app.handle().clone(), state_clone.clone());
            peripherals::start(app.handle().clone(), state_clone.clone());
            network::start_controls_monitor(app.handle().clone(), state_clone.clone());
            system_load::start(app.handle().clone(),state_clone.clone());
            let icon_app=app.handle().clone();let icon_state=state_clone.clone();
            tauri::async_runtime::spawn_blocking(move||hydrate_launcher_icons(&icon_app,&icon_state));
            let hotkey_errors = register_hotkeys(app.handle(), &state_clone.settings.lock().unwrap().clone());
            *state_clone.hotkey_errors.lock().unwrap()=hotkey_errors.clone();
            if !hotkey_errors.is_empty() { app_log("Some global shortcuts could not be registered"); }
            start_cursor_loop(app.handle().clone(), state_clone);
            app_log("start_cursor_loop launched");
            media::start_media_loop(app.handle().clone());
            discord_rpc::start(app.handle().clone(), app.state::<Arc<AppState>>().inner().clone());
            app_log("start_media_loop launched");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            window_diagnostics,
            page_pong,
            watchdog_status,
            snow_state,
            notch_pill,
            notch_state,
            bootstrap,
            pets_catalog, pets_import_codex, pets_asset,
            report_page_scale,
            report_island_rect,
            web_ai_popped,
            web_ai_open,
            web_ai_embed,
            web_ai_hide,
            web_ai_browser,
            web_ai_window,
            web_ai_status,
            web_ai_window_attach,
            web_ai_window_present,
            web_ai_window_reveal,
            web_ai_reload,
            web_ai_window_close,
            web_ai_window_show,
            agents_now,
            agents_connect,
            agents_connections,
            agents_answer,
            runs_as_admin,
            news_told,
            news_get,
            whatsnew_clip,
            license_status,
            license_activate,
            license_remove,
            settings_get,
            settings_set,
            settings_target,
            monitors_list,
            commands::launcher_shelf::shelf_list,
            commands::launcher_shelf::shelf_add,
            commands::launcher_shelf::shelf_remove,
            commands::launcher_shelf::shelf_clear,
            commands::launcher_shelf::phone_start,
            commands::launcher_shelf::phone_state,
            commands::launcher_shelf::phone_stop,
            commands::launcher_shelf::phone_renew,
            commands::launcher_shelf::phone_allow,
            commands::launcher_shelf::phone_deny,
            commands::launcher_shelf::phone_send,
            commands::launcher_shelf::phone_unsend,
            commands::launcher_shelf::phone_firewall,
            commands::launcher_shelf::launcher_list,
            commands::launcher_shelf::launcher_add,
            commands::launcher_shelf::launcher_pick_paths,
            commands::launcher_shelf::launcher_add_link,
            commands::launcher_shelf::launcher_edit_link,
            commands::launcher_shelf::launcher_remove,
            commands::launcher_shelf::launcher_reorder,
            commands::launcher_shelf::launcher_launch,
            commands::launcher_shelf::launcher_launch_admin,
            commands::launcher_shelf::launcher_edit_item,
            commands::launcher_shelf::launcher_link_icon,
            commands::launcher_shelf::launcher_pick_icon,
            commands::launcher_shelf::launcher_groups_get,
            commands::launcher_shelf::launcher_groups_set,
            commands::launcher_shelf::launcher_hotkeys_get,
            commands::launcher_shelf::launcher_hotkeys_set,
            controls_get,
            audio_mixer_get,
            audio_mixer_set,
            brightness_get,
            brightness_set,
            system_load_get,
            system_load_status,
            task_manager_open,
            controls_set,
            obs_state,
            obs_password_set,
            obs_password_status,
            weather_get,
            weather_refresh,
            weather_search,
            rates,
            take_focus,
            release_focus,
            clip_list,
            clip_paste,
            clip_pin,
            clip_delete,
            clip_clear,
            clip_current_text,
            clip_text,
            clip_set_text,
            clip_set_png,
            media_control,
            media_sources,
            media_pick,
            media_rename,
            media_seek,
            media_cover_recover,
            lyrics_get,
            player_volume,
            player_volume_set,
            audio_devices,
            audio_inputs,
            audio_set_default,
            volume_set,
            volume_step,
            volume_mute_toggle,
            mic_toggle,
            wifi_networks,
            wifi_join,
            wifi_leave,
            bt_devices,
            peripherals_get,
            peripherals_refresh,
            peripherals_g435_measure,
            bt_switch,
            vpn_chip,
            vpn_refresh,
            vpn_toggle_now,
            theme_flip,
            through_toggle,
            auto_hide_toggle,
            web_ai_permissions_reset,
            hover,
            island_tall,
            island_layout,
            island_placement_drag,
            island_placement_flush,
            set_island_hidden,
            fullscreen,
            fullscreen_hide_toggle,
            hotkeys_check,
            hotkeys_recording,
            open_settings,
            open_path,
            open_captures,
            commands::capture::recent_captures,
            commands::capture::capture_copy,
            commands::integrations::calendar_list,
            commands::integrations::calendar_upsert,
            commands::integrations::calendar_remove,
            commands::integrations::calendar_sync,
            commands::integrations::call_status,
            commands::integrations::call_focus,
            commands::integrations::plugins_list,
            commands::integrations::plugins_toggle,
            commands::integrations::plugins_run,
            commands::integrations::plugins_open_dir,
            commands::integrations::plugins_create_sample,
            commands::integrations::vpn_toggle_second,
            commands::integrations::hotkey_conflict_owners,
            commands::integrations::resolved_position_mode,
            commands::integrations::discord_rpc_status,
            commands::integrations::discord_rpc_reconnect,
            commands::integrations::discord_rpc_test,
            commands::integrations::discord_rpc_focus_sync,
            commands::integrations::local_api_status,
            commands::integrations::local_api_regenerate_token,
            run_shell,
            quit,
            restart_island,
            update_check,
            update_install,
            update_status,
            ui_patch_status,
            ui_patch_download,
            ui_patch_fallback,
            update_download,
            update_cancel,
            upload_key_status,
            upload_key_set,
            diagnostics_summary,
            diagnostics_report,
            frontend_log_error,
            timer_get,
            timer_set,
            reminders_get,
            reminders_set,
            note_folders_get,
            note_folders_set,
            note_export,
            note_get,
            note_set,
            chat_get,
            chat_set,
            commands::capture::color_history,
            commands::capture::color_pick,
            commands::capture::color_patch,
            commands::capture::picker_size,
            commands::capture::pick_sound,
            commands::capture::chime,
            commands::capture::chime_try,
            commands::capture::capture_start,
            commands::capture::capture_cancel,
            commands::capture::overlay_pending,
            commands::capture::overlay_left,
            commands::capture::capture_region,
            commands::capture::capture_region_drawn,
            commands::capture::prtsc_taken,
            commands::capture::record_start,
            commands::capture::record_begin,
            commands::capture::record_stop,
            commands::capture::ocr_file,
            commands::capture::ocr_languages,
            commands::capture::upload_image,
            commands::capture::editor_open,
            commands::capture::editor_save,
            commands::capture::editor_image,
            commands::files_ai::files_held,
            commands::files_ai::everything_status,
            commands::files_ai::files_search,
            commands::files_ai::files_warm,
            commands::files_ai::attach_data,
            commands::files_ai::attach_paths,
            commands::files_ai::attach_pick,
            commands::files_ai::attachments_prune,
            commands::files_ai::notifications_access,
            commands::files_ai::notifications_request,
            commands::files_ai::notifications_icon,
            commands::files_ai::palette_apps,
            commands::files_ai::installed_browsers,
            commands::files_ai::open_programs,
            commands::files_ai::palette_recent,
            commands::files_ai::palette_icon,
            commands::files_ai::power_action,
            commands::files_ai::power_schedule,
            commands::files_ai::dictate_toggle,
            commands::files_ai::dictate_cancel,
            commands::files_ai::ai_models,
            commands::files_ai::ai_chat,
            commands::files_ai::ai_run,
            commands::files_ai::ai_cancel,
            commands::files_ai::ai_key_set,
            commands::files_ai::ai_key_status,
            commands::files_ai::ai_proxy_set,
            commands::files_ai::ai_test,
            commands::files_ai::stt_key_set,
            commands::files_ai::stt_key_status,
            commands::files_ai::stt_test,
            click,
            clipboard,
            text,
            chat,
            note
        ]);
    app_log("step 5: about to call .build()");
    let mut context = tauri::generate_context!();
    ui_patches::select_assets(&mut context);
    let app = builder
        .build(context)
        .expect("error while building Woods Island application");
    app_log("step 6: .build() succeeded, about to call .run()");
    app.run(|_app, event| {
        match &event {
            tauri::RunEvent::Ready => {
                app_log("RunEvent::Ready received!");
            }
            tauri::RunEvent::ExitRequested { api, code, .. } => {
                app_log(&format!("RunEvent::ExitRequested with code {:?}", code));
                if code.is_none() { api.prevent_exit(); } else { finalize_background(_app); }
            }
            tauri::RunEvent::MainEventsCleared => {}
            tauri::RunEvent::TrayIconEvent(tauri::tray::TrayIconEvent::Move { .. }) => {}
            tauri::RunEvent::Exit => {
                app_log("RunEvent: Exit");
            }
            _ => {}
        }
    });
}
