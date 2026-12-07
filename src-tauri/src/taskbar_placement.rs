//! Shell control bounds are read on a worker. Dragging and the WebView only use the snapshot.
use crate::{placement::Edge, AppState};
use serde_json::{json, Value};
use std::{sync::{Arc, Mutex}, time::{Duration, Instant}};
use tauri::{AppHandle, Emitter, Manager};
use windows::{
    core::{Interface, VARIANT},
    Win32::{
        Foundation::{HWND, RECT},
        System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED},
        UI::Accessibility::*,
    },
};

#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Taskbar {
    pub edge: Edge,
    pub rect: RECT,
    pub autohide: bool,
    pub lanes: Vec<(i32, i32)>,
}

#[derive(Default)]
struct Cache {
    requested: Option<Instant>,
    scanning: bool,
    bars: Vec<(RECT, Taskbar)>,
}

static CACHE: Mutex<Cache> = Mutex::new(Cache { requested: None, scanning: false, bars: Vec::new() });

pub(crate) fn at(screen: RECT) -> Option<Taskbar> {
    CACHE.lock().unwrap().bars.iter().find(|(bounds, _)| *bounds == screen).map(|(_, bar)| bar.clone())
}

pub(crate) fn presets(screen: RECT, work: RECT, scale: f64) -> Value {
    let Some(bar) = at(screen) else { return Value::Null };
    let (start, end) = if bar.edge.vertical() { (work.top, work.bottom) } else { (work.left, work.right) };
    let lanes: Vec<_> = bar.lanes.into_iter()
        .filter(|&(left, right)| right - left >= minimum_lane(scale))
        .map(|(left, right)| [f64::from(left - start) / f64::from(end - start), f64::from(right - start) / f64::from(end - start)])
        .collect();
    json!({"edge": bar.edge.name(), "lanes": lanes})
}

pub(crate) fn minimum_lane(scale: f64) -> i32 {
    (152.0 * scale).round() as i32
}

pub(crate) fn request(app: &AppHandle) {
    let mut cache = CACHE.lock().unwrap();
    if cache.scanning || cache.requested.is_some_and(|time| time.elapsed() < Duration::from_secs(2)) {
        return;
    }
    cache.scanning = true;
    cache.requested = Some(Instant::now());
    drop(cache);
    let monitors = app.available_monitors().unwrap_or_default();
    let app = app.clone();
    let start = std::thread::Builder::new().name("woods-taskbar-placement".into()).spawn(move || {
        let bars = scan(&monitors);
        let mut cache = CACHE.lock().unwrap();
        cache.scanning = false;
        if cache.bars == bars {
            return;
        }
        cache.bars = bars;
        drop(cache);
        let _ = app.emit("island:placement-zones", ());
        let state = app.state::<Arc<AppState>>();
        let geometry_changed = {
            let settings = state.settings.lock().unwrap();
            settings["positionFlush"] == true || settings["style"] == "notch"
        };
        if geometry_changed {
            let app = app.clone();
            let _ = app.clone().run_on_main_thread(move || {
                let _ = crate::geometry::apply_island_geometry(&app, &app.state::<Arc<AppState>>());
            });
        }
    });
    if start.is_err() {
        CACHE.lock().unwrap().scanning = false;
    }
}

fn scan(monitors: &[tauri::Monitor]) -> Vec<(RECT, Taskbar)> {
    unsafe {
        let initialized = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
        let bars = {
            let automation = CoCreateInstance::<_, IUIAutomation>(&CUIAutomation8, None, CLSCTX_INPROC_SERVER).ok();
            if let Some(options) = automation.as_ref().and_then(|ui| ui.cast::<IUIAutomation2>().ok()) {
                let _ = options.SetConnectionTimeout(200);
                let _ = options.SetTransactionTimeout(400);
            }
            monitors.iter().filter_map(|monitor| {
                let screen = crate::placement::screen_bounds(monitor.position().x, monitor.position().y,
                    monitor.size().width as i32, monitor.size().height as i32);
                let (hwnd, rect, autohide) = crate::win::monitor_taskbar(screen)?;
                let vertical = rect.bottom - rect.top > rect.right - rect.left;
                let edge = if vertical && rect.left <= screen.left { Edge::Left }
                    else if vertical { Edge::Right }
                    else if rect.top <= screen.top { Edge::Top }
                    else { Edge::Bottom };
                let work = crate::placement::work_area(screen.left, screen.top, screen.right - screen.left, screen.bottom - screen.top);
                let (start, end) = if vertical { (work.top, work.bottom) } else { (work.left, work.right) };
                let controls = (!autohide).then(|| control_bounds(automation.as_ref()?, hwnd).ok()).flatten();
                let margin = (8.0 * monitor.scale_factor()).round() as i32;
                let lanes = controls.map_or_else(Vec::new, |bounds| {
                    let occupied = bounds.into_iter().filter_map(|r| {
                        if r.bottom <= rect.top || r.top >= rect.bottom || r.left >= rect.right || r.right <= rect.left {
                            return None;
                        }
                        Some(if vertical { (r.top, r.bottom) } else { (r.left, r.right) })
                    }).collect();
                    free_lanes(start, end, occupied, margin)
                });
                Some((screen, Taskbar { edge, rect, autohide, lanes }))
            }).collect()
        };
        if initialized {
            CoUninitialize();
        }
        bars
    }
}

unsafe fn control_bounds(ui: &IUIAutomation, bar: HWND) -> windows::core::Result<Vec<RECT>> {
    let root = ui.ElementFromHandle(bar)?;
    let cache = ui.CreateCacheRequest()?;
    cache.AddProperty(UIA_BoundingRectanglePropertyId)?;
    cache.AddProperty(UIA_IsOffscreenPropertyId)?;
    cache.SetAutomationElementMode(AutomationElementMode_None)?;
    let condition = |kind: UIA_CONTROLTYPE_ID| ui.CreatePropertyCondition(UIA_ControlTypePropertyId, &VARIANT::from(kind.0));
    let buttons = condition(UIA_ButtonControlTypeId)?;
    let tabs = condition(UIA_TabItemControlTypeId)?;
    let split = condition(UIA_SplitButtonControlTypeId)?;
    let items = condition(UIA_ListItemControlTypeId)?;
    let edits = condition(UIA_EditControlTypeId)?;
    let clock = condition(UIA_TextControlTypeId)?;
    let controls = ui.CreateOrCondition(&ui.CreateOrCondition(&buttons, &tabs)?,
        &ui.CreateOrCondition(&ui.CreateOrCondition(&split, &items)?, &ui.CreateOrCondition(&edits, &clock)?)?)?;
    let result = root.FindAllBuildCache(TreeScope_Descendants, &controls, &cache)?;
    let mut bounds = Vec::new();
    for index in 0..result.Length()? {
        let element = result.GetElement(index)?;
        if !element.CachedIsOffscreen()?.as_bool() {
            bounds.push(element.CachedBoundingRectangle()?);
        }
    }
    Ok(bounds)
}

fn free_lanes(start: i32, end: i32, mut controls: Vec<(i32, i32)>, margin: i32) -> Vec<(i32, i32)> {
    controls.retain(|&(a, b)| b > a && a < end && b > start);
    if controls.is_empty() { return Vec::new(); }
    controls.sort_unstable();
    let mut end_of_controls = start + margin;
    let mut lanes = Vec::new();
    for (a, b) in controls {
        let left = (a - margin).clamp(start, end);
        if left > end_of_controls {
            lanes.push((end_of_controls, left));
        }
        end_of_controls = end_of_controls.max((b + margin).min(end));
    }
    if end - margin > end_of_controls {
        lanes.push((end_of_controls, end - margin));
    }
    lanes
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn visible_controls_leave_room_only_between_their_actual_bounds() {
        assert_eq!(free_lanes(0, 1920, vec![(1712, 1830), (540, 900), (896, 1376),
            (16, 150), (1830, 1920), (800, 800)], 8), vec![(158, 532), (1384, 1704)]);
        assert!(free_lanes(-1920, 0, Vec::new(), 8).is_empty());
        assert!(free_lanes(0, 720, vec![(0, 718)], 8).is_empty());
    }
}
