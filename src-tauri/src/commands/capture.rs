//! Screenshot, color picker, screen recording, OCR, image editor, chime, and overlay lifecycle commands.

use crate::{
    capture, clipboard, ensure_aux_window, focus_overlay_now, recorder,
    storage, suspend_hidden_webview, system, win, AppState,
};
use serde_json::{json, Value};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager};
use windows::Win32::Foundation::HWND;

static OVERLAY_PENDING: Mutex<Option<Value>> = Mutex::new(None);
static OVERLAY_TOKEN: AtomicU64 = AtomicU64::new(1);
static OVERLAY_LEAVE: Mutex<Option<(u64, std::sync::mpsc::Sender<()>)>> = Mutex::new(None);

pub(crate) fn overlay_active(app: &AppHandle) -> bool {
    app.get_webview_window("overlay").is_some_and(|window| window.is_visible().unwrap_or(true))
}
fn play_chime(sound: Option<&str>) -> bool {
    if let Some(path) = sound.filter(|s| !s.is_empty()) {
        let path: Vec<u16> = path.encode_utf16().chain(Some(0)).collect();
        unsafe {
            windows::Win32::Media::Audio::PlaySoundW(
                windows::core::PCWSTR(path.as_ptr()),
                None,
                windows::Win32::Media::Audio::SND_ASYNC
                    | windows::Win32::Media::Audio::SND_FILENAME,
            )
            .as_bool()
        }
    } else {
        unsafe {
            windows::Win32::Media::Audio::PlaySoundW(
                windows::core::w!("SystemNotification"),
                None,
                windows::Win32::Media::Audio::SND_ASYNC | windows::Win32::Media::Audio::SND_ALIAS,
            )
            .as_bool()
        }
    }
}

#[tauri::command]
pub fn color_history() -> Vec<String> {
    storage::load_json_file("colors.json")
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default()
        .iter()
        .filter_map(|v| v.as_str().map(str::to_owned))
        .collect()
}

#[tauri::command]
pub async fn color_pick(x: Option<f64>, y: Option<f64>, app: AppHandle) -> Result<String, String> {
    let _activity = crate::watchdog::protect_activity()?;
    let app_work = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rect = capture::region(x.unwrap_or(0.), y.unwrap_or(0.), 0.00001, 0.00001)?;
        let image = capture::selected_image(windows::Win32::Foundation::RECT {
            left: rect.left,
            top: rect.top,
            right: rect.left + 1,
            bottom: rect.top + 1,
        })
        .map_err(|e| capture::friendly_error(&e))?;
        let p = image.get_pixel(0, 0);
        let hex = format!("#{:02X}{:02X}{:02X}", p[0], p[1], p[2]);
        let _ = clipboard::set_text(&hex);
        let mut history = color_history();
        history.retain(|h| h != &hex);
        history.insert(0, hex.clone());
        history.truncate(12);
        storage::save_json_file("colors.json", &json!(history))?;
        hide_overlay_cleanly(&app_work);
        capture::clear_frame();
        if let Some(main) = app_work.get_window("main") {
            let _ = main.show();
        }
        let _ = app_work.emit(
            "capture:done",
            json!({"kind": "color", "hex": hex, "rgb": [p[0], p[1], p[2]], "history": history}),
        );
        Ok(hex)
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub async fn color_patch(x: Option<f64>, y: Option<f64>, radius: Option<f64>) -> Result<Vec<u32>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let rect = capture::region(x.unwrap_or(0.), y.unwrap_or(0.), 0.00001, 0.00001)?;
        let r = radius.unwrap_or(5.).round().clamp(1., 16.) as i32;
        let bounds = capture::screen_rect();
        let side = (r * 2 + 1) as usize;
        let left = (rect.left - r).max(bounds.left);
        let top = (rect.top - r).max(bounds.top);
        let right = (rect.left + r + 1).min(bounds.right);
        let bottom = (rect.top + r + 1).min(bounds.bottom);
        let image = capture::selected_image(windows::Win32::Foundation::RECT {
            left,
            top,
            right,
            bottom,
        })
        .map_err(|e| capture::friendly_error(&e))?;
        let mut pixels = vec![0u32; side * side];
        for dy in -r..=r {
            for dx in -r..=r {
                let sx = rect.left + dx;
                let sy = rect.top + dy;
                if sx >= left && sx < right && sy >= top && sy < bottom {
                    let ix = (sx - left) as u32;
                    let iy = (sy - top) as u32;
                    if ix < image.width() && iy < image.height() {
                        let p = image.get_pixel(ix, iy).0;
                        let out_idx = ((dy + r) as usize) * side + ((dx + r) as usize);
                        pixels[out_idx] = (u32::from(p[0]) << 16) | (u32::from(p[1]) << 8) | u32::from(p[2]);
                    }
                }
            }
        }
        Ok(pixels)
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub fn picker_size() -> Value {
    let rect = capture::screen_rect();
    json!([rect.right - rect.left, rect.bottom - rect.top])
}

#[tauri::command]
pub async fn pick_sound() -> Result<Option<String>, String> {
    let (tx, rx) = std::sync::mpsc::sync_channel(1);
    std::thread::Builder::new()
        .name("woods-sound-dialog".into())
        .spawn(move || {
            let _ = tx.send(system::pick_files().map(|files| files.first().cloned()));
        })
        .map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        rx.recv().map_err(|_| "File dialog thread closed".to_owned())?
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub fn chime(sound: Option<String>, state: tauri::State<'_, Arc<AppState>>) -> bool {
    let sound = sound.or_else(|| {
        state.settings.lock().unwrap()["alertSound"]
            .as_str()
            .map(str::to_owned)
    });
    play_chime(sound.as_deref())
}

#[tauri::command]
pub fn chime_try(sound: Option<String>) -> bool {
    play_chime(sound.as_deref())
}

#[tauri::command]
pub fn overlay_pending() -> Option<Value> {
    OVERLAY_PENDING
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .take()
}

pub(crate) async fn start_capture_flow(
    mode: Option<String>,
    app: AppHandle,
    state: Arc<AppState>,
) -> Result<bool, String> {
    let _activity = crate::watchdog::protect_activity()?;
    let mode = mode.unwrap_or_else(|| "area".into());
    let app_for_work = app.clone();
    let (overlay, existed, rect, payload) = tauri::async_runtime::spawn_blocking(move || {
        let rect = capture::screen_rect();
        let mut visibility = capture::hide_main(&app_for_work);
        std::thread::sleep(std::time::Duration::from_millis(70));
        let image = capture::screenshot(rect)?;
        let shared = capture::set_frame(image);
        if mode == "screen" {
            let settings = state.settings.lock().unwrap().clone();
            let result = capture::save(shared.as_ref(), &settings)?;
            let encoded = capture::data_url(shared.as_ref())?;
            capture::clear_frame();
            let _ = clipboard::set_png(&encoded);
            let _ = app_for_work.emit("capture:done", result);
            if let Some(main) = app_for_work.get_window("main") {
                let _ = main.show();
            }
            return Ok::<_, String>((None, false, rect, Value::Null));
        }
        let frame = capture::data_url(shared.as_ref())?;
        let payload = json!({"mode": mode, "frame": frame, "below": 0});
        let existed = app_for_work.get_webview_window("overlay").is_some();
        if !existed {
            *OVERLAY_PENDING.lock().unwrap_or_else(|e| e.into_inner()) = Some(payload.clone());
        }
        let overlay = match ensure_aux_window(&app_for_work, "overlay") {
            Ok(win) => win,
            Err(err) => {
                if !existed {
                    *OVERLAY_PENDING.lock().unwrap_or_else(|e| e.into_inner()) = None;
                }
                return Err(err);
            }
        };
        visibility.keep_hidden();
        Ok((Some(overlay), existed, rect, payload))
    })
    .await
    .map_err(|e| e.to_string())??;
    let Some(overlay) = overlay else {
        return Ok(true);
    };
    let pos = tauri::PhysicalPosition::new(rect.left, rect.top);
    let size = tauri::PhysicalSize::new(
        (rect.right - rect.left) as u32,
        (rect.bottom - rect.top) as u32,
    );
    // On mixed-DPI 4K multi-monitor layouts, moving across monitors triggers WM_DPICHANGED
    // which can rescale the window; applying position + size twice guarantees exact physical coverage.
    overlay.set_position(pos).map_err(|e| e.to_string())?;
    overlay.set_size(size).map_err(|e| e.to_string())?;
    let _ = overlay.set_position(pos);
    let _ = overlay.set_size(size);
    if existed {
        crate::resume_webview(&app, "overlay");
        *OVERLAY_PENDING.lock().unwrap_or_else(|e| e.into_inner()) = Some(payload.clone());
    }
    overlay.show().map_err(|e| e.to_string())?;
    if existed {
        let _ = app.emit_to("overlay", "overlay:start", payload);
    }
    if !win::WindowManager::passive_qa() {
        let on_overlay_thread = overlay
            .hwnd()
            .ok()
            .map(|hwnd| unsafe {
                let owner_tid = windows::Win32::UI::WindowsAndMessaging::GetWindowThreadProcessId(
                    HWND(hwnd.0 as _),
                    None,
                );
                owner_tid != 0
                    && owner_tid == windows::Win32::System::Threading::GetCurrentThreadId()
            })
            .unwrap_or(false);
        if on_overlay_thread {
            focus_overlay_now(&app);
        } else {
            let (tx, rx) = std::sync::mpsc::sync_channel::<()>(1);
            let app_clone = app.clone();
            if app
                .run_on_main_thread(move || {
                    focus_overlay_now(&app_clone);
                    let _ = tx.send(());
                })
                .is_ok()
            {
                let _ = rx.recv_timeout(std::time::Duration::from_millis(250));
            }
        }
    }
    Ok(true)
}

#[tauri::command]
pub async fn capture_start(
    mode: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    start_capture_flow(mode, app, state.inner().clone()).await
}

pub(crate) fn hide_overlay_cleanly(app: &AppHandle) {
    *OVERLAY_PENDING.lock().unwrap_or_else(|e| e.into_inner()) = None;
    let Some(overlay) = app.get_webview_window("overlay") else {
        return;
    };
    if overlay.is_visible().unwrap_or(false) {
        let token = OVERLAY_TOKEN.fetch_add(1, Ordering::SeqCst);
        let (tx, rx) = std::sync::mpsc::channel();
        *OVERLAY_LEAVE.lock().unwrap() = Some((token, tx));
        let _ = app.emit_to("overlay", "overlay:leave", token);
        let _ = rx.recv_timeout(std::time::Duration::from_millis(140));
        let mut guard = OVERLAY_LEAVE.lock().unwrap();
        if guard.as_ref().is_some_and(|(id, _)| *id == token) {
            *guard = None;
        }
    }
    let _ = overlay.hide();
    if !win::WindowManager::passive_qa() {
        let _ = overlay.set_focusable(false);
    }
    suspend_hidden_webview(app, "overlay");
}

#[tauri::command]
pub async fn overlay_left(token: u64) -> bool {
    let sender = {
        let mut guard = OVERLAY_LEAVE.lock().unwrap();
        if guard.as_ref().is_some_and(|(id, _)| *id == token) {
            guard.take().map(|(_, tx)| tx)
        } else {
            None
        }
    };
    if let Some(tx) = sender {
        let _ = tx.send(());
        true
    } else {
        false
    }
}

#[tauri::command]
pub fn capture_cancel(app: AppHandle) -> bool {
    capture::clear_frame();
    hide_overlay_cleanly(&app);
    if let Some(w) = app.get_window("main") {
        let _ = w.show();
    }
    true
}

#[tauri::command]
pub async fn capture_region(
    x: Option<f64>,
    y: Option<f64>,
    w: Option<f64>,
    h: Option<f64>,
    mode: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let _activity = crate::watchdog::protect_activity()?;
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let rect = capture::region(
            x.unwrap_or(0.),
            y.unwrap_or(0.),
            w.unwrap_or(1.),
            h.unwrap_or(1.),
        )?;
        hide_overlay_cleanly(&app);
        std::thread::sleep(std::time::Duration::from_millis(40));
        let result: Result<Value, String> = (|| {
            let image = capture::selected_image(rect)?;
            let settings = state.settings.lock().unwrap_or_else(|e| e.into_inner()).clone();
            match mode.as_deref().unwrap_or("area") {
                "ocr" => {
                    let preferred = settings["ocrLanguage"].as_str();
                    let text = capture::ocr_image(&image, preferred)?;
                    let _ = clipboard::set_text(&text);
                    Ok(json!({"kind": "ocr", "text": text}))
                }
                "qr" => {
                    let text = capture::qr(&image)?;
                    let _ = clipboard::set_text(&text);
                    let url = reqwest::Url::parse(&text)
                        .ok()
                        .filter(|u| ["http", "https"].contains(&u.scheme()))
                        .map(|u| u.to_string());
                    let wifi = capture::parse_wifi_qr(&text);
                    Ok(json!({"kind": "qr", "text": text, "url": url, "wifi": wifi}))
                }
                _ => {
                    let saved = capture::save(&image, &settings)?;
                    clipboard::set_png(&capture::data_url(&image)?)?;
                    Ok(saved)
                }
            }
        })();
        capture::clear_frame();
        if let Some(main) = app.get_window("main") {
            let _ = main.show();
        }
        match result {
            Ok(payload) => {
                let _ = app.emit("capture:done", payload);
                Ok(true)
            }
            Err(error) => {
                let friendly = capture::friendly_error(&error);
                let _ = app.emit("capture:error", &friendly);
                Err(friendly)
            }
        }
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub async fn capture_region_drawn(
    x: Option<f64>,
    y: Option<f64>,
    w: Option<f64>,
    h: Option<f64>,
    drawing: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let Some(drawing) = drawing else {
        return capture_region(x, y, w, h, Some("area".into()), app, state).await;
    };
    let _activity = crate::watchdog::protect_activity()?;
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        use base64::Engine;
        let encoded = drawing.split_once(',').ok_or("Invalid annotation image")?.1;
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(encoded)
            .map_err(|e| e.to_string())?;
        let annotated = image::load_from_memory(&bytes)
            .map_err(|e| e.to_string())?
            .into_rgba8();
        let rect = capture::region(
            x.unwrap_or(0.),
            y.unwrap_or(0.),
            w.unwrap_or(1.),
            h.unwrap_or(1.),
        )?;
        hide_overlay_cleanly(&app);
        std::thread::sleep(std::time::Duration::from_millis(40));
        let mut image = capture::selected_image(rect)?;
        capture::clear_frame();
        let drawing = image::imageops::resize(
            &annotated,
            image.width(),
            image.height(),
            image::imageops::FilterType::Lanczos3,
        );
        image::imageops::overlay(&mut image, &drawing, 0, 0);
        let settings = state.settings.lock().unwrap_or_else(|e| e.into_inner()).clone();
        let result = capture::save(&image, &settings)?;
        clipboard::set_png(&capture::data_url(&image)?)?;
        let _ = app.emit("capture:done", result);
        if let Some(main) = app.get_window("main") {
            let _ = main.show();
        }
        Ok(true)
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub fn prtsc_taken() -> bool {
    use windows::Win32::System::Registry::*;
    let mut enabled = 0u32;
    let mut size = 4u32;
    unsafe {
        let status = RegGetValueW(
            HKEY_CURRENT_USER,
            windows::core::w!("Control Panel\\Keyboard"),
            windows::core::w!("PrintScreenKeyForSnippingEnabled"),
            RRF_RT_REG_DWORD,
            None,
            Some((&mut enabled as *mut u32).cast()),
            Some(&mut size),
        );
        status.is_ok() && enabled != 0
    }
}

#[tauri::command]
pub async fn record_start(
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    start_capture_flow(Some("record".into()), app, state.inner().clone()).await
}

#[tauri::command]
pub async fn record_begin(
    x: Option<f64>,
    y: Option<f64>,
    w: Option<f64>,
    h: Option<f64>,
    format: Option<String>,
    app: AppHandle,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let state = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        capture_cancel(app.clone());
        let rect = capture::region(
            x.unwrap_or(0.),
            y.unwrap_or(0.),
            w.unwrap_or(1.),
            h.unwrap_or(1.),
        )?;
        let settings = state.settings.lock().unwrap_or_else(|e| e.into_inner()).clone();
        let result = recorder::begin(rect, &format.unwrap_or_else(|| "mp4".into()), &settings);
        match result {
            Ok(payload) => {
                let _ = app.emit("record:started", payload);
                Ok(true)
            }
            Err(error) => {
                let friendly = capture::friendly_error(&error);
                let _ = app.emit("capture:error", &friendly);
                Err(friendly)
            }
        }
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub async fn record_stop(app: AppHandle) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || {
        match recorder::stop() {
            Ok(payload) => {
                if let Some(path) = payload["path"].as_str() {
                    if let Err(error) = clipboard::set_files(&[path.to_owned()]) {
                        let _ = app.emit("island:warn", error);
                    }
                }
                let _ = app.emit("record:done", payload);
                Ok(true)
            }
            Err(error) => {
                let friendly = capture::friendly_error(&error);
                let _ = app.emit("record:done", Value::Null);
                let _ = app.emit("capture:error", &friendly);
                Err(friendly)
            }
        }
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub async fn ocr_languages() -> Result<Vec<Value>, String> {
    tauri::async_runtime::spawn_blocking(capture::ocr_available_languages)
        .await
        .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub async fn ocr_file(path: Option<String>, state: tauri::State<'_, Arc<AppState>>) -> Result<String, String> {
    let preferred = state.settings.lock().unwrap_or_else(|e| e.into_inner())["ocrLanguage"]
        .as_str()
        .map(str::to_owned);
    tauri::async_runtime::spawn_blocking(move || {
        capture::ocr_with_lang(
            std::path::Path::new(&path.ok_or("Image path is required")?),
            preferred.as_deref(),
        )
        .map_err(|e| capture::friendly_error(&e))
    })
    .await
    .map_err(|e| capture::friendly_error(&e.to_string()))?
}

#[tauri::command]
pub async fn upload_image(
    path: Option<String>,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let path = path.ok_or("Image path is required")?;
    let settings = state.settings.lock().unwrap().clone();
    let service = settings["uploadService"].as_str().unwrap_or_default();
    let key = storage::load_secret("upload")
        .filter(|s| !s.is_empty())
        .ok_or("Set your image-upload API key in settings")?;
    let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
    if bytes.len() > 20 * 1024 * 1024 {
        return Err("Image exceeds 20 MB".into());
    }
    image::load_from_memory(&bytes).map_err(|e| e.to_string())?;
    let name = std::path::Path::new(&path)
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(45))
        .build()
        .map_err(|e| e.to_string())?;
    let request = match service {
        "imgur" => {
            let form = reqwest::multipart::Form::new()
                .part("image", reqwest::multipart::Part::bytes(bytes).file_name(name));
            client
                .post("https://api.imgur.com/3/image")
                .header("Authorization", format!("Client-ID {key}"))
                .multipart(form)
        }
        "imgbb" => {
            let form = reqwest::multipart::Form::new()
                .text("key", key.to_owned())
                .part("image", reqwest::multipart::Part::bytes(bytes).file_name(name));
            client.post("https://api.imgbb.com/1/upload").multipart(form)
        }
        _ => return Err("Choose a supported image-upload service in settings".into()),
    };
    let response = request
        .send()
        .await
        .map_err(|_| "Image-upload connection failed")?;
    if !response.status().is_success() {
        return Err(format!(
            "Image-upload service returned HTTP {}",
            response.status()
        ));
    }
    let data: Value = response
        .json()
        .await
        .map_err(|_| "Invalid image-upload response")?;
    let url = if service == "imgur" {
        data["data"]["link"].as_str()
    } else {
        data["data"]["url"].as_str()
    }
    .ok_or("Image-upload service returned no image URL")?
    .to_owned();
    clipboard::set_text(&url)?;
    Ok(url)
}

#[tauri::command]
pub async fn editor_open(path: Option<String>, app: AppHandle) -> Result<bool, String> {
    let path = path.ok_or("Image path is required")?;
    let window_app = app.clone();
    let window = tauri::async_runtime::spawn_blocking(move || {
        capture::editor_open(std::path::Path::new(&path))?;
        let existed = window_app.get_webview_window("editor").is_some();
        let window = ensure_aux_window(&window_app, "editor")?;
        if existed {
            window.eval("location.reload()").map_err(|e| e.to_string())?;
        }
        Ok::<_, String>(window)
    })
    .await
    .map_err(|e| e.to_string())??;
    window.show().map_err(|e| e.to_string())?;
    if !win::WindowManager::passive_qa() {
        window.set_focus().map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
pub fn editor_save(data_url: Option<String>, copy: Option<bool>) -> Result<bool, String> {
    capture::editor_save(
        &data_url.ok_or("Image is required")?,
        copy.unwrap_or(false),
    )
    .map(|_| true)
}

#[tauri::command]
pub fn editor_image() -> Result<Value, String> {
    capture::editor_image().map(|url| json!({"dataUrl": url}))
}

#[tauri::command]
pub async fn recent_captures(
    limit: Option<u32>,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<Vec<Value>, String> {
    let settings = state.settings.lock().unwrap().clone();
    let lim = limit.unwrap_or(8) as usize;
    tauri::async_runtime::spawn_blocking(move || capture::recent(&settings, lim))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn capture_copy(
    path: String,
    state: tauri::State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let settings = state.settings.lock().unwrap().clone();
    tauri::async_runtime::spawn_blocking(move || {
        capture::copy_recent(&settings, std::path::Path::new(&path))
    })
    .await
    .map_err(|error| error.to_string())?
}
