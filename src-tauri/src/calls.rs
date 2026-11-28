//! Active voice/video call detector for Discord, Zoom, Telegram/AyuGram and Teams.
use serde_json::{json, Value};
use std::{
    sync::{Arc, Mutex},
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter};

const CALL_APPS: &[(&str, &str)] = &[
    ("Discord", "Discord.exe"),
    ("Zoom", "Zoom.exe"),
    ("Telegram", "Telegram.exe"),
    ("AyuGram", "AyuGram.exe"),
    ("Teams", "ms-teams.exe"),
];

static ACTIVE_CALL: std::sync::LazyLock<Mutex<Option<CallSession>>> =
    std::sync::LazyLock::new(|| Mutex::new(None));

#[derive(Clone, Debug, PartialEq)]
struct CallSession {
    app: String,
    executable: String,
    started_at: u64,
    mic_active: bool,
    cam_active: bool,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn detect_call(privacy: &Value) -> Option<(String, String, bool, bool)> {
    let mic: Vec<&str> = privacy["mic"]
        .as_array()
        .map(|a| a.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    let cam: Vec<&str> = privacy["cam"]
        .as_array()
        .map(|a| a.iter().filter_map(Value::as_str).collect())
        .unwrap_or_default();
    for (label, exe) in CALL_APPS {
        let has_mic = mic.iter().any(|m| m.eq_ignore_ascii_case(label));
        let has_cam = cam.iter().any(|c| c.eq_ignore_ascii_case(label));
        if has_mic || has_cam {
            return Some(((*label).into(), (*exe).into(), has_mic, has_cam));
        }
    }
    None
}

pub fn snapshot() -> Value {
    let guard = ACTIVE_CALL.lock().unwrap_or_else(|e| e.into_inner());
    match guard.as_ref() {
        Some(c) => json!({
            "active": true,
            "app": c.app,
            "executable": c.executable,
            "startedAt": c.started_at,
            "mic": c.mic_active,
            "cam": c.cam_active,
        }),
        None => Value::Null,
    }
}

pub fn focus_call_window() -> bool {
    let exe = ACTIVE_CALL
        .lock()
        .ok()
        .and_then(|g| g.as_ref().map(|c| c.executable.clone()));
    let Some(exe) = exe else { return false; };
    use windows::Win32::{
        Foundation::{BOOL, HWND, LPARAM},
        UI::WindowsAndMessaging::{
            EnumWindows, GetWindowThreadProcessId, IsWindowVisible, SetForegroundWindow,
            ShowWindow, SW_RESTORE,
        },
    };
    struct Target {
        exe: String,
        found: Option<HWND>,
    }
    unsafe extern "system" fn find_proc(hwnd: HWND, param: LPARAM) -> BOOL {
        let target = &mut *(param.0 as *mut Target);
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if crate::system::process_name(pid)
            .is_some_and(|n| n.eq_ignore_ascii_case(&target.exe))
        {
            target.found = Some(hwnd);
            return BOOL(0);
        }
        BOOL(1)
    }
    let mut state = Target { exe, found: None };
    unsafe {
        let _ = EnumWindows(Some(find_proc), LPARAM((&mut state as *mut Target) as isize));
        if let Some(hwnd) = state.found {
            let _ = ShowWindow(hwnd, SW_RESTORE);
            let _ = SetForegroundWindow(hwnd);
            return true;
        }
    }
    false
}

pub fn start(app: AppHandle, state: Arc<crate::AppState>) {
    let _ = std::thread::Builder::new()
        .name("woods-calls".into())
        .spawn(move || {
            let mut last_payload = Value::Null;
            loop {
                let (enabled, show_privacy) = state
                    .settings
                    .lock()
                    .map(|s| {
                        (
                            s["showCallStatus"].as_bool().unwrap_or(true),
                            s["showPrivacy"].as_bool().unwrap_or(true),
                        )
                    })
                    .unwrap_or((true, true));
                let next = if enabled {
                    let privacy = if show_privacy {
                        crate::telemetry::cached_privacy()
                            .unwrap_or_else(crate::telemetry::privacy)
                    } else {
                        crate::telemetry::privacy()
                    };
                    detect_call(&privacy)
                } else {
                    None
                };
                {
                    let mut guard = ACTIVE_CALL.lock().unwrap_or_else(|e| e.into_inner());
                    match next {
                        Some((app_name, exe, mic, cam)) => {
                            let started_at = guard
                                .as_ref()
                                .filter(|c| c.app == app_name)
                                .map(|c| c.started_at)
                                .unwrap_or_else(now_ms);
                            *guard = Some(CallSession {
                                app: app_name,
                                executable: exe,
                                started_at,
                                mic_active: mic,
                                cam_active: cam,
                            });
                        }
                        None => *guard = None,
                    }
                }
                let payload = snapshot();
                if payload != last_payload {
                    let _ = app.emit("call:update", &payload);
                    last_payload = payload;
                }
                let sleep_ms = if crate::is_low_power() { 5000 } else { 2000 };
                std::thread::sleep(Duration::from_millis(sleep_ms));
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_discord_and_zoom_calls_from_privacy_state() {
        let p = json!({"mic": ["Discord"], "cam": []});
        let found = detect_call(&p).unwrap();
        assert_eq!(found.0, "Discord");
        assert!(found.2 && !found.3);
        let empty = json!({"mic": ["OBS Studio"], "cam": []});
        assert!(detect_call(&empty).is_none());
    }
}
