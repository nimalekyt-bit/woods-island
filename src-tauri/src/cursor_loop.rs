//! Background cursor, hover passthrough, monitor follow, and fullscreen visibility loop.

use crate::{
    app_log, capture, commands::capture::capture_cancel, geometry, media, placement, register_hotkeys,
    settings_is_foreground, update_low_power, visibility, win, AppState, FULLSCREEN_SHORTCUTS,
    HOTKEY_RECORDING_UNTIL, ISLAND_FULLSCREEN, SETTINGS_VERSION,
};
use serde_json::{json, Value};
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use windows::Win32::Foundation::HWND;

const MONITOR_LEAVE_TIME: Duration = Duration::from_millis(145);

struct MonitorMove {
    target: String,
    direction: &'static str,
    deadline: Instant,
    cursor_screen: Option<visibility::Bounds>,
}

impl MonitorMove {
    fn cursor_still_on_target(&self, (x, y): (i32, i32)) -> bool {
        self.cursor_screen.is_none_or(|bounds| {
            (bounds.left..bounds.right).contains(&x) && (bounds.top..bounds.bottom).contains(&y)
        })
    }
}

fn emit_monitor_move(app: &AppHandle, phase: &str, direction: &str) {
    let _ = app.emit_to("main", "island:monitor-move", json!({ "phase": phase, "direction": direction }));
}

fn cancel_monitor_move(app: &AppHandle, pending: &mut Option<MonitorMove>) {
    if let Some(handoff) = pending.take() {
        emit_monitor_move(app, "cancel", handoff.direction);
    }
}

pub(crate) fn start(app: AppHandle, state: Arc<AppState>) {
    // The acceptance runner supplies its own hover/click events. Real desktop
    // clicks and fullscreen changes must not collapse its cards mid-assertion.
    if win::WindowManager::passive_qa() {
        return;
    }
    let _ = std::thread::Builder::new().name("woods-cursor-loop".into()).spawn(move || {
        let mut is_hovered = false;
        let mut is_edge = false;
        let mut mouse_down = false;
        let mut esc_was_down = false;
        let mut last_near: Option<(i32, i32)> = None;
        let mut unfolded_anchor: Option<visibility::Bounds> = None;
        let mut last_context = Value::Null;
        let mut last_check: Option<std::time::Instant> = None;
        let mut last_monitor_check: Option<std::time::Instant> = None;
        let mut cached_settings = state.settings.lock().unwrap().clone();
        let mut cached_settings_ver = SETTINGS_VERSION.load(Ordering::Relaxed);
        let mut geometry_key = String::new();
        let mut last_scale_factor: f64 = 0.0;
        let mut last_monitor_name: Option<String> = None;
        let mut last_monitor_x: i32 = 0;
        let mut pending_cursor_monitor: Option<String> = None;
        let mut monitor_move: Option<MonitorMove> = None;
        let mut allow_edge = false;
        let mut last_cursor_xy: (i32, i32) = (i32::MIN, i32::MIN);
        let mut cursor_still_since = std::time::Instant::now();
        let mut island_drag = placement::DragRuntime::new();
        let mut taskbar_refresh = std::time::Instant::now();

        loop {
            let tucked = state.is_tucked.load(Ordering::Relaxed);
            let hidden = state.is_hidden.load(Ordering::Relaxed);
            let expanded_now = state.is_expanded.load(Ordering::Relaxed);
            let cursor_idle = !expanded_now
                && !is_hovered
                && cursor_still_since.elapsed() >= std::time::Duration::from_millis(1500);
            let near_canvas = last_near.is_some();
            let sleep_ms = if (tucked || hidden) && !allow_edge {
                100
            } else if cursor_idle {
                50
            } else if near_canvas || is_hovered {
                15
            } else {
                25
            };
            let sleep_ms = monitor_move.as_ref().map_or(sleep_ms, |handoff| {
                let remaining = handoff.deadline.saturating_duration_since(Instant::now());
                sleep_ms.min(remaining.as_millis().max(1) as u64)
            });
            island_drag.wait(sleep_ms);

            let hwnd_val = *state.main_hwnd.lock().unwrap();
            let hwnd = match hwnd_val {
                Some(h) if h != 0 => HWND(h as _),
                _ => {
                    cancel_monitor_move(&app, &mut monitor_move);
                    continue;
                }
            };

            let rect = *state.island_rect.lock().unwrap();

            let (cursor_x, cursor_y) = match win::WindowManager::get_cursor_pos() {
                Some(pos) => pos,
                None => {
                    cancel_monitor_move(&app, &mut monitor_move);
                    continue;
                }
            };
            let dragging = island_drag.poll(&app, &state, hwnd, (cursor_x, cursor_y));
            let tucked = state.is_tucked.load(Ordering::Relaxed);
            let hidden = state.is_hidden.load(Ordering::Relaxed);
            if monitor_move.as_ref().is_some_and(|handoff| {
                dragging || tucked || hidden || state.is_expanded.load(Ordering::Relaxed)
                    || !handoff.cursor_still_on_target((cursor_x, cursor_y))
            }) {
                cancel_monitor_move(&app, &mut monitor_move);
                pending_cursor_monitor = None;
                last_check = None;
            }
            if dragging {
                continue;
            }
            if (cached_settings["positionFlush"] == true ||
                win::WindowManager::placed_canvas().is_some_and(|canvas| canvas.flush && canvas.clearance > 0.0)) &&
                taskbar_refresh.elapsed().as_secs() >= 2
            {
                taskbar_refresh = std::time::Instant::now();
                crate::taskbar_placement::request(&app);
            }
            if (cursor_x, cursor_y) != last_cursor_xy {
                last_cursor_xy = (cursor_x, cursor_y);
                cursor_still_since = std::time::Instant::now();
            }

            let win_rect = match win::WindowManager::get_window_rect(hwnd) {
                Some(r) => r,
                None => {
                    cancel_monitor_move(&app, &mut monitor_move);
                    continue;
                }
            };

            let scale = win::WindowManager::effective_scale(hwnd);
            let rel_x = ((cursor_x - win_rect.left) as f64 / scale).round() as i32;
            let rel_y = ((cursor_y - win_rect.top) as f64 / scale).round() as i32;

            // Strict 1:1 match with the actual `[data-island]` DOM rect so clicks in the
            // snow/garland overscan or empty gap around the pill always pass through to apps behind it.
            let inside_pill =
                win::WindowManager::point_in_pill(rel_x, rel_y, rect.x, rect.y, rect.w, rect.h);

            // Cursor touching top 3 pixels near island activates edge unfold
            let canvas_css_w = (win_rect.right - win_rect.left) as f64 / scale;
            let canvas_css_h = (win_rect.bottom - win_rect.top) as f64 / scale;
            let anchor_mode = win::WindowManager::resolved_anchor();
            let near_x = (rect.x - 20..=rect.x + rect.w + 20).contains(&rel_x);
            let near_y = (rect.y - 20..=rect.y + rect.h + 20).contains(&rel_y);
            let at_edge = match anchor_mode {
                "left" => (-2..=3).contains(&rel_x) && near_y,
                "right" => (canvas_css_w - f64::from(rel_x)).abs() <= 3.0 && near_y,
                "bottom" | "taskbar" => (canvas_css_h - f64::from(rel_y)).abs() <= 3.0 && near_x,
                "floating" => near_x && near_y,
                _ => (-2..=3).contains(&rel_y) && near_x,
            };
            let cursor_radius = if win::WindowManager::placed_canvas().is_some() { 115 } else { 150 };
            if !tucked
                && !hidden
                && if win::WindowManager::placed_canvas().is_some() {
                    (rect.x - cursor_radius..=rect.x + rect.w + cursor_radius).contains(&rel_x)
                        && (rect.y - cursor_radius..=rect.y + rect.h + cursor_radius).contains(&rel_y)
                } else {
                    (rel_x as f64) > -150.0 && (rel_x as f64) < canvas_css_w + 150.0
                        && (rel_y as f64) > -100.0 && (rel_y as f64) < canvas_css_h + 100.0
                }
            {
                if last_near != Some((rel_x, rel_y)) {
                    last_near = Some((rel_x, rel_y));
                    let canvas_center = canvas_css_w / 2.0;
                    // Target only "main" so hidden overlay / settings never receive 40Hz ExecuteScript churn.
                    let _ = app.emit_to(
                        "main",
                        "cursor:near",
                        [rel_x as f64 - canvas_center, rel_y as f64],
                    );
                }
            } else if last_near.take().is_some() {
                let _ = app.emit_to("main", "cursor:near", Option::<[f64; 2]>::None);
            }
            let down = placement::primary_pressed();
            if rect.expanded && down && !mouse_down && !inside_pill && !win::WindowManager::qa_input_disabled() {
                let _ = app.emit_to("main", "outside-click", ());
            }
            mouse_down = down;
            let esc_down = unsafe {
                windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState(
                    windows::Win32::UI::Input::KeyboardAndMouse::VK_ESCAPE.0 as i32,
                ) < 0
            };
            if capture::is_capturing() {
                if let Some(overlay) = app.get_webview_window("overlay") {
                    let visible = overlay.is_visible().unwrap_or(false);
                    let focused = overlay.hwnd().ok().is_some_and(|oh| unsafe {
                        windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow().0
                            == oh.0 as _
                    });
                    if esc_down
                        && !esc_was_down
                        && visible
                        && !focused
                        && !win::WindowManager::qa_input_disabled()
                    {
                        capture_cancel(app.clone());
                    }
                }
            }
            esc_was_down = esc_down;

            let click_through = state.click_through.load(Ordering::Relaxed) && !rect.expanded;
            let effective_inside = inside_pill && !click_through && !tucked && !hidden;
            win::WindowManager::set_hover_passthrough(!effective_inside);
            if effective_inside != is_hovered {
                is_hovered = effective_inside;
                let _ = app.emit_to("main", "hover", is_hovered);
            }

            let at_edge = at_edge && allow_edge;
            if at_edge != is_edge {
                is_edge = at_edge;
                let _ = app.emit_to("main", "island:edge", is_edge);
            }
            let check_interval = if (tucked || hidden) && ISLAND_FULLSCREEN.load(Ordering::Relaxed)
            {
                std::time::Duration::from_millis(800)
            } else {
                std::time::Duration::from_millis(500)
            };
            let move_due = monitor_move.as_ref().is_some_and(|handoff| Instant::now() >= handoff.deadline);
            if move_due || last_check.is_none_or(|at| at.elapsed() >= check_interval) {
                last_check = Some(std::time::Instant::now());
                let current_ver = SETTINGS_VERSION.load(Ordering::Relaxed);
                let settings_changed = current_ver != cached_settings_ver;
                if settings_changed {
                    cached_settings = state.settings.lock().unwrap().clone();
                    cached_settings_ver = current_ver;
                }
                let settings = &cached_settings;
                if !win::WindowManager::passive_qa()
                    && !hidden
                    && !capture::is_capturing()
                    && !unsafe {
                        windows::Win32::UI::WindowsAndMessaging::IsWindowVisible(hwnd)
                    }
                    .as_bool()
                {
                    if let Some(window) = app.get_window("main") {
                        let _ = window.show();
                        let _ = geometry::apply_island_geometry(&app, &state);
                    }
                }
                let mut context = win::WindowManager::system_context(hwnd);
                let recording_until = HOTKEY_RECORDING_UNTIL.load(Ordering::Relaxed);
                if recording_until > 0
                    && (media::now_ms() >= recording_until || !settings_is_foreground(&app))
                {
                    HOTKEY_RECORDING_UNTIL.store(0, Ordering::Relaxed);
                    let errors = register_hotkeys(&app, settings);
                    *state.hotkey_errors.lock().unwrap() = errors;
                }
                let top = if anchor_mode != "top" || win::WindowManager::placed_canvas().is_some() {
                    rect.y
                } else if settings["style"] == "capsule" { 8 } else { 0 };
                let local = visibility::unfolded_bounds(
                    visibility::Bounds {
                        left: rect.x,
                        top,
                        right: rect.x + rect.w,
                        bottom: top + rect.h.max(1),
                    },
                    tucked,
                    &mut unfolded_anchor,
                );
                let anchor = visibility::Bounds {
                    left: win_rect.left + (local.left as f64 * scale).round() as i32,
                    top: win_rect.top + (local.top as f64 * scale).round() as i32,
                    right: win_rect.left + (local.right as f64 * scale).round() as i32,
                    bottom: win_rect.top + (local.bottom as f64 * scale).round() as i32,
                };
                context["under"] = json!(visibility::Bounds::from_json(&context["bounds"])
                    .is_some_and(|window| anchor.intersects(window)));
                let all_monitors = settings["allMonitors"].as_bool().unwrap_or(false);
                let follow_cursor = settings["monitorFollowCursor"].as_bool().unwrap_or(false);
                let fullscreen_move =
                    settings["fullscreenMoveToOtherMonitor"].as_bool().unwrap_or(false);
                let fs_monitor_bounds = visibility::Bounds::from_json(&context["fullscreenMonitor"]);
                let dpi_dirty = win::WindowManager::take_dpi_dirty();
                if move_due
                    || dpi_dirty
                    || settings_changed
                    || follow_cursor
                    || fullscreen_move
                    || all_monitors
                    || last_monitor_check
                        .is_none_or(|at| at.elapsed() >= std::time::Duration::from_secs(3))
                {
                    last_monitor_check = Some(std::time::Instant::now());
                    let monitors = app.available_monitors().unwrap_or_default();
                    let primary = app.primary_monitor().ok().flatten();
                    let descs: Vec<visibility::MonitorDescriptor> = monitors
                        .iter()
                        .map(|m| {
                            let is_primary = primary
                                .as_ref()
                                .map(|p| p.position() == m.position() && p.name() == m.name())
                                .unwrap_or(false);
                            visibility::MonitorDescriptor {
                                name: m.name().cloned().unwrap_or_default(),
                                left: m.position().x,
                                top: m.position().y,
                                width: m.size().width as i32,
                                height: m.size().height as i32,
                                primary: is_primary,
                            }
                        })
                        .collect();
                    let preferred = settings["monitor"].as_str().unwrap_or("");
                    // When allMonitors is enabled without monitorFollowCursor, only switch active
                    // monitor if the user intentionally brings the cursor into the pill zone of another monitor.
                    let anchor_now = win::WindowManager::resolved_anchor();
                    let saved_placement = win::WindowManager::placed_canvas();
                    let cursor_in_secondary_pill = all_monitors
                        && !rect.expanded
                        && descs.iter().any(|m| {
                            if saved_placement.is_some() {
                                return crate::mirror::cursor_on_placed_mirror(&m.name, cursor_x, cursor_y);
                            }
                            let cx = m.left + m.width / 2;
                            let near_x = (cursor_x - cx).abs() <= 180;
                            let near_y = if anchor_now == "bottom" || anchor_now == "taskbar" {
                                cursor_y >= m.top + m.height - 96 && cursor_y <= m.top + m.height
                            } else {
                                cursor_y >= m.top && cursor_y <= m.top + 56
                            };
                            near_x && near_y
                        });
                    let current_active_for_pref = state.active_monitor.lock().unwrap().clone();
                    let effective_preferred =
                        if (all_monitors && !follow_cursor) || rect.expanded {
                            current_active_for_pref.as_deref().unwrap_or(preferred)
                        } else {
                            preferred
                        };
                    let effective_follow = follow_cursor || cursor_in_secondary_pill;
                    let target = visibility::select_target_monitor(
                        &descs,
                        effective_preferred,
                        effective_follow,
                        Some((cursor_x, cursor_y)),
                        fullscreen_move && !rect.expanded,
                        fs_monitor_bounds,
                        rect.expanded,
                    );
                    if monitor_move.as_ref().is_some_and(|handoff| {
                        target.is_none_or(|idx| descs[idx].name != handoff.target)
                    }) {
                        cancel_monitor_move(&app, &mut monitor_move);
                    }
                    if let Some(target_idx) = target {
                        let target_name = descs[target_idx].name.clone();
                        let current_active = state.active_monitor.lock().unwrap().clone();
                        let evacuated = fullscreen_move
                            && fs_monitor_bounds.is_some_and(|fs| descs[target_idx].bounds() != fs);
                        // For follow-cursor-only switches, require 1 consecutive 500ms tick so brushing a screen edge doesn't jitter.
                        let should_switch =
                            if current_active.as_deref() == Some(target_name.as_str()) {
                                pending_cursor_monitor = None;
                                true
                            } else if !effective_follow
                                || evacuated
                                || dpi_dirty
                                || settings_changed
                                || current_active.is_none()
                                || cursor_in_secondary_pill
                                || monitor_move.is_some()
                            {
                                pending_cursor_monitor = None;
                                true
                            } else if pending_cursor_monitor.as_deref()
                                == Some(target_name.as_str())
                            {
                                pending_cursor_monitor = None;
                                true
                            } else {
                                pending_cursor_monitor = Some(target_name.clone());
                                false
                            };
                        if should_switch {
                            let monitor = &monitors[target_idx];
                            let key = format!(
                                "{}|{}|{}|{}|{}|{}|{}|{}|{}|{:?}|{:?}|{}",
                                settings["scale"],
                                settings["monitor"],
                                settings["positionMode"],
                                settings["positionX"],
                                settings["positionY"],
                                settings["positionFlush"],
                                target_name,
                                settings["offsetX"],
                                settings["underTaskbar"],
                                monitor.position(),
                                monitor.size(),
                                monitor.scale_factor()
                            );
                            if evacuated {
                                // Do not tuck the pill while leaving a fullscreen display.
                                context["fullscreen"] = json!(false);
                            }
                            let geometry_changed = dpi_dirty || key != geometry_key;
                            let already_on_target = descs[target_idx].contains_point(
                                win_rect.left + (win_rect.right - win_rect.left) / 2,
                                win_rect.top + (win_rect.bottom - win_rect.top) / 2,
                            );
                            let animate = geometry_changed && !all_monitors && !tucked && !hidden
                                && !rect.expanded && !already_on_target
                                && last_monitor_name.as_deref().is_some_and(|name| name != target_name);
                            if !animate {
                                cancel_monitor_move(&app, &mut monitor_move);
                            }
                            if animate && monitor_move.is_none() {
                                let direction = if monitor.position().x >= last_monitor_x { "right" } else { "left" };
                                emit_monitor_move(&app, "leave", direction);
                                monitor_move = Some(MonitorMove {
                                    target: target_name,
                                    direction,
                                    deadline: Instant::now() + MONITOR_LEAVE_TIME,
                                    cursor_screen: (follow_cursor && !evacuated).then(|| descs[target_idx].bounds()),
                                });
                            } else if monitor_move.as_ref().is_none_or(|handoff| Instant::now() >= handoff.deadline) {
                                *state.active_monitor.lock().unwrap() = (follow_cursor || fullscreen_move || all_monitors)
                                    .then(|| target_name.clone());
                                if geometry_changed {
                                    if let Err(e) = geometry::apply_island_geometry(&app, &state) {
                                        app_log(&format!("Island geometry: {e}"));
                                        cancel_monitor_move(&app, &mut monitor_move);
                                    } else {
                                        let scale_changed = last_scale_factor > 0.0
                                            && (monitor.scale_factor() - last_scale_factor).abs() > 0.01;
                                        last_monitor_name = Some(target_name.clone());
                                        last_monitor_x = monitor.position().x;
                                        last_scale_factor = monitor.scale_factor();
                                        geometry_key = key;
                                        if dpi_dirty || scale_changed {
                                            let _ = app.emit_to("main", "island:dpi-changed", monitor.scale_factor());
                                        }
                                        if let Some(handoff) = monitor_move.take() {
                                            emit_monitor_move(&app, "arrive", handoff.direction);
                                        }
                                    }
                                }
                                if all_monitors {
                                    geometry::sync_multi_monitor_mirrors(
                                        &app, &state, &target_name, monitor.scale_factor(), fs_monitor_bounds,
                                    );
                                }
                                if settings["launcherDock"].as_bool().unwrap_or(false) {
                                    geometry::sync_side_dock(
                                        &app, &state, monitor.position().x, monitor.position().y,
                                        monitor.size().width as i32, monitor.size().height as i32, monitor.scale_factor(),
                                    );
                                }
                            }
                        }
                    }
                }
                let policy = visibility::resolve(settings, &context);
                allow_edge = policy.edge;
                let fs_now = context["fullscreen"].as_bool().unwrap_or(false);
                ISLAND_FULLSCREEN.store(fs_now, Ordering::Relaxed);
                update_low_power(&app, tucked, hidden, fs_now && policy.fullscreen);
                let suspend =
                    fs_now && settings["releaseHotkeysInFullscreen"].as_bool().unwrap_or(false);
                if FULLSCREEN_SHORTCUTS.swap(suspend, Ordering::Relaxed) != suspend {
                    let errors = register_hotkeys(&app, settings);
                    *state.hotkey_errors.lock().unwrap() = errors;
                }
                let context_key = json!([
                    context,
                    settings["hideInFullscreen"],
                    settings["hideForApps"],
                    settings["keepForApps"],
                    settings["hideOnlyUnder"],
                    settings["fullscreenEdge"]
                ]);
                if context_key != last_context {
                    let _ = app.emit_to("main", "fullscreen", policy.fullscreen);
                    let _ = app.emit_to("main", "island:shy", policy.shy);
                    let _ = app.emit_to("main", "island:keep", policy.keep);
                    let _ = app.emit_to("main", "island:desktop", policy.desktop);
                    last_context = context_key;
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cursor_handoff_can_be_cancelled_on_its_way_to_a_left_monitor() {
        let mut handoff = MonitorMove {
            target: "left monitor".into(),
            direction: "left",
            deadline: Instant::now() + MONITOR_LEAVE_TIME,
            cursor_screen: Some(visibility::Bounds { left: -1920, top: 0, right: 0, bottom: 1080 }),
        };
        assert!(handoff.cursor_still_on_target((-1, 540)));
        assert!(!handoff.cursor_still_on_target((0, 540)));
        assert!(!handoff.cursor_still_on_target((-1921, 540)));
        handoff.cursor_screen = None;
        assert!(handoff.cursor_still_on_target((0, 540)), "Fullscreen evacuation is independent of the cursor");
    }
}
