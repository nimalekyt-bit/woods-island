//! Island geometry, DPI/TextScale zoom calculation, and native mirror/dock synchronization.

use crate::{dock, mirror, visibility, win, AppState, ISLAND_FULLSCREEN};
use serde_json::Value;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager};
use windows::Win32::Foundation::HWND;

pub(crate) fn windows_text_scale_factor() -> f64 {
    use windows::{
        core::w,
        Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD},
    };
    let mut percent = 100u32;
    let mut size = 4u32;
    let status = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            w!("Software\\Microsoft\\Accessibility"),
            w!("TextScaleFactor"),
            RRF_RT_REG_DWORD,
            None,
            Some((&mut percent as *mut u32).cast()),
            Some(&mut size),
        )
    };
    if status.is_ok() && (100..=225).contains(&percent) {
        percent as f64 / 100.0
    } else {
        1.0
    }
}

pub(crate) fn island_zoom(settings: &Value) -> f64 {
    let user_scale = settings["scale"].as_f64().unwrap_or(100.0) / 100.0;
    let text_scale = windows_text_scale_factor();
    (user_scale * text_scale).clamp(0.8, 2.0)
}

pub(crate) fn apply_island_geometry(app: &AppHandle, state: &AppState) -> Result<(), String> {
    let window = app.get_window("main").ok_or("Main window unavailable")?;
    let settings = state.settings.lock().unwrap().clone();
    let text_scale = windows_text_scale_factor();
    let zoom = island_zoom(&settings);
    let main_view = app.get_webview("main").ok_or("Main view unavailable")?;
    main_view.set_zoom(zoom).map_err(|e| e.to_string())?;
    if text_scale > 1.001 {
        let base_px = (16.0 / text_scale).clamp(6.0, 16.0);
        let _ = main_view.eval(&format!("document.documentElement.style.fontSize='{base_px:.3}px';"));
    } else {
        let _ = main_view.eval("document.documentElement.style.fontSize='';");
    }
    win::WindowManager::set_zoom(zoom);
    let monitors = app.available_monitors().map_err(|e| e.to_string())?;
    let primary = app.primary_monitor().map_err(|e| e.to_string())?;
    let active_override = state.active_monitor.lock().unwrap().clone();
    let preferred = settings["monitor"].as_str().unwrap_or("");
    let monitor = active_override
        .as_deref()
        .and_then(|ov| monitors.iter().find(|m| m.name().map(|n| n == ov).unwrap_or(false)))
        .or_else(|| {
            (!preferred.is_empty())
                .then(|| monitors.iter().find(|m| m.name().map(|n| n == preferred).unwrap_or(false)))
                .flatten()
        })
        .or(primary.as_ref())
        .or(monitors.first())
        .ok_or("Monitor unavailable")?;
    let hwnd = HWND(window.hwnd().map_err(|e| e.to_string())?.0 as _);
    let previous_anchor = win::WindowManager::resolved_anchor();
    let previous_height = win::WindowManager::layout_viewport_height(hwnd);
    let pos_mode = settings["positionMode"].as_str().unwrap_or("top");
    let resolved = win::WindowManager::position_on_monitor_anchored(
        hwnd,
        monitor.position().x,
        monitor.position().y,
        monitor.size().width as i32,
        monitor.size().height as i32,
        monitor.scale_factor(),
        zoom,
        settings["offsetX"].as_i64().unwrap_or(0).clamp(-10000, 10000) as i32,
        settings["underTaskbar"].as_bool().unwrap_or(true),
        state.is_tall.load(Ordering::Relaxed),
        pos_mode,
    );
    let _ = app.emit("island:anchor", resolved);
    let rect = *state.island_rect.lock().unwrap();
    let at_bottom = |anchor| matches!(anchor, "bottom" | "taskbar");
    let valid_rect = if state.is_tucked.load(Ordering::Relaxed) {
        None
    } else if rect.w > 20 && rect.h > 10 {
        let height = win::WindowManager::layout_viewport_height(hwnd).unwrap_or(480.).round() as i32;
        let y = if at_bottom(resolved) {
            let inset = if at_bottom(previous_anchor) {
                (previous_height.unwrap_or(height as f64).round() as i32 - rect.y - rect.h).clamp(0, 30)
            } else {
                18
            };
            (height - rect.h - inset).max(0)
        } else if at_bottom(previous_anchor) {
            8
        } else {
            rect.y.max(0)
        };
        Some((rect.x.max(0), y, rect.x + rect.w, y + rect.h))
    } else {
        Some((240, 0, 520, 48))
    };
    win::WindowManager::update_island_region(hwnd, valid_rect);
    sync_multi_monitor_mirrors(
        app,
        state,
        monitor.name().map(String::as_str).unwrap_or(""),
        monitor.scale_factor(),
        None,
    );
    sync_side_dock(
        app,
        state,
        monitor.position().x,
        monitor.position().y,
        monitor.size().width as i32,
        monitor.size().height as i32,
        monitor.scale_factor(),
    );
    Ok(())
}

pub(crate) fn sync_side_dock(
    _app: &AppHandle,
    state: &AppState,
    mon_left: i32,
    mon_top: i32,
    mon_width: i32,
    mon_height: i32,
    scale: f64,
) {
    let settings = state.settings.lock().unwrap().clone();
    let enabled = settings["launcherDock"].as_bool().unwrap_or(false);
    if !enabled {
        dock::sync(dock::DockConfig::default());
        return;
    }
    let side = dock::DockSide::parse(settings["launcherDockSide"].as_str().unwrap_or("right"));
    let hide_fs = settings["hideInFullscreen"].as_bool().unwrap_or(true);
    let fullscreen_hidden = hide_fs && ISLAND_FULLSCREEN.load(Ordering::Relaxed);
    let items = {
        let raw = state.launcher_items.lock().unwrap();
        dock::items_from_launcher(&raw)
    };
    let empty_label = if settings["language"].as_str() == Some("en") {
        "Launcher".into()
    } else {
        "Лаунчер".into()
    };
    dock::sync(dock::DockConfig {
        enabled: true,
        side,
        mon_left,
        mon_top,
        mon_width,
        mon_height,
        scale,
        capture_visible: settings["captureVisible"].as_bool().unwrap_or(false),
        fullscreen_hidden,
        empty_label,
        items,
    });
}

pub(crate) fn sync_multi_monitor_mirrors(
    app: &AppHandle,
    state: &AppState,
    active_monitor_name: &str,
    active_scale: f64,
    fullscreen_monitor: Option<visibility::Bounds>,
) {
    let settings = state.settings.lock().unwrap().clone();
    let enabled = settings["allMonitors"].as_bool().unwrap_or(false);
    if !enabled {
        mirror::sync(mirror::MirrorState::default());
        return;
    }
    let monitors = app.available_monitors().unwrap_or_default();
    if monitors.len() <= 1 {
        mirror::sync(mirror::MirrorState::default());
        return;
    }
    let hide_fs = settings["hideInFullscreen"].as_bool().unwrap_or(true);
    let secondary: Vec<mirror::MirrorMonitor> = monitors
        .iter()
        .filter(|m| m.name().map(String::as_str).unwrap_or("") != active_monitor_name)
        .map(|m| {
            let b = visibility::Bounds {
                left: m.position().x,
                top: m.position().y,
                right: m.position().x + m.size().width as i32,
                bottom: m.position().y + m.size().height as i32,
            };
            mirror::MirrorMonitor {
                name: m.name().cloned().unwrap_or_default(),
                left: b.left,
                top: b.top,
                width: m.size().width as i32,
                height: m.size().height as i32,
                scale: m.scale_factor(),
                hidden_by_fullscreen: hide_fs && fullscreen_monitor == Some(b),
            }
        })
        .collect();
    let hwnd_val = state.main_hwnd.lock().unwrap().unwrap_or(0);
    let expanded = state.is_expanded.load(Ordering::Relaxed);
    let tucked = state.is_tucked.load(Ordering::Relaxed);
    let hidden = state.is_hidden.load(Ordering::Relaxed);
    mirror::sync(mirror::MirrorState {
        enabled: true,
        source_hwnd: hwnd_val,
        source_scale: active_scale,
        source_visual: win::WindowManager::visual_bounds_snapshot(),
        source_height: win::WindowManager::hit_height(),
        source_layout_height: win::WindowManager::base_canvas_height(),
        anchor: win::WindowManager::resolved_anchor().to_string(),
        offset_x: settings["offsetX"].as_i64().unwrap_or(0).clamp(-10000, 10000) as i32,
        under_taskbar: settings["underTaskbar"].as_bool().unwrap_or(true),
        capture_visible: settings["captureVisible"].as_bool().unwrap_or(false),
        active_visible: !tucked && !hidden,
        expanded,
        resume_after: None,
        zoom: settings["scale"].as_f64().unwrap_or(100.).clamp(80., 200.) / 100.,
        monitors: secondary,
    });
}
