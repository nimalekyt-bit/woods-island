//! Work-area placement shared by the live island, its mirrors and the side dock.

use std::{sync::{Arc, Mutex, OnceLock}, thread::{self, Thread}, time::{Duration, Instant}};
use tauri::{AppHandle, Emitter, Manager};
use windows::Win32::{
    Foundation::{CloseHandle, HANDLE, HWND, POINT, RECT},
    Graphics::Gdi::{GetMonitorInfoW, MonitorFromPoint, MONITORINFO, MONITOR_DEFAULTTONEAREST},
    System::Threading::{CreateWaitableTimerExW, SetWaitableTimer, WaitForSingleObject, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS},
    UI::{
        Input::KeyboardAndMouse::{GetAsyncKeyState, VK_ESCAPE, VK_LBUTTON, VK_RBUTTON},
        WindowsAndMessaging::{
            GetSystemMetrics, SetWindowPos, SM_SWAPBUTTON, SWP_ASYNCWINDOWPOS, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER,
        },
    },
};

use crate::{geometry, placement_guides::Guides, settings_set, win::WindowManager, AppState};
use serde_json::{json, Value};

pub(crate) const SNAP_DISTANCE: f64 = 44.0;
const SNAP_RELEASE: f64 = 58.0;
const CENTER_DISTANCE: f64 = 24.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Edge {
    Top,
    Bottom,
    Left,
    Right,
    Floating,
}

impl Edge {
    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::Top => "top",
            Self::Bottom => "bottom",
            Self::Left => "left",
            Self::Right => "right",
            Self::Floating => "floating",
        }
    }

    pub(crate) fn vertical(self) -> bool {
        matches!(self, Self::Left | Self::Right)
    }

    pub(crate) const SIDES: [Self; 4] = [Self::Left, Self::Right, Self::Top, Self::Bottom];

    fn distance(self, area: RECT, (x, y): (i32, i32)) -> f64 {
        f64::from(match self {
            Self::Left => x - area.left,
            Self::Right => area.right - x,
            Self::Top => y - area.top,
            Self::Bottom => area.bottom - y,
            Self::Floating => i32::MAX,
        }.max(0))
    }

    fn nearest(area: RECT, point: (i32, i32)) -> Self {
        Self::SIDES.into_iter()
            .min_by(|a, b| a.distance(area, point).total_cmp(&b.distance(area, point)))
            .unwrap_or(Self::Top)
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Placement {
    pub edge: Edge,
    pub x: f64,
    pub y: f64,
}

fn saved_fraction(value: &Value) -> Option<f64> {
    value.as_f64().filter(|v| (0.0..=1.0).contains(v))
}

impl Placement {
    pub(crate) fn read(settings: &Value) -> Option<Self> {
        let x = saved_fraction(&settings["positionX"]);
        let y = saved_fraction(&settings["positionY"]);
        let (edge, x, y) = match settings["positionMode"].as_str()? {
            "top" => (Edge::Top, x?, 0.0),
            "bottom" => (Edge::Bottom, x?, 1.0),
            "left" => (Edge::Left, 0.0, y.unwrap_or(0.5)),
            "right" => (Edge::Right, 1.0, y.unwrap_or(0.5)),
            "floating" => (Edge::Floating, x.unwrap_or(0.5), y.unwrap_or(0.5)),
            _ => return None,
        };
        Some(Self { edge, x, y })
    }

    pub fn point(self, area: RECT) -> (i32, i32) {
        (
            area.left + (self.x * f64::from(area.right - area.left)).round() as i32,
            area.top + (self.y * f64::from(area.bottom - area.top)).round() as i32,
        )
    }

    fn at(area: RECT, edge: Edge, (x, y): (i32, i32), dpi: f64, center_snap: bool) -> Self {
        let normalized = |offset, span| {
            let value = fraction(offset, span);
            if center_snap && ((value - 0.5) * f64::from(span)).abs() <= CENTER_DISTANCE * dpi {
                0.5
            } else {
                value
            }
        };
        Self {
            edge,
            x: match edge {
                Edge::Left => 0.0,
                Edge::Right => 1.0,
                _ => normalized(x - area.left, area.right - area.left),
            },
            y: match edge {
                Edge::Top => 0.0,
                Edge::Bottom => 1.0,
                _ => normalized(y - area.top, area.bottom - area.top),
            },
        }
    }

    fn from_drag(area: RECT, cursor: (i32, i32), center: (i32, i32), dpi: f64, previous: Edge) -> Self {
        let nearest = Edge::nearest(area, cursor);
        let distance = nearest.distance(area, cursor);
        let edge = if previous != Edge::Floating &&
            previous.distance(area, cursor) <= SNAP_RELEASE * dpi &&
            (distance > SNAP_DISTANCE * dpi || previous.distance(area, cursor) <= distance + 12.0 * dpi)
        {
            previous
        } else if distance <= SNAP_DISTANCE * dpi {
            nearest
        } else {
            Edge::Floating
        };
        Self::at(area, edge, center, dpi, true)
    }
}

fn fraction(value: i32, span: i32) -> f64 {
    (f64::from(value) / f64::from(span.max(1))).clamp(0.0, 1.0)
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Canvas {
    pub bounds: RECT,
    pub placement: Placement,
    pub x: f64,
    pub y: f64,
    pub up: bool,
    pub flush: bool,
    pub clearance: f64,
    pub lane: f64,
}

impl Canvas {
    pub(crate) fn layout(self) -> Value {
        json!({
            "mode": self.placement.edge.name(), "x": self.x, "y": self.y, "up": self.up,
            "flush": self.flush, "clearance": self.clearance, "lane": self.lane
        })
    }

    pub(crate) fn landing(self, (w, h): (f64, f64), scale: f64, notch: bool, bottom_pad: f64) -> RECT {
        let r = self.bounds;
        let edge = self.placement.edge;
        let px = |value: f64| (value * scale).round() as i32;
        let w = px(w);
        let h = px(h);
        let near = if self.flush { 0 } else { px(14.0) };
        let pad_x = px(22.0);
        let top = if notch { 0.0 } else { 14.0 };
        let clamp = |value: i32, start: i32, end: i32| value.clamp(start, end.max(start));
        let left = match edge {
            Edge::Left => r.left + near,
            Edge::Right => r.right - w - near,
            _ => clamp(r.left + (self.x * f64::from(r.right - r.left)).round() as i32 - w / 2,
                r.left + pad_x, r.right - w - pad_x),
        };
        let top = match edge {
            Edge::Top => r.top + if self.flush { 0 } else { px(top) },
            Edge::Bottom => r.bottom - h - if self.flush { 0 } else { px(bottom_pad) },
            _ => clamp(r.top + (self.y * f64::from(r.bottom - r.top)).round() as i32 - h / 2,
                r.top + px(19.0), r.bottom - h - px(24.0)),
        };
        RECT { left, top, right: left + w, bottom: top + h }
    }

    fn body_at_landing(self, target: RECT, (width, height): (i32, i32)) -> RECT {
        let centered = |start: i32, end: i32, size: i32, min: i32, max: i32| {
            let center = start + (end - start) / 2;
            (center - size / 2).clamp(min, (max - size).max(min))
        };
        // The body keeps its live dimensions until the placement is committed.
        // Align its attached edge and its along-edge center to the guide.
        let left = match self.placement.edge {
            Edge::Left => target.left,
            Edge::Right => target.right - width,
            _ => centered(target.left, target.right, width, self.bounds.left, self.bounds.right),
        };
        let top = match self.placement.edge {
            Edge::Top => target.top,
            Edge::Bottom => target.bottom - height,
            _ => centered(target.top, target.bottom, height, self.bounds.top, self.bounds.bottom),
        };
        RECT { left, top, right: left + width, bottom: top + height }
    }
}

fn canvas_on_surface(placement: Placement, area: RECT, scale: f64, flush: bool, clearance: i32, lane: i32) -> Canvas {
    let width = ((860.0 * scale).round() as i32).clamp(1, (area.right - area.left).max(1));
    // Keep the desktop coordinates and the WebView surface stable across tabs.
    let height = ((920.0 * scale).round() as i32)
        .clamp(1, (area.bottom - area.top).max(1));
    let (x, y) = placement.point(area);
    let up =
        placement.edge == Edge::Bottom || (placement.edge == Edge::Floating && placement.y > 0.5);
    let lead = (106.0 * scale).round() as i32;
    let desired_top = match placement.edge {
        Edge::Floating if up => y + lead - height,
        Edge::Floating => y - lead,
        _ => y - height / 2,
    };
    let left = (x - width / 2).clamp(area.left, (area.right - width).max(area.left));
    let top = desired_top.clamp(area.top, (area.bottom - height).max(area.top));
    Canvas {
        bounds: RECT {
            left,
            top,
            right: left + width,
            bottom: top + height,
        },
        placement,
        x: fraction(x - left, width),
        y: fraction(y - top, height),
        up,
        flush,
        clearance: f64::from(clearance) / scale,
        lane: f64::from(lane) / scale,
    }
}

pub(crate) fn screen_bounds(left: i32, top: i32, width: i32, height: i32) -> RECT {
    RECT { left, top, right: left + width.max(1), bottom: top + height.max(1) }
}

pub(crate) fn work_area(left: i32, top: i32, width: i32, height: i32) -> RECT {
    let bounds = screen_bounds(left, top, width, height);
    let probe = POINT {
        x: left + width / 2,
        y: top + height / 2,
    };
    let mut info = MONITORINFO {
        cbSize: std::mem::size_of::<MONITORINFO>() as u32,
        ..Default::default()
    };
    if unsafe {
        GetMonitorInfoW(MonitorFromPoint(probe, MONITOR_DEFAULTTONEAREST), &mut info).as_bool()
    } && info.rcMonitor.left == left
        && info.rcMonitor.top == top
        && info.rcWork.right > info.rcWork.left
        && info.rcWork.bottom > info.rcWork.top
    {
        info.rcWork
    } else {
        bounds
    }
}

pub(crate) struct Screen {
    pub(crate) bounds: RECT,
    pub(crate) work: RECT,
    pub(crate) dpi: f64,
    pub(crate) bar: Option<crate::taskbar_placement::Taskbar>,
}

impl Screen {
    pub(crate) fn new(monitor: &tauri::Monitor) -> Self {
        let (left, top) = (monitor.position().x, monitor.position().y);
        let (width, height) = (monitor.size().width as i32, monitor.size().height as i32);
        Self::from_bounds(left, top, width, height, monitor.scale_factor())
    }

    pub(crate) fn from_bounds(left: i32, top: i32, width: i32, height: i32, dpi: f64) -> Self {
        let bounds = screen_bounds(left, top, width, height);
        Self { bounds, work: work_area(left, top, width, height), dpi, bar: crate::taskbar_placement::at(bounds) }
    }

    pub(crate) fn resolve(&self, placement: Placement, flush: bool, scale: f64) -> Canvas {
        let edge = placement.edge;
        let mut work = self.work;
        let mut clearance = 0;
        let mut lane = 0;
        let joined = flush && edge != Edge::Floating;
        if joined {
            clearance = match edge {
                Edge::Left => work.left - self.bounds.left,
                Edge::Right => self.bounds.right - work.right,
                Edge::Top => work.top - self.bounds.top,
                Edge::Bottom => self.bounds.bottom - work.bottom,
                Edge::Floating => 0,
            }.max(0);
            if let Some(bar) = self.bar.as_ref().filter(|bar| bar.edge == edge && !bar.autohide) {
                let (x, y) = placement.point(work);
                let along = if edge.vertical() { y } else { x };
                lane = bar.lanes.iter().find(|&&(start, end)| (start..=end).contains(&along))
                    .map_or(0, |&(start, end)| 2 * (along - start).min(end - along));
                clearance = clearance.max(match edge {
                    Edge::Left => bar.rect.right - self.bounds.left,
                    Edge::Right => self.bounds.right - bar.rect.left,
                    Edge::Top => bar.rect.bottom - self.bounds.top,
                    Edge::Bottom => self.bounds.bottom - bar.rect.top,
                    Edge::Floating => 0,
                });
            }
            match edge {
                Edge::Left => work.left = self.bounds.left,
                Edge::Right => work.right = self.bounds.right,
                Edge::Top => work.top = self.bounds.top,
                Edge::Bottom => work.bottom = self.bounds.bottom,
                Edge::Floating => (),
            }
        }
        canvas_on_surface(placement, work, scale, joined, clearance, lane)
    }
}

#[derive(Clone)]
struct Drag {
    start: (i32, i32),
    origin: (i32, i32),
    grab: (f64, f64),
    local_center: (f64, f64),
    size: (f64, f64),
    edge: Edge,
    flush: bool,
    notch: bool,
    bottom_pad: f64,
    reduced: bool,
    monitors: Arc<[tauri::Monitor]>,
}

static DRAG: Mutex<Option<Drag>> = Mutex::new(None);
static CURSOR_THREAD: OnceLock<Thread> = OnceLock::new();

pub(crate) fn dragging() -> bool {
    DRAG.lock().unwrap().is_some()
}

pub(crate) fn toggle_flush(app: &AppHandle, state: &AppState) -> bool {
    use std::sync::atomic::Ordering::Relaxed;
    if dragging() || state.is_expanded.load(Relaxed) || state.click_through.load(Relaxed) { return false; }
    let Some(hwnd) = state.main_hwnd.lock().unwrap().map(|hwnd| HWND(hwnd as _)) else { return false };
    let Some(window) = WindowManager::get_window_rect(hwnd) else { return false };
    let Some((left, top, right, bottom)) = WindowManager::hit_bounds() else { return false };
    let center = (window.left + (left + right) / 2, window.top + (top + bottom) / 2);
    let Some(monitor) = app.monitor_from_point(f64::from(center.0), f64::from(center.1)).ok().flatten() else { return false };
    let screen = Screen::new(&monitor);
    let edge = Edge::SIDES.into_iter().find(|edge| edge.name() == WindowManager::resolved_anchor())
        .unwrap_or_else(|| if WindowManager::resolved_anchor() == "taskbar" { Edge::Bottom } else { Edge::nearest(screen.bounds, center) });
    let settings = state.settings.lock().unwrap();
    let current = WindowManager::resolved_anchor();
    if settings["style"] == "notch" && matches!(current, "left" | "right" | "top" | "bottom") {
        return false;
    }
    let on = settings["positionFlush"] != true || current == "floating";
    let position = Placement::read(&settings).filter(|placement| placement.edge == edge)
        .unwrap_or_else(|| Placement::at(screen.work, edge, center, screen.dpi, false));
    drop(settings);
    let warnings = settings_set(
        Some(json!({"positionMode": edge.name(), "positionX": position.x, "positionY": position.y,
            "positionFlush": on, "offsetX": 0, "monitor": monitor.name().cloned().unwrap_or_default()})),
        app.clone(), app.state::<Arc<AppState>>(),
    );
    if warnings.is_empty() { true } else {
        let _ = app.emit_to("main", "island:warn", warnings.join("\n"));
        false
    }
}

pub(crate) fn primary_pressed() -> bool {
    let key = if unsafe { GetSystemMetrics(SM_SWAPBUTTON) } == 0 {
        VK_LBUTTON
    } else {
        VK_RBUTTON
    };
    unsafe { GetAsyncKeyState(i32::from(key.0)) < 0 }
}

pub(crate) fn start_drag(app: &AppHandle, state: &AppState, grab_x: f64, grab_y: f64) -> bool {
    use std::sync::atomic::Ordering::Relaxed;
    if state.is_expanded.load(Relaxed)
        || state.is_hidden.load(Relaxed)
        || state.is_tucked.load(Relaxed)
        || state.click_through.load(Relaxed)
        || !primary_pressed()
    {
        return false;
    }
    let Some(hwnd) = state.main_hwnd.lock().unwrap().map(|hwnd| HWND(hwnd as _)) else {
        return false;
    };
    let Some(window) = WindowManager::get_window_rect(hwnd) else {
        return false;
    };
    let Some((left, top, right, bottom)) = WindowManager::hit_bounds() else {
        return false;
    };
    let Some(cursor) = WindowManager::get_cursor_pos() else {
        return false;
    };
    if right <= left || bottom <= top {
        return false;
    }
    let scale = WindowManager::effective_scale(hwnd);
    let grab = if grab_x.is_finite() && grab_y.is_finite() &&
        (f64::from(left - 10)..=f64::from(right + 10)).contains(&(grab_x * scale)) &&
        (f64::from(top - 10)..=f64::from(bottom + 10)).contains(&(grab_y * scale))
    {
        (grab_x, grab_y)
    } else {
        (f64::from(cursor.0 - window.left) / scale, f64::from(cursor.1 - window.top) / scale)
    };
    let monitors = app.available_monitors().unwrap_or_default();
    if monitors.is_empty() { return false; }
    crate::taskbar_placement::request(app);
    let center = (f64::from(left + right) / 2.0, f64::from(top + bottom) / 2.0);
    let local_center = (center.0 / scale, center.1 / scale);
    let settings = state.settings.lock().unwrap();
    let edge = Edge::SIDES.into_iter().find(|edge| edge.name() == WindowManager::resolved_anchor()).unwrap_or(Edge::Floating);
    let bottom_pad = WindowManager::placed_canvas().filter(|canvas| canvas.placement.edge == Edge::Bottom && !canvas.flush)
        .map_or(18.0, |_| f64::from(window.bottom - window.top - bottom) / scale).clamp(18.0, 90.0);
    let mut drag = DRAG.lock().unwrap();
    if drag.is_some() {
        return false;
    }
    *drag = Some(Drag {
        start: (window.left + (grab.0 * scale).round() as i32, window.top + (grab.1 * scale).round() as i32),
        origin: (window.left, window.top),
        grab,
        local_center,
        size: (
            f64::from(right - left) / scale,
            f64::from(bottom - top) / scale,
        ),
        edge,
        flush: settings["positionFlush"] == true,
        notch: settings["style"] == "notch",
        bottom_pad,
        reduced: settings["reducedMotion"] == "reduce",
        monitors: monitors.into(),
    });
    drop(drag);
    crate::mirror::set_active_visible(false, false);
    let _ = app.emit_to(
        "main",
        "island:placement-drag",
        json!({"active": true}),
    );
    if let Some(worker) = CURSOR_THREAD.get() { worker.unpark(); }
    true
}

struct Settle {
    start: Instant,
    from: (i32, i32),
    to: (i32, i32),
    patch: Option<Value>,
}

#[derive(Default)]
pub(crate) struct DragRuntime {
    timer: Option<HANDLE>,
    guides: Guides,
    screen: Option<(usize, Screen)>,
    last: Option<(i32, i32)>,
    target: Option<Edge>,
    settle: Option<Settle>,
    moved: bool,
    finishing: bool,
}

impl DragRuntime {
    pub(crate) fn new() -> Self {
        let _ = CURSOR_THREAD.set(thread::current());
        let timer = unsafe { CreateWaitableTimerExW(None, None, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS.0) }.ok();
        let mut runtime = Self::default();
        runtime.timer = timer;
        runtime
    }

    pub(crate) fn wait(&self, idle_ms: u64) {
        if !dragging() {
            thread::park_timeout(Duration::from_millis(idle_ms));
        } else if let Some(timer) = self.timer.filter(|&timer| unsafe { SetWaitableTimer(timer, &-80_000, 0, None, None, false) }.is_ok()) {
            unsafe { WaitForSingleObject(timer, 16); }
        } else {
            thread::sleep(Duration::from_millis(10));
        }
    }

    fn move_window(&mut self, hwnd: HWND, origin: (i32, i32)) {
        if self.last != Some(origin) {
            unsafe {
                let _ = SetWindowPos(hwnd, None, origin.0, origin.1, 0, 0,
                    SWP_NOACTIVATE | SWP_NOSIZE | SWP_NOZORDER | SWP_ASYNCWINDOWPOS);
            }
            self.last = Some(origin);
        }
    }

    pub(crate) fn poll(&mut self, app: &AppHandle, state: &AppState, hwnd: HWND, cursor: (i32, i32)) -> bool {
        let Some(drag) = DRAG.lock().unwrap().clone() else {
            if self.finishing { self.finishing = false; }
            return false;
        };
        if self.finishing { return true; }
        if let Some(settle) = &self.settle {
            let duration = if drag.reduced { 0.0 } else { 0.145 };
            let t = if duration == 0.0 { 1.0 } else { (settle.start.elapsed().as_secs_f64() / duration).min(1.0) };
            let ease = 1.0 - (1.0 - t).powi(3);
            let blend = |a, b| a + (f64::from(b - a) * ease).round() as i32;
            self.move_window(hwnd, (blend(settle.from.0, settle.to.0), blend(settle.from.1, settle.to.1)));
            if t >= 1.0 { self.finish(app); }
            return true;
        }
        let down = primary_pressed();
        let cancel = unsafe { GetAsyncKeyState(i32::from(VK_ESCAPE.0)) } < 0 ||
            state.is_hidden.load(std::sync::atomic::Ordering::Relaxed) ||
            state.is_expanded.load(std::sync::atomic::Ordering::Relaxed);
        let index = drag.monitors.iter().position(|monitor| {
            let (x, y) = (monitor.position().x, monitor.position().y);
            (x..x + monitor.size().width as i32).contains(&cursor.0) &&
                (y..y + monitor.size().height as i32).contains(&cursor.1)
        });
        let (index, monitor) = index.or(self.screen.as_ref().map(|(i, _)| *i)).map_or((0, &drag.monitors[0]), |i| (i, &drag.monitors[i]));
        if self.screen.as_ref().is_none_or(|(i, _)| *i != index) {
            self.screen = Some((index, Screen::new(monitor)));
            self.target = None;
        }
        let screen = &self.screen.as_ref().unwrap().1;
        let scale = screen.dpi * WindowManager::zoom();
        let live_scale = WindowManager::effective_scale(hwnd);
        let local_grip = |value: f64| (value * live_scale).round() as i32;
        let origin = (cursor.0 - local_grip(drag.grab.0), cursor.1 - local_grip(drag.grab.1));
        let center = (origin.0 + local_grip(drag.local_center.0), origin.1 + local_grip(drag.local_center.1));
        let position = Placement::from_drag(screen.work, cursor, center, screen.dpi, self.target.unwrap_or(Edge::Floating));
        self.target = Some(position.edge);
        let flush = drag.flush || position.edge.distance(screen.bounds, cursor) <= 10.0 * screen.dpi ||
            screen.bar.as_ref().is_some_and(|bar| bar.edge == position.edge && bar.edge.distance(screen.bounds, cursor) <
                bar.edge.distance(screen.bounds, position.point(screen.work)));
        let layout = screen.resolve(position, flush || drag.notch, scale);
        let side = position.edge.vertical();
        let rotate = side != drag.edge.vertical();
        let target_size = if !rotate { drag.size } else if side { (52.0, 128.0) } else { (176.0, 34.0) };
        let target = layout.landing(target_size, scale, drag.notch, drag.bottom_pad);
        let centered = if side { layout.placement.y == 0.5 } else { layout.placement.x == 0.5 };
        self.moved |= (cursor.0 - drag.start.0).abs().max((cursor.1 - drag.start.1).abs()) >= 5;
        if !down || cancel {
            let (patch, to) = if !cancel && self.moved {
                let landing = layout.body_at_landing(target, (local_grip(drag.size.0), local_grip(drag.size.1)));
                (Some(json!({"positionMode": position.edge.name(), "positionX": layout.placement.x, "positionY": layout.placement.y,
                    "positionFlush": drag.flush || (position.edge != Edge::Floating && flush),
                    "offsetX": 0, "monitor": monitor.name().cloned().unwrap_or_default()})),
                    ((landing.left + landing.right) / 2 - local_grip(drag.local_center.0),
                     (landing.top + landing.bottom) / 2 - local_grip(drag.local_center.1)))
            } else {
                (None, drag.origin)
            };
            let from = self.last.unwrap_or(drag.origin);
            self.settle = Some(Settle { start: Instant::now(), from, to, patch });
            if from == to { self.finish(app); }
            return true;
        }
        if self.moved { self.move_window(hwnd, origin); }
        if let Some((_, screen)) = &self.screen {
            self.guides.preview(hwnd, screen, scale, target, position.edge, centered, drag.notch && layout.flush);
        }
        true
    }

    fn finish(&mut self, app: &AppHandle) {
        let patch = self.settle.take().and_then(|settle| settle.patch);
        self.guides = Guides::default();
        self.last = None;
        self.target = None;
        self.screen = None;
        self.moved = false;
        self.finishing = true;
        let handle = app.clone();
        if app.run_on_main_thread(move || {
            *DRAG.lock().unwrap() = None;
            let state = handle.state::<Arc<AppState>>();
            if let Some(patch) = patch {
                *state.active_monitor.lock().unwrap() = None;
                let warnings = settings_set(Some(patch), handle.clone(), handle.state::<Arc<AppState>>());
                if !warnings.is_empty() {
                    let _ = geometry::apply_island_geometry(&handle, &state);
                    let _ = handle.emit_to("main", "island:warn", warnings.join("\n"));
                }
            } else {
                let _ = geometry::apply_island_geometry(&handle, &state);
            }
            crate::mirror::set_active_visible(!state.is_hidden.load(std::sync::atomic::Ordering::Relaxed), false);
            let _ = handle.emit_to("main", "island:placement-drag", json!({"active": false}));
        }).is_err() {
            *DRAG.lock().unwrap() = None;
        }
    }
}

impl Drop for DragRuntime {
    fn drop(&mut self) {
        if let Some(timer) = self.timer { unsafe { let _ = CloseHandle(timer); } }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn placement_recovers_legacy_modes_and_snaps_in_physical_pixels() {
        let legacy = json!({"positionMode":"top","positionX":-1,"offsetX":70});
        assert_eq!(Placement::read(&legacy), None);
        let area = RECT {
            left: -1600,
            top: 40,
            right: 0,
            bottom: 940,
        };
        let near = Placement::from_drag(area, (-1550, 520), (-1510, 490), 1.5, Edge::Floating);
        assert_eq!(
            near,
            Placement {
                edge: Edge::Left,
                x: 0.0,
                y: 0.5
            }
        );
        let free = Placement::from_drag(area, (-1000, 814), (-950, 814), 1.5, Edge::Floating);
        assert_eq!(free.edge, Edge::Floating);
        assert_eq!(free.point(area), (-950, 814));
        assert_eq!(
            Placement::from_drag(area, (-800, 992), (-800, 970), 1.0, Edge::Floating).edge,
            Edge::Bottom
        );
    }

    #[test]
    fn free_canvas_leaves_room_in_the_opening_direction() {
        let area = RECT {
            left: -1600,
            top: 40,
            right: 0,
            bottom: 940,
        };
        let screen = Screen { bounds: area, work: area, dpi: 1.0, bar: None };
        let high = screen.resolve(
            Placement {
                edge: Edge::Floating,
                x: 0.05,
                y: 0.32,
            },
            false,
            1.0,
        );
        assert!(!high.up);
        assert!(high.y < 0.5);
        assert_eq!(high.bounds.left, area.left);
        let low = screen.resolve(
            Placement {
                edge: Edge::Floating,
                x: 0.95,
                y: 0.68,
            },
            false,
            1.0,
        );
        assert!(low.up);
        assert!(low.y > 0.5);
        assert_eq!(low.bounds.right, area.right);
    }

    #[test]
    fn guides_snap_to_centers_without_flickering_at_corner_or_zone_boundary() {
        let area = screen_bounds(0, 0, 1920, 1032);
        let position = Placement::from_drag(area, (942, 1016), (952, 1013), 1., Edge::Floating);
        assert_eq!(position, Placement { edge: Edge::Bottom, x: 0.5, y: 1. });
        assert_eq!(Placement::from_drag(area, (940, 980), (949, 974), 1., position.edge).edge, Edge::Bottom);
        assert_eq!(Placement::from_drag(area, (940, 969), (949, 963), 1., position.edge).edge, Edge::Floating);
        assert_eq!(Placement::from_drag(area, (17, 1020), (21, 1012), 1., Edge::Left).edge, Edge::Left);
        assert_eq!(Placement::from_drag(area, (25, 1027), (21, 1012), 1., Edge::Left).edge, Edge::Bottom);
    }

    #[test]
    fn turning_at_a_corner_settles_against_the_guide_with_live_dimensions() {
        let area = screen_bounds(-1920, 0, 1920, 1080);
        let screen = Screen { bounds: area, work: area, dpi: 1.5, bar: None };
        let side = screen.resolve(Placement { edge: Edge::Right, x: 1., y: 0.02 }, true, 1.5);
        let guide = side.landing((52., 128.), 1.5, true, 18.);
        let body = side.body_at_landing(guide, (264, 51));
        assert_eq!(body.right, guide.right);
        assert!((body.top + body.bottom - guide.top - guide.bottom).abs() <= 2);

        let bottom = screen.resolve(Placement { edge: Edge::Bottom, x: 0.98, y: 1. }, true, 1.5);
        let guide = bottom.landing((176., 34.), 1.5, true, 18.);
        let body = bottom.body_at_landing(guide, (52, 128));
        assert_eq!(body.bottom, guide.bottom);
        assert!((body.left + body.right - guide.left - guide.right).abs() <= 2);
    }

    #[test]
    fn a_joined_edge_uses_the_whole_physical_edge_and_reports_taskbar_clearance() {
        let bounds = screen_bounds(-1920, -120, 1920, 1080);
        let mut work = bounds;
        work.bottom -= 48;
        let screen = Screen { bounds, work, dpi: 1.0, bar: Some(crate::taskbar_placement::Taskbar {
            edge: Edge::Bottom,
            rect: RECT { top: work.bottom, ..bounds },
            autohide: false,
            lanes: vec![(-1740, -1375), (-490, -220)],
        })};
        let bottom = Placement { edge: Edge::Bottom, x: 0.5, y: 1.0 };
        let over_controls = screen.resolve(bottom, true, 1.);
        assert!(over_controls.flush);
        assert_eq!(over_controls.bounds.bottom, bounds.bottom);
        assert_eq!(over_controls.placement.x, 0.5);
        assert_eq!(over_controls.clearance, 48.);
        assert_eq!(over_controls.lane, 0.);
        let lane = screen.resolve(Placement { x: 0.2, ..bottom }, true, 1.);
        assert!(lane.flush);
        assert_eq!(lane.bounds.bottom, bounds.bottom);
        assert_eq!(lane.placement.x, 0.2);
        assert_eq!(lane.clearance, 48.);
        let target = lane.landing((290., 38.), 1., false, 18.);
        assert_eq!(target.bottom, bounds.bottom);
        assert!(screen.bar.as_ref().unwrap().lanes.iter().any(|&(a, b)| target.left >= a && target.right <= b));
        for edge in [Edge::Top, Edge::Left, Edge::Right] {
            let at = Placement::at(work, edge, (-960, 300), 1., false);
            let joined = screen.resolve(at, true, 1.);
            assert!(joined.flush);
            let target = joined.landing((52., 128.), 1., false, 18.);
            assert_eq!(edge.distance(bounds, match edge {
                Edge::Left => (target.left, target.top),
                Edge::Right => (target.right, target.top),
                _ => (target.left, target.top),
            }), 0.);
        }
    }
}
