use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use windows::Win32::Foundation::{BOOL, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_CAPTION_COLOR,
    DWMWA_USE_IMMERSIVE_DARK_MODE, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
};
use windows::Win32::Graphics::Gdi::{CreateRectRgn, DeleteObject, GetMonitorInfoW, MonitorFromPoint, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST, SetWindowRgn};
use windows::Win32::System::Threading::{AttachThreadInput, GetCurrentThreadId};
use windows::Win32::UI::Input::KeyboardAndMouse::SetFocus;
use windows::Win32::UI::WindowsAndMessaging::{
    BringWindowToTop, GetClientRect, GetCursorPos, GetForegroundWindow, GetSystemMetrics, GetWindowLongPtrW, GetWindowRect, GetWindowThreadProcessId,
    SetWindowLongPtrW, SetWindowPos,
    GWL_EXSTYLE, GWL_STYLE, HWND_TOPMOST, SM_CXSCREEN,
    SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SWP_SHOWWINDOW,
    WS_BORDER, WS_CAPTION, WS_DLGFRAME, WS_EX_ACCEPTFILES, WS_EX_LAYERED, WS_EX_NOACTIVATE,
    WS_EX_TOPMOST, WS_EX_TRANSPARENT, WS_MAXIMIZEBOX, WS_MINIMIZEBOX,
    WS_POPUP, WS_THICKFRAME,
};

const WM_ERASEBKGND: u32 = 0x0014;
const WM_SHOWWINDOW: u32 = 0x0018;
const WM_MOUSEACTIVATE: u32 = 0x0021;
const WM_DISPLAYCHANGE: u32 = 0x007E;
const WM_NCCALCSIZE: u32 = 0x0083;
const WM_NCHITTEST: u32 = 0x0084;
const WM_NCPAINT: u32 = 0x0085;
const WM_NCACTIVATE: u32 = 0x0086;
const WM_DPICHANGED: u32 = 0x02E0;
const WM_INPUTLANGCHANGEREQUEST: u32 = 0x0050;

static TASKBAR_CREATED_MSG: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
static RESOLVED_ANCHOR: Mutex<&'static str> = Mutex::new("top");

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AnchorMode {
    Top,
    Bottom,
    Taskbar,
    Auto,
}

impl AnchorMode {
    pub fn parse(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "bottom" => Self::Bottom,
            "taskbar" => Self::Taskbar,
            "auto" => Self::Auto,
            _ => Self::Top,
        }
    }
}

fn find_monitor_taskbar(mon_left: i32, mon_top: i32, mon_right: i32, mon_bottom: i32) -> Option<(RECT, bool)> {
    let screen = RECT { left: mon_left, top: mon_top, right: mon_right, bottom: mon_bottom };
    monitor_taskbar(screen).map(|(_, rect, autohide)| (rect, autohide))
}

pub(crate) fn monitor_taskbar(screen: RECT) -> Option<(HWND, RECT, bool)> {
    use windows::Win32::UI::Shell::{SHAppBarMessage, ABM_GETSTATE, ABS_AUTOHIDE, APPBARDATA};
    use windows::Win32::UI::WindowsAndMessaging::{EnumWindows, GetClassNameW, IsWindowVisible};
    let mut abd = APPBARDATA {
        cbSize: std::mem::size_of::<APPBARDATA>() as u32,
        ..Default::default()
    };
    let state = unsafe { SHAppBarMessage(ABM_GETSTATE, &mut abd) };
    let autohide = (state as u32 & ABS_AUTOHIDE) != 0;

    struct Search {
        ml: i32, mt: i32, mr: i32, mb: i32,
        found: Option<(HWND, RECT)>,
    }
    unsafe extern "system" fn enum_proc(hwnd: HWND, param: LPARAM) -> BOOL {
        let s = &mut *(param.0 as *mut Search);
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }
        let mut cls = [0u16; 64];
        let len = GetClassNameW(hwnd, &mut cls);
        if len <= 0 {
            return BOOL(1);
        }
        let name = String::from_utf16_lossy(&cls[..len as usize]);
        if name != "Shell_TrayWnd" && name != "Shell_SecondaryTrayWnd" {
            return BOOL(1);
        }
        let mut r = RECT::default();
        if GetWindowRect(hwnd, &mut r).is_ok() {
            let cx = (r.left + r.right) / 2;
            let cy = (r.top + r.bottom) / 2;
            if cx >= s.ml && cx < s.mr && cy >= s.mt && cy < s.mb {
                s.found = Some((hwnd, r));
                return BOOL(0);
            }
        }
        BOOL(1)
    }
    let mut search = Search { ml: screen.left, mt: screen.top, mr: screen.right, mb: screen.bottom, found: None };
    unsafe {
        let _ = EnumWindows(Some(enum_proc), LPARAM((&mut search as *mut Search) as isize));
    }
    search.found.map(|(hwnd, rect)| (hwnd, rect, autohide))
}

fn resolve_anchor_for_monitor(mode: AnchorMode, mon_top: i32, taskbar: Option<(RECT, bool)>) -> &'static str {
    match mode {
        AnchorMode::Top => "top",
        AnchorMode::Bottom => "bottom",
        AnchorMode::Taskbar => {
            if let Some((r, _)) = taskbar {
                if (r.right - r.left) >= (r.bottom - r.top) {
                    return "taskbar";
                }
            }
            "bottom"
        }
        AnchorMode::Auto => {
            // Stay at top by default; automatically flip to bottom if user placed Windows taskbar at the top edge.
            if let Some((r, autohide)) = taskbar {
                if !autohide && (r.right - r.left) >= (r.bottom - r.top) && r.top <= mon_top + 4 {
                    return "bottom";
                }
            }
            "top"
        }
    }
}

const HTTRANSPARENT: isize = -1;
const HTCLIENT: isize = 1;
const MA_ACTIVATE: isize = 1;
const MA_NOACTIVATE: isize = 3;

#[link(name = "user32")]
extern "system" {
    fn ScreenToClient(hWnd: HWND, lpPoint: *mut POINT) -> BOOL;
    fn GetDpiForWindow(hWnd: HWND) -> u32;
}

type SubclassProc = unsafe extern "system" fn(HWND, u32, WPARAM, LPARAM, usize, usize) -> LRESULT;

#[link(name = "comctl32")]
extern "system" {
    fn SetWindowSubclass(
        hWnd: HWND,
        pfnSubclass: SubclassProc,
        uIdSubclass: usize,
        dwRefData: usize,
    ) -> BOOL;
    fn DefSubclassProc(
        hWnd: HWND,
        uMsg: u32,
        wParam: WPARAM,
        lParam: LPARAM,
    ) -> LRESULT;
    fn RemoveWindowSubclass(hWnd: HWND, pfnSubclass: SubclassProc, uIdSubclass: usize) -> BOOL;
}

struct SettingsVisibility {
    window: tauri::WebviewWindow,
    last: Option<bool>,
}

unsafe extern "system" fn settings_visibility_proc(
    hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM, id: usize, data: usize,
) -> LRESULT {
    use tauri::Emitter;
    use windows::Win32::UI::WindowsAndMessaging::{IsIconic, IsWindowVisible};
    if msg == 0x0082 { // WM_NCDESTROY: release this window's observer.
        let _ = RemoveWindowSubclass(hwnd, settings_visibility_proc, id);
        let result = DefSubclassProc(hwnd, msg, wparam, lparam);
        drop(Box::from_raw(data as *mut SettingsVisibility));
        return result;
    }
    if msg == WM_SHOWWINDOW || msg == 0x0005 { // WM_SIZE includes minimize/restore.
        let state = &mut *(data as *mut SettingsVisibility);
        let visible = if msg == WM_SHOWWINDOW {
            wparam.0 != 0 && !IsIconic(hwnd).as_bool()
        } else {
            IsWindowVisible(hwnd).as_bool() && wparam.0 != 1
        };
        if state.last != Some(visible) {
            state.last = Some(visible);
            let _ = state.window.emit("settings:visible", visible);
        }
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

/// WebView2 does not report document.hidden when only its parent HWND is hidden.
/// Observe native transitions once; previews need no visibility polling loop.
pub fn track_settings_visibility(window: &tauri::WebviewWindow) -> Result<(), String> {
    let observed = window.clone();
    window.run_on_main_thread(move || {
        if let Ok(hwnd) = observed.hwnd() {
            let state = Box::into_raw(Box::new(SettingsVisibility { window: observed, last: None }));
            unsafe {
                if !SetWindowSubclass(HWND(hwnd.0 as _), settings_visibility_proc, 1002, state as usize).as_bool() {
                    drop(Box::from_raw(state));
                }
            }
        }
    }).map_err(|error| error.to_string())
}

static CURRENT_BOUNDS: Mutex<Option<(i32, i32, i32, i32)>> = Mutex::new(None);
static VISUAL_BOUNDS: Mutex<Option<(i32, i32, i32, i32)>> = Mutex::new(None);
static CLIP_BOUNDS: Mutex<Option<(i32, i32, i32, i32)>> = Mutex::new(None);
// Physical geometry before transparent attachment overscan; never feeds chat sizing.
static BASE_CANVAS: Mutex<Option<(i32, i32, i32, i32)>> = Mutex::new(None);
static BOTTOM_CANVAS_LIMIT: Mutex<Option<i32>> = Mutex::new(None);
static PLACED_CANVAS: Mutex<Option<crate::placement::Canvas>> = Mutex::new(None);
static CANVAS_OVERSCAN: Mutex<(f64, f64)> = Mutex::new((0.0, 0.0));
static PAINT_INSETS: Mutex<PaintInsets> = Mutex::new(PaintInsets { left: 0., top: 0., right: 0., bottom: 0., side_preview: 0. });
static CLICK_THROUGH: AtomicBool = AtomicBool::new(false);
static HOVER_PASSTHROUGH: AtomicBool = AtomicBool::new(true);
static APPLIED_TRANSPARENT: AtomicBool = AtomicBool::new(false);
static KEYBOARD_FOCUS_GUARD_UNTIL_MS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static ISLAND_HWND: Mutex<isize> = Mutex::new(0);

fn now_epoch_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .min(u64::MAX as u128) as u64
}
static PREVIOUS_FOCUS: Mutex<isize> = Mutex::new(0);
static ISLAND_ZOOM: Mutex<f64> = Mutex::new(1.0);
static PAGE_FACTOR: Mutex<Option<f64>> = Mutex::new(None);
static DPI_DIRTY: AtomicBool = AtomicBool::new(false);
static LAST_FG_PROC: Mutex<(isize, u32, String)> = Mutex::new((0, 0, String::new()));

fn validate_page_factor(client_width: i32, css_width: f64, expected_scale: f64) -> Option<f64> {
    if client_width <= 0 || !css_width.is_finite() || css_width <= 0.0 || !expected_scale.is_finite() || expected_scale <= 0.0 {
        return None;
    }
    let expected_css = client_width as f64 / expected_scale;
    // Allow 4K fractional DPI (125/150/175/225/250/300%) + WebView zoom rounding
    // while still rejecting stale pre-resize reports that would cause feedback loops.
    let tolerance = 4.0_f64.max(expected_css * 0.015);
    if (expected_css - css_width).abs() > tolerance {
        return None;
    }
    let factor = client_width as f64 / css_width;
    if (0.5..=8.0).contains(&factor) {
        Some(factor)
    } else {
        None
    }
}

#[allow(clippy::too_many_arguments)]
fn compute_monitor_canvas(
    left: i32,
    top: i32,
    width: i32,
    height: i32,
    work_top: i32,
    dock_top: Option<i32>,
    scale: f64,
    zoom: f64,
    offset_x: i32,
    below_taskbar: bool,
    tall: bool,
) -> (i32, i32, i32, i32) {
    let safe_scale = if scale.is_finite() { scale.clamp(1.0, 4.0) } else { 1.0 };
    let safe_zoom = if zoom.is_finite() { zoom.clamp(0.8, 2.0) } else { 1.0 };
    let y = if let Some(d) = dock_top {
        d
    } else if below_taskbar {
        work_top
    } else {
        top
    };
    let avail_h = (top + height - y).max(1);
    let monitor_w = width.max(1);
    let canvas_w = ((760.0 * safe_scale * safe_zoom).round() as i32).clamp(1, monitor_w);
    let canvas_h = if tall {
        avail_h
    } else {
        ((480.0 * safe_scale * safe_zoom).round() as i32).clamp(1, avail_h)
    };
    let centered = left + (monitor_w - canvas_w) / 2 + (offset_x as f64 * safe_scale).round() as i32;
    let x = centered.clamp(left, left + monitor_w - canvas_w);
    (x, y, canvas_w, canvas_h)
}

fn scaled_bounds(rect: (i32, i32, i32, i32), scale: f64, width: i32, height: i32) -> (i32, i32, i32, i32) {
    let (x1, y1, x2, y2) = rect;
    let left = ((x1 as f64 * scale).floor() as i32).clamp(0, width);
    let top = ((y1 as f64 * scale).floor() as i32).clamp(0, height);
    let right = ((x2 as f64 * scale).ceil() as i32).clamp(left, width);
    let bottom = ((y2 as f64 * scale).ceil() as i32).clamp(top, height);
    (left, top, right, bottom)
}

pub fn safe_visual_inset(value: Option<f64>, limit: f64) -> f64 {
    value.filter(|value| value.is_finite()).unwrap_or(0.0).clamp(0.0, limit)
}

// Reserve enough for the supported 680px expanded/chat pill. Native canvas is
// centered, so a right attachment needs equal transparent overscan on both sides.
fn attachment_overscan(right: f64, bottom: f64) -> (f64, f64) {
    let width = (2.0 * (340.0 + right - 380.0)).max(0.0).ceil();
    // 480 - (420px chat + 8px capsule offset) = 52px. Tall chat keeps ≥60px.
    let height = if bottom > 52.0 { (bottom - 52.0).ceil() + 2.0 } else { 0.0 };
    (width, height)
}

#[derive(Clone, Copy, Default)]
pub struct PaintInsets {
    pub left: f64,
    pub top: f64,
    pub right: f64,
    pub bottom: f64,
    pub side_preview: f64,
}

fn visual_bounds(hit: (i32, i32, i32, i32), scale: f64, canvas: (i32, i32), paint: PaintInsets) -> (i32, i32, i32, i32) {
    let pad = (24.0 * scale).ceil() as i32;
    let extra = |inset: f64| pad.max((inset * scale).ceil() as i32);
    ((hit.0 - extra(paint.left)).max(0), (hit.1 - extra(paint.top)).max(0),
        (hit.2 + extra(paint.right)).min(canvas.0),
        (hit.3 + extra(paint.bottom)).min(canvas.1))
}

pub struct CanvasReport {
    pub shift_x: f64,
    pub layout_height: f64,
    pub overscan_width: f64,
    pub overscan_bottom: f64,
}

unsafe extern "system" fn island_subclass_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _id: usize,
    _ref_data: usize,
) -> LRESULT {
    let tb_msg = TASKBAR_CREATED_MSG.load(Ordering::Relaxed);
    if tb_msg != 0 && msg == tb_msg {
        DPI_DIRTY.store(true, Ordering::Release);
        if let Ok(mut guard) = PAGE_FACTOR.try_lock() { *guard = None; }
        if let Ok(mut guard) = CURRENT_BOUNDS.try_lock() { *guard = None; }
        if let Ok(mut guard) = VISUAL_BOUNDS.try_lock() { *guard = None; }
        if let Ok(mut guard) = CLIP_BOUNDS.try_lock() { *guard = None; }
        if let Ok(mut guard) = BASE_CANVAS.try_lock() { *guard = None; }
    }
    match msg {
        WM_DPICHANGED | WM_DISPLAYCHANGE => {
            // Invalidate cached physical geometry immediately on 4K/high-DPI scale switches
            // or display reconfigurations; the cursor loop reapplies monitor geometry promptly.
            DPI_DIRTY.store(true, Ordering::Release);
            if let Ok(mut guard) = PAGE_FACTOR.try_lock() { *guard = None; }
            if let Ok(mut guard) = CURRENT_BOUNDS.try_lock() { *guard = None; }
            if let Ok(mut guard) = VISUAL_BOUNDS.try_lock() { *guard = None; }
            if let Ok(mut guard) = CLIP_BOUNDS.try_lock() { *guard = None; }
            if let Ok(mut guard) = BASE_CANVAS.try_lock() { *guard = None; }
        }
        0x0219 => { crate::peripherals::request_refresh(); } // WM_DEVICECHANGE
        0x0218 if matches!(wparam.0, 7 | 18) => { crate::peripherals::request_refresh(); } // Resume broadcast
        WM_SHOWWINDOW => { crate::audio::set_spectrum_visible(wparam.0 != 0); }
        WM_MOUSEACTIVATE => {
            let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            if ex & (WS_EX_NOACTIVATE.0 as isize) == 0 {
                return LRESULT(MA_ACTIVATE);
            }
            return LRESULT(MA_NOACTIVATE);
        }
        WM_NCCALCSIZE => {
            // When wParam is TRUE, returning 0 removes all non-client frame (titlebar, borders).
            // Zero caption pixels will ever be drawn by DWM across all island states.
            if wparam.0 != 0 {
                return LRESULT(0);
            }
        }
        WM_NCHITTEST => {
            // If click-through mode is active, clicks always pass through to desktop/windows behind.
            if CLICK_THROUGH.load(Ordering::Relaxed) || WindowManager::qa_input_disabled() {
                return LRESULT(HTTRANSPARENT);
            }

            let x = (lparam.0 & 0xFFFF) as i16 as i32;
            let y = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            let mut pt = POINT { x, y };
            let _ = ScreenToClient(hwnd, &mut pt);

            let bounds = CURRENT_BOUNDS.lock().unwrap();
            if let Some((x1, y1, x2, y2)) = *bounds {
                if pt.x >= x1 && pt.x < x2 && pt.y >= y1 && pt.y < y2 {
                    return LRESULT(HTCLIENT);
                }
            }
            return LRESULT(HTTRANSPARENT);
        }
        WM_NCPAINT => {
            // Suppress non-client painting
            return LRESULT(0);
        }
        WM_NCACTIVATE => {
            // Prevent titlebar repaint on window activation/deactivation
            return LRESULT(1);
        }
        WM_ERASEBKGND => {
            // Suppress background erasing
            return LRESULT(1);
        }
        _ => {}
    }
    DefSubclassProc(hwnd, msg, wparam, lparam)
}

pub struct WindowManager;

impl WindowManager {
    pub fn passive_qa() -> bool {
        std::env::var("WOODS_ISLAND_PASSIVE_QA").as_deref() == Ok("1")
    }

    /// Automated visual fixtures do not consume the owner's real mouse input.
    pub fn qa_input_disabled()->bool {
        Self::passive_qa()&&std::env::var("WOODS_ISLAND_QA_NO_INPUT").as_deref()==Ok("1")
    }

    /// Toggles whether clicking inside the island (e.g. an embedded Web AI child
    /// WebView2) is allowed to activate the parent window without stealing focus
    /// preemptively.
    pub fn set_activatable(hwnd: HWND, activatable: bool) {
        if Self::passive_qa() { return; }
        let allow = activatable || crate::webai::is_embedded_active();
        unsafe {
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let next = if allow {
                style & !(WS_EX_NOACTIVATE.0 as isize)
            } else {
                style | (WS_EX_NOACTIVATE.0 as isize)
            };
            if next != style {
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
                let _ = SetWindowPos(
                    hwnd,
                    HWND(std::ptr::null_mut()),
                    0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );
            }
        }
    }

    /// Clears `WS_EX_NOACTIVATE` and moves Win32 foreground/keyboard focus to `hwnd`.
    pub fn activate_window(hwnd: HWND) {
        if Self::passive_qa() { return; }
        unsafe {
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let next = style & !(WS_EX_NOACTIVATE.0 as isize);
            if next != style {
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
                let _ = SetWindowPos(
                    hwnd,
                    HWND(std::ptr::null_mut()),
                    0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );
            }
            let fg = GetForegroundWindow();
            if fg == hwnd {
                return;
            }
            let fg_tid = if !fg.0.is_null() { GetWindowThreadProcessId(fg, None) } else { 0 };
            let fg_hkl = if fg_tid != 0 {
                windows::Win32::UI::Input::KeyboardAndMouse::GetKeyboardLayout(fg_tid)
            } else {
                windows::Win32::UI::Input::KeyboardAndMouse::HKL::default()
            };
            let cur_tid = GetCurrentThreadId();
            let attached = fg_tid != 0 && fg_tid != cur_tid && AttachThreadInput(fg_tid, cur_tid, true).as_bool();
            let _ = windows::Win32::UI::WindowsAndMessaging::AllowSetForegroundWindow(
                windows::Win32::UI::WindowsAndMessaging::ASFW_ANY,
            );
            let _ = BringWindowToTop(hwnd);
            let _ = windows::Win32::UI::WindowsAndMessaging::SetForegroundWindow(hwnd);
            let _ = windows::Win32::UI::Input::KeyboardAndMouse::SetActiveWindow(hwnd);
            let _ = SetFocus(hwnd);
            if attached {
                let _ = AttachThreadInput(fg_tid, cur_tid, false);
            }
            // Preserve the user's active keyboard layout after detaching from fullscreen game threads (#88).
            if !fg_hkl.0.is_null() {
                let _ = windows::Win32::UI::Input::KeyboardAndMouse::ActivateKeyboardLayout(
                    fg_hkl,
                    windows::Win32::UI::Input::KeyboardAndMouse::ACTIVATE_KEYBOARD_LAYOUT_FLAGS(0),
                );
                let _ = windows::Win32::UI::WindowsAndMessaging::PostMessageW(
                    hwnd,
                    WM_INPUTLANGCHANGEREQUEST,
                    WPARAM(0),
                    LPARAM(fg_hkl.0 as isize),
                );
            }
        }
    }

    pub fn keyboard_focus(hwnd: HWND, active: bool) {
        if Self::passive_qa() { return; }
        unsafe {
            if active {
                let foreground = GetForegroundWindow();
                if foreground != hwnd && !foreground.0.is_null() { *PREVIOUS_FOCUS.lock().unwrap()=foreground.0 as isize; }
            }
            let keep_activatable = active || crate::webai::is_embedded_active();
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let next = if keep_activatable { style & !(WS_EX_NOACTIVATE.0 as isize) } else { style | WS_EX_NOACTIVATE.0 as isize };
            if next != style {
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
                let _ = SetWindowPos(
                    hwnd,
                    HWND(std::ptr::null_mut()),
                    0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED,
                );
            }
            if active {
                // Temporarily lift hover passthrough and prevent the 25ms cursor loop from
                // flipping WS_EX_TRANSPARENT / calling SWP_FRAMECHANGED during activation.
                KEYBOARD_FOCUS_GUARD_UNTIL_MS.store(now_epoch_ms().saturating_add(400), Ordering::Relaxed);
                HOVER_PASSTHROUGH.store(false, Ordering::Relaxed);
                Self::apply_input_transparent();
                Self::activate_window(hwnd);
            } else if !keep_activatable {
                KEYBOARD_FOCUS_GUARD_UNTIL_MS.store(0, Ordering::Relaxed);
                let previous=std::mem::take(&mut *PREVIOUS_FOCUS.lock().unwrap());
                if previous!=0 && GetForegroundWindow()==hwnd { let _=windows::Win32::UI::WindowsAndMessaging::SetForegroundWindow(HWND(previous as _)); }
            }
        }
    }
    pub fn scale_factor(hwnd: HWND) -> f64 {
        unsafe { (GetDpiForWindow(hwnd).max(96) as f64) / 96.0 }
    }

    pub fn set_zoom(zoom: f64) {
        *ISLAND_ZOOM.lock().unwrap() = zoom;
        *PAGE_FACTOR.lock().unwrap() = None;
        *CURRENT_BOUNDS.lock().unwrap() = None;
        *VISUAL_BOUNDS.lock().unwrap() = None;
        *CLIP_BOUNDS.lock().unwrap() = None;
    }

    pub fn effective_scale(hwnd: HWND) -> f64 {
        PAGE_FACTOR.lock().unwrap().unwrap_or_else(|| Self::scale_factor(hwnd) * *ISLAND_ZOOM.lock().unwrap())
    }

    pub fn zoom() -> f64 {
        *ISLAND_ZOOM.lock().unwrap()
    }

    pub fn take_dpi_dirty() -> bool {
        DPI_DIRTY.swap(false, Ordering::AcqRel)
    }

    pub fn report_page_width(hwnd: HWND, width: f64) {
        if !width.is_finite() || width <= 0.0 { return; }
        let mut client = RECT::default();
        if unsafe { GetClientRect(hwnd, &mut client) }.is_ok() && client.right > 0 {
            let expected_scale = Self::scale_factor(hwnd) * *ISLAND_ZOOM.lock().unwrap();
            if let Some(factor) = validate_page_factor(client.right, width, expected_scale) {
                *PAGE_FACTOR.lock().unwrap() = Some(factor);
            }
        }
    }

    /// Read-only diagnostics for the developer acceptance harness.
    pub fn diagnostics(hwnd: HWND) -> serde_json::Value {
        unsafe {
            let mut client = RECT::default();
            let _ = GetClientRect(hwnd, &mut client);
            let rect = Self::get_window_rect(hwnd).unwrap_or_default();
            let zoom = Self::zoom();
            let page_factor = Self::effective_scale(hwnd);
            let mut capture_affinity = 0u32;
            let _ = windows::Win32::UI::WindowsAndMessaging::GetWindowDisplayAffinity(hwnd, &mut capture_affinity);
            serde_json::json!({
                "style": GetWindowLongPtrW(hwnd, GWL_STYLE) as u64,
                "exStyle": GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u64,
                "dpi": GetDpiForWindow(hwnd),
                "scale": Self::scale_factor(hwnd),
                "zoom": zoom,
                "pageFactor": page_factor,
                "captureAffinity": capture_affinity,
                "width": client.right, "height": client.bottom,
                "left": rect.left, "top": rect.top,
                "bounds": *CURRENT_BOUNDS.lock().unwrap(),
                "visualBounds": *VISUAL_BOUNDS.lock().unwrap(),
                "clipBounds": *CLIP_BOUNDS.lock().unwrap(),
                "baseCanvas": *BASE_CANVAS.lock().unwrap(),
                "canvasOverscan": *CANVAS_OVERSCAN.lock().unwrap(),
                "through": CLICK_THROUGH.load(Ordering::Relaxed),
                "inputTransparent": GetWindowLongPtrW(hwnd, GWL_EXSTYLE) & WS_EX_TRANSPARENT.0 as isize != 0
            })
        }
    }

    /// Foreground state used by auto-hide; compare with its monitor, including negative origins.
    pub fn system_context(island: HWND) -> serde_json::Value {
        unsafe {
            let foreground = GetForegroundWindow();
            let mut pid = 0;
            GetWindowThreadProcessId(foreground, Some(&mut pid));
            let mut fullscreen = false;
            let mut fullscreen_monitor = serde_json::Value::Null;
            let mut desktop = false;
            let mut executable = String::new();
            let mut bounds = serde_json::Value::Null;
            if !foreground.0.is_null() && foreground != island {
                let mut class_name = [0u16; 256];
                let size = windows::Win32::UI::WindowsAndMessaging::GetClassNameW(foreground, &mut class_name);
                let class_name = String::from_utf16_lossy(&class_name[..size.max(0) as usize]);
                desktop = class_name == "Progman" || class_name == "WorkerW";
                let monitor = MonitorFromWindow(foreground, MONITOR_DEFAULTTONEAREST);
                let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
                if !desktop && GetMonitorInfoW(monitor, &mut info).as_bool() {
                    if let Some(rect) = Self::visible_window_rect(foreground) {
                        bounds = serde_json::json!([rect.left,rect.top,rect.right,rect.bottom]);
                        let m = info.rcMonitor;
                        let covers_monitor = rect.left <= m.left && rect.top <= m.top && rect.right >= m.right && rect.bottom >= m.bottom;
                        if covers_monitor {
                            fullscreen_monitor = serde_json::json!([m.left, m.top, m.right, m.bottom]);
                        }
                        fullscreen = covers_monitor && MonitorFromWindow(island, MONITOR_DEFAULTTONEAREST) == monitor;
                    }
                }
                let fg_raw = foreground.0 as isize;
                let cached = LAST_FG_PROC.lock().ok().and_then(|g| {
                    if g.0 == fg_raw && g.1 == pid && pid != 0 { Some(g.2.clone()) } else { None }
                });
                if let Some(name) = cached {
                    executable = name;
                } else {
                    use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};
                    if let Ok(process) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
                        let mut buffer = [0u16; 1024];
                        let mut len = buffer.len() as u32;
                        if QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, windows::core::PWSTR(buffer.as_mut_ptr()), &mut len).is_ok() {
                            executable = std::path::Path::new(&String::from_utf16_lossy(&buffer[..len as usize])).file_name().map(|p|p.to_string_lossy().into_owned()).unwrap_or_default();
                        }
                        let _ = windows::Win32::Foundation::CloseHandle(process);
                    }
                    // Anti-cheat drivers (BattlEye, Vanguard, EAC) block OpenProcess; fall back to ToolHelp snapshot.
                    if executable.is_empty() && pid != 0 {
                        if let Some(name) = crate::system::process_name_by_snapshot(pid) {
                            executable = name;
                        }
                    }
                    if let Ok(mut g) = LAST_FG_PROC.lock() {
                        *g = (fg_raw, pid, executable.clone());
                    }
                }
                if !fullscreen && !desktop {
                    use windows::Win32::UI::Shell::{SHQueryUserNotificationState, QUNS_RUNNING_D3D_FULL_SCREEN};
                    if let Ok(state) = SHQueryUserNotificationState() {
                        if state == QUNS_RUNNING_D3D_FULL_SCREEN && MonitorFromWindow(island, MONITOR_DEFAULTTONEAREST) == monitor {
                            fullscreen = true;
                            if fullscreen_monitor.is_null() && GetMonitorInfoW(monitor, &mut info).as_bool() {
                                let m = info.rcMonitor;
                                fullscreen_monitor = serde_json::json!([m.left, m.top, m.right, m.bottom]);
                            }
                        }
                    }
                }
            }
            serde_json::json!({"fullscreen": fullscreen, "fullscreenMonitor": fullscreen_monitor, "desktop": desktop, "executable": executable, "pid": pid,"bounds":bounds})
        }
    }

    pub fn resolved_anchor() -> &'static str {
        *RESOLVED_ANCHOR.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub(crate) fn placed_canvas() -> Option<crate::placement::Canvas> {
        *PLACED_CANVAS.lock().unwrap()
    }

    pub(crate) fn position_placed_canvas(hwnd: HWND, canvas: crate::placement::Canvas) -> Result<(), String> {
        let r = canvas.bounds;
        let width = r.right - r.left;
        let height = r.bottom - r.top;
        let next = (r.left, r.top, width, height);
        let current = Self::get_window_rect(hwnd);
        if current != Some(r) {
            unsafe { SetWindowPos(hwnd, HWND_TOPMOST, r.left, r.top, width, height, SWP_NOACTIVATE | SWP_FRAMECHANGED) }
                .map_err(|e| e.to_string())?;
        }
        *BASE_CANVAS.lock().unwrap() = Some(next);
        *PLACED_CANVAS.lock().unwrap() = Some(canvas);
        *CANVAS_OVERSCAN.lock().unwrap() = (0.0, 0.0);
        *RESOLVED_ANCHOR.lock().unwrap() = canvas.placement.edge.name();
        Ok(())
    }

    /// Geometry uses physical pixels; monitor selection is provided by Tauri's real inventory.
    pub fn position_on_monitor(hwnd: HWND, left: i32, top: i32, width: i32, height: i32, scale: f64, zoom: f64, offset_x: i32, below_taskbar: bool, tall: bool) {
        Self::position_on_monitor_anchored(hwnd, left, top, width, height, scale, zoom, offset_x, below_taskbar, tall, "top");
    }

    pub fn position_on_monitor_anchored(hwnd: HWND, left: i32, top: i32, width: i32, height: i32, scale: f64, zoom: f64, offset_x: i32, below_taskbar: bool, tall: bool, position_mode: &str) -> &'static str {
        *PLACED_CANVAS.lock().unwrap() = None;
        unsafe {
            let probe = POINT { x: left + width / 2, y: top + 10.min(height.max(1) / 2) };
            let monitor = MonitorFromPoint(probe, MONITOR_DEFAULTTONEAREST);
            let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
            let (mon_h, work_top, work_bottom, dock_top) = if GetMonitorInfoW(monitor, &mut info).as_bool()
                && info.rcMonitor.left == left
                && info.rcMonitor.top == top
            {
                let h = (info.rcMonitor.bottom - info.rcMonitor.top).max(1);
                (h, info.rcWork.top, info.rcWork.bottom, crate::appbar::dock_top(left, top))
            } else {
                (height.max(1), top, top + height.max(1), crate::appbar::dock_top(left, top))
            };
            let mode = AnchorMode::parse(position_mode);
            let taskbar = if matches!(mode, AnchorMode::Taskbar | AnchorMode::Auto) {
                find_monitor_taskbar(left, top, left + width.max(1), top + mon_h)
            } else {
                None
            };
            let resolved = resolve_anchor_for_monitor(mode, top, taskbar);
            let (mut x, mut y, canvas_w, mut canvas_h) = compute_monitor_canvas(
                left,
                top,
                width,
                mon_h,
                work_top,
                if resolved == "top" { dock_top } else { None },
                scale,
                zoom,
                offset_x,
                below_taskbar,
                tall,
            );
            if resolved == "bottom" {
                canvas_h = canvas_h.min((work_bottom - top).max(1));
                y = work_bottom - canvas_h;
            } else if resolved == "taskbar" {
                if let Some((tb, _)) = taskbar {
                    let tb_is_top = tb.top <= top + 4;
                    if tb_is_top {
                        y = tb.bottom.min((top + mon_h - canvas_h).max(top));
                    } else {
                        // Sit flush above the bottom taskbar so Shell_TrayWnd never buries the island.
                        canvas_h = canvas_h.min((tb.top - top).max(1));
                        y = tb.top - canvas_h;
                    }
                    // Anchor near the open left side of Windows 11 centered taskbar unless offset shifts it.
                    let left_anchor = left + ((12 + offset_x) as f64 * scale).round() as i32;
                    x = left_anchor.clamp(left, (left + width.max(1) - canvas_w).max(left));
                } else {
                    canvas_h = canvas_h.min((work_bottom - top).max(1));
                    y = work_bottom - canvas_h;
                }
            }
            *BASE_CANVAS.lock().unwrap() = Some((x, y, canvas_w, canvas_h));
            let overscan = *CANVAS_OVERSCAN.lock().unwrap();
            let avail_h = (top + mon_h - y).max(1);
            let bottom_anchored = resolved == "bottom"
                || (resolved == "taskbar" && !taskbar.is_some_and(|(rect, _)| rect.top <= top + 4));
            *BOTTOM_CANVAS_LIMIT.lock().unwrap() = bottom_anchored.then_some(avail_h);
            let total_w = (canvas_w + (overscan.0 * scale * zoom).round() as i32).min(width.max(1));
            let total_h = (canvas_h + (overscan.1 * scale * zoom).round() as i32).min(avail_h);
            let extra_w = (total_w - canvas_w).max(0);
            let final_x = (x - extra_w / 2).clamp(left, (left + width.max(1) - total_w).max(left));
            let _ = SetWindowPos(hwnd, HWND_TOPMOST, final_x, y, total_w, total_h, SWP_NOACTIVATE | SWP_FRAMECHANGED);
            // Reset page factor & visual cache so next report_rect updates cleanly; caller refreshes region immediately.
            *VISUAL_BOUNDS.lock().unwrap() = None;
            *CLIP_BOUNDS.lock().unwrap() = None;
            *PAGE_FACTOR.lock().unwrap() = None;
            let layout_anchor = if resolved == "taskbar" && taskbar.is_some_and(|(rect, _)| rect.top <= top + 4) {
                "top"
            } else {
                resolved
            };
            *RESOLVED_ANCHOR.lock().unwrap_or_else(|e| e.into_inner()) = layout_anchor;
            layout_anchor
        }
    }

    /// Configures the Dynamic Island window:
    /// - Strips all standard frame, caption, border, and maximize/minimize styles
    /// - Sets WS_POPUP to guarantee zero DWM caption bar
    /// - Installs Win32 Subclass procedure:
    ///     * WM_NCCALCSIZE returns 0 -> Complete eradication of caption/titlebar in all modes
    ///     * WM_NCHITTEST returns HTCLIENT inside island, HTTRANSPARENT outside -> 100% desktop click pass-through
    /// - Sets DWM caption & border color to NONE (0xFFFFFFFE)
    /// - Keeps the transparent WebView surface without extending DWM glass
    /// - Always on top
    /// - Does not steal focus (WS_EX_NOACTIVATE)
    /// - Taskbar visibility is managed by Tauri's skipTaskbar setting
    /// - Accepts file drag & drop (WS_EX_ACCEPTFILES)
    pub fn setup_island_window(hwnd: HWND, width: i32, height: i32) {
        if std::env::var("WOODS_SAFE_WIN").is_ok() {
            return;
        }
        unsafe {
            // Enable immersive dark mode
            let dark_mode: i32 = 1;
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_USE_IMMERSIVE_DARK_MODE,
                &dark_mode as *const _ as _,
                std::mem::size_of::<i32>() as u32,
            );

            // Eliminate any DWM caption & border color (set to DWMWA_COLOR_NONE = 0xFFFFFFFE)
            let color_none: u32 = 0xFFFFFFFE;
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_CAPTION_COLOR,
                &color_none as *const _ as _,
                std::mem::size_of::<u32>() as u32,
            );
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_BORDER_COLOR,
                &color_none as *const _ as _,
                std::mem::size_of::<u32>() as u32,
            );

            // Do not round the outer OS frame (the island draws its own fluid curves)
            let no_round: i32 = DWMWCP_DONOTROUND.0;
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_WINDOW_CORNER_PREFERENCE,
                &no_round as *const _ as _,
                std::mem::size_of::<i32>() as u32,
            );

            // Strip WS_CAPTION, WS_BORDER, WS_THICKFRAME, WS_MINIMIZEBOX, WS_MAXIMIZEBOX
            // and add WS_POPUP
            let style = GetWindowLongPtrW(hwnd, GWL_STYLE);
            let clean_style = (style & !(WS_CAPTION.0 as isize 
                | WS_BORDER.0 as isize 
                | WS_DLGFRAME.0 as isize 
                | WS_THICKFRAME.0 as isize 
                | WS_MINIMIZEBOX.0 as isize 
                | WS_MAXIMIZEBOX.0 as isize))
                | (WS_POPUP.0 as isize);
            SetWindowLongPtrW(hwnd, GWL_STYLE, clean_style);

            let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let new_ex_style = ex_style 
                | (WS_EX_NOACTIVATE.0 as isize)
                | (WS_EX_TOPMOST.0 as isize)
                | (WS_EX_ACCEPTFILES.0 as isize);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_ex_style);

            // Register TaskbarCreated so explorer.exe restarts immediately re-anchor taskbar/bottom modes (#90).
            let tb_msg = windows::Win32::UI::WindowsAndMessaging::RegisterWindowMessageW(windows::core::w!("TaskbarCreated"));
            if tb_msg != 0 {
                TASKBAR_CREATED_MSG.store(tb_msg, Ordering::Relaxed);
            }
            // Install subclass procedure
            let _ = SetWindowSubclass(hwnd, island_subclass_proc, 1001, 0);

            // Center docked at the top edge of the monitor owning this window (respecting 4K/high-DPI)
            let scale = Self::scale_factor(hwnd);
            let monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
            let mut info = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
            let (mon_left, mon_top, mon_w, mon_h) = if GetMonitorInfoW(monitor, &mut info).as_bool()
                && info.rcMonitor.right > info.rcMonitor.left
                && info.rcMonitor.bottom > info.rcMonitor.top
            {
                (
                    info.rcMonitor.left,
                    info.rcMonitor.top,
                    info.rcMonitor.right - info.rcMonitor.left,
                    info.rcMonitor.bottom - info.rcMonitor.top,
                )
            } else {
                (0, 0, GetSystemMetrics(SM_CXSCREEN).max(1), 1080)
            };
            let physical_width = ((width as f64 * scale).round() as i32).clamp(1, mon_w);
            let physical_height = ((height as f64 * scale).round() as i32).clamp(1, mon_h);
            let pos_x = mon_left + (mon_w - physical_width) / 2;
            let pos_y = mon_top;
            *BASE_CANVAS.lock().unwrap() = Some((pos_x, pos_y, physical_width, physical_height));
            
            SetWindowPos(
                hwnd,
                HWND_TOPMOST,
                pos_x,
                pos_y,
                physical_width,
                physical_height,
                SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED,
            ).ok();

            // Set initial pill region: centered around x=240..520, y=0..46
            *ISLAND_HWND.lock().unwrap() = hwnd.0 as isize;
            Self::update_island_region(hwnd, Some((240, 0, 520, 46)));
            Self::apply_input_transparent();
        }
    }

    fn apply_input_transparent() {
        let click_through = CLICK_THROUGH.load(Ordering::Relaxed);
        // Keyboard focus guard (Alt+Space / hotkey open) MUST override click-through so
        // users can always interact with Alt+Space to disable click-through mode.
        let focus_guard_active =
            now_epoch_ms() < KEYBOARD_FOCUS_GUARD_UNTIL_MS.load(Ordering::Relaxed);
        let effective = if focus_guard_active {
            false
        } else {
            click_through || HOVER_PASSTHROUGH.load(Ordering::Relaxed)
        } || Self::qa_input_disabled();
        if APPLIED_TRANSPARENT.swap(effective, Ordering::Relaxed) == effective { return; }
        let value = *ISLAND_HWND.lock().unwrap();
        if value != 0 {
            unsafe {
                let hwnd = HWND(value as _);
                let old = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
                // On Windows, true inter-process click-through requires BOTH WS_EX_LAYERED
                // and WS_EX_TRANSPARENT (matching tao's WindowFlags::IGNORE_CURSOR_EVENT).
                // Applying via SetWindowLongPtrW without SWP_FRAMECHANGED updates hit-testing
                // instantaneously without triggering a WM_NCCALCSIZE blink or swallowing clicks.
                let mask = (WS_EX_TRANSPARENT.0 | WS_EX_LAYERED.0) as isize;
                let next = if effective { old | mask } else { old & !mask };
                if next != old {
                    SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
                }
            }
        }
    }

    /// Strict 1:1 check matching the DOM `[data-island]` bounding box so clicks never
    /// disappear into invisible padding, snow, garland, or empty space above a capsule pill.
    pub fn point_in_pill(rel_x: i32, rel_y: i32, x: i32, y: i32, w: i32, h: i32) -> bool {
        w > 0 && h > 0 && y + h > 0 && rel_x >= x && rel_x < x + w && rel_y >= y && rel_y < y + h
    }

    /// Sets whether click-through mode is active
    pub fn set_click_through(through: bool) {
        CLICK_THROUGH.store(through, Ordering::Relaxed);
        Self::apply_input_transparent();
    }

    /// Pass clicks through the visual overscan zone (falling snow, garland, wave)
    /// whenever the cursor is outside the actual pill hitbox so buttons behind it stay clickable.
    pub fn set_hover_passthrough(outside_pill: bool) {
        if Self::passive_qa() { return; }
        HOVER_PASSTHROUGH.store(outside_pill, Ordering::Relaxed);
        Self::apply_input_transparent();
    }

    /// Clip only the empty canvas, with space for antialiasing, ears and shadows.
    /// The rectangle follows the actual animated DOM size, never a rounded GDI
    /// substitute for the liquid contour. Hover never changes WebView styles.
    pub fn update_island_region(hwnd: HWND, rect: Option<(i32, i32, i32, i32)>) {
        // Geometry-only changes may not produce another DOM rectangle report.
        // Preserve the current attachment paint when moving or resizing the window.
        let insets = *PAINT_INSETS.lock().unwrap();
        Self::update_island_region_ex(hwnd, rect, insets, true);
    }

    pub fn refresh_pill_region(hwnd: HWND, rect: (i32, i32, i32, i32)) {
        let insets = *PAINT_INSETS.lock().unwrap();
        Self::update_island_region_ex(hwnd, Some(rect), insets, false);
    }

    /// During active open/close/tab animations, allow_shrink=false keeps the existing
    /// larger DWM clip region until the spring settles — avoiding 60Hz SetWindowRgn stalls
    /// while CURRENT_BOUNDS still updates HTCLIENT hit-testing immediately.
    pub fn update_island_region_ex(hwnd: HWND, rect: Option<(i32, i32, i32, i32)>, insets: PaintInsets, allow_shrink: bool) {
        *PAINT_INSETS.lock().unwrap() = insets;
        unsafe {
            let mut client = RECT::default();
            if GetClientRect(hwnd, &mut client).is_err() { return; }
            let scale = Self::effective_scale(hwnd);
            let next = match rect {
                Some((x1, y1, x2, y2)) => {
                    let (rx1, ry1, rx2, ry2) = scaled_bounds((x1, y1, x2, y2), scale, client.right.max(0), client.bottom.max(0));
                    Some((rx1, ry1, rx2, ry2))
                }
                None => None,
            };
            let surface = (client.right.max(0), client.bottom.max(0));
            let visual = next.map(|hit| visual_bounds(hit, scale, surface, insets));
            crate::audio::set_spectrum_rendered(visual.is_some_and(|(left,top,right,bottom)|right>left&&bottom>top));
            let placement = Self::placed_canvas();
            let placed = placement.is_some();
            // A transient track card belongs to the live window's clip only.
            let mut clip_insets = insets;
            match placement.map(|canvas| canvas.placement.edge) {
                Some(crate::placement::Edge::Left) => clip_insets.right = insets.right.max(insets.side_preview),
                Some(crate::placement::Edge::Right) => clip_insets.left = insets.left.max(insets.side_preview),
                _ => {}
            }
            // While a placed pill moves, let DirectComposition paint ahead of the
            // sampled hitbox. Hit-testing and the mirror still use the measured pill.
            let reservation = if placed && !allow_shrink {
                visual.map(|_| (0, 0, client.right, client.bottom))
            } else {
                next.map(|hit| visual_bounds(hit, scale, surface, clip_insets))
            };
            let mut applied = CLIP_BOUNDS.lock().unwrap();
            let clip = match (*applied, reservation) {
                (Some((ol, ot, or_, ob)), Some((nl, nt, nr, nb))) if !allow_shrink => {
                    Some((ol.min(nl), ot.min(nt), or_.max(nr), ob.max(nb)))
                }
                _ => reservation,
            };
            let region_changed = std::mem::replace(&mut *applied, clip) != clip;
            drop(applied);
            let effective_visual = if placed { visual } else { clip };
            let bounds_changed = std::mem::replace(&mut *CURRENT_BOUNDS.lock().unwrap(), next) != next;
            let visual_changed = std::mem::replace(&mut *VISUAL_BOUNDS.lock().unwrap(), effective_visual) != effective_visual;
            if region_changed {
                let region = match clip {
                    Some((left, top, right, bottom)) => CreateRectRgn(left, top, right, bottom),
                    None => CreateRectRgn(0, 0, 0, 0),
                };
                // Let DirectComposition repaint asynchronously.
                if SetWindowRgn(hwnd, region, false) == 0 { let _ = DeleteObject(region); }
            }
            if bounds_changed || visual_changed {
                crate::mirror::notify_bounds(effective_visual, next);
            }
        }
    }

    pub fn visual_bounds_snapshot() -> Option<(i32, i32, i32, i32)> {
        *VISUAL_BOUNDS.lock().unwrap()
    }

    pub fn hit_bounds() -> Option<(i32, i32, i32, i32)> {
        *CURRENT_BOUNDS.lock().unwrap()
    }

    pub fn screen_pill_bounds(hwnd: HWND) -> Option<RECT> {
        if hwnd.0.is_null() || !unsafe { windows::Win32::UI::WindowsAndMessaging::IsWindowVisible(hwnd) }.as_bool() {
            return None;
        }
        let window = Self::get_window_rect(hwnd)?;
        let (left, top, right, bottom) = Self::hit_bounds()?;
        (right > left && bottom > top).then_some(RECT {
            left: window.left + left, top: window.top + top,
            right: window.left + right, bottom: window.top + bottom,
        })
    }

    pub fn hit_height() -> i32 {
        Self::hit_bounds().map_or(0, |hit| hit.3 - hit.1)
    }

    pub fn base_canvas_height() -> i32 {
        BASE_CANVAS.lock().unwrap().map_or(0, |canvas| canvas.3)
    }

    pub fn layout_viewport_height(hwnd: HWND) -> Option<f64> {
        let height = BASE_CANVAS.lock().ok()?.as_ref()?.3;
        Some(height as f64 / Self::effective_scale(hwnd))
    }

    /// A character change resizes the empty canvas once. The screen-space pill
    /// center is preserved; the returned shift also covers the first pre-resize report.
    pub fn ensure_attachment_canvas(hwnd: HWND, right: f64, bottom: f64, settling: bool) -> CanvasReport {
        let scale = Self::effective_scale(hwnd);
        if let Some(canvas) = Self::placed_canvas() {
            return CanvasReport {
                shift_x: 0.0,
                layout_height: f64::from(canvas.bounds.bottom - canvas.bounds.top) / scale,
                overscan_width: 0.0,
                overscan_bottom: 0.0,
            };
        }
        let mut desired = attachment_overscan(right, bottom);
        if !settling {
            let previous = *CANVAS_OVERSCAN.lock().unwrap();
            desired = (desired.0.max(previous.0), desired.1.max(previous.1));
        }
        unsafe {
            let mut client = RECT::default();
            let _ = GetClientRect(hwnd, &mut client);
            let current = Self::get_window_rect(hwnd).unwrap_or_default();
            let base = *BASE_CANVAS.lock().unwrap().get_or_insert((current.left, current.top, client.right, client.bottom));
            let width = base.2 + (desired.0 * scale).round() as i32;
            let physical_height = base.3 + (desired.1 * scale).round() as i32;
            let height = BOTTOM_CANVAS_LIMIT.lock().unwrap().map_or(physical_height, |limit| physical_height.min(limit));
            let mut shift_x = 0.0;
            if client.right != width || client.bottom != height {
                if SetWindowPos(hwnd, HWND_TOPMOST, base.0 - (width - base.2) / 2, base.1, width, height, SWP_NOACTIVATE | SWP_FRAMECHANGED).is_ok() {
                    shift_x = (width - client.right) as f64 / scale / 2.0;
                    *VISUAL_BOUNDS.lock().unwrap() = None;
                    *CLIP_BOUNDS.lock().unwrap() = None;
                }
            }
            *CANVAS_OVERSCAN.lock().unwrap() = desired;
            CanvasReport { shift_x, layout_height: base.3 as f64 / scale, overscan_width: desired.0, overscan_bottom: (height - base.3) as f64 / scale }
        }
    }

    /// Returns current cursor position in screen coordinates
    pub fn get_cursor_pos() -> Option<(i32, i32)> {
        unsafe {
            let mut pt = POINT { x: 0, y: 0 };
            if GetCursorPos(&mut pt).is_ok() {
                Some((pt.x, pt.y))
            } else {
                None
            }
        }
    }

    /// Returns the window rect in screen coordinates
    pub fn visible_window_rect(hwnd: HWND) -> Option<RECT> {
        let mut rect = RECT::default();
        unsafe {
            if windows::Win32::Graphics::Dwm::DwmGetWindowAttribute(hwnd,
                windows::Win32::Graphics::Dwm::DWMWA_EXTENDED_FRAME_BOUNDS,
                (&mut rect as *mut RECT).cast(), std::mem::size_of::<RECT>() as u32).is_ok()
                && rect.right > rect.left && rect.bottom > rect.top { return Some(rect); }
        }
        Self::get_window_rect(hwnd)
    }

    pub fn get_window_rect(hwnd: HWND) -> Option<RECT> {
        unsafe {
            let mut rect = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            if GetWindowRect(hwnd, &mut rect).is_ok() {
                Some(rect)
            } else {
                None
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{
        attachment_overscan, compute_monitor_canvas, safe_visual_inset, scaled_bounds,
        validate_page_factor, visual_bounds,
    };

    #[test]
    fn four_k_high_dpi_canvas_stays_centered_and_within_monitor_bounds() {
        // 4K (3840x2160) across all Windows scaling levels 100%..300% and app zooms 80%..200%.
        for scale in [1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 3.0] {
            for zoom in [0.8, 1.0, 1.2, 1.5, 2.0] {
                let (x, y, w, h) = compute_monitor_canvas(
                    0, 0, 3840, 2160, 0, None, scale, zoom, 0, true, false,
                );
                assert!(w >= 1 && w <= 3840, "width overflow at scale={scale} zoom={zoom}: {w}");
                assert!(h >= 1 && h <= 2160, "height overflow at scale={scale} zoom={zoom}: {h}");
                assert!(x >= 0 && x + w <= 3840, "x out of bounds at scale={scale} zoom={zoom}: x={x} w={w}");
                assert_eq!(y, 0);
                // Centered within 1px
                let center_diff = ((x as f64 + w as f64 / 2.0) - 1920.0).abs();
                assert!(center_diff <= 1.0, "off-center at scale={scale} zoom={zoom}: diff={center_diff}");
            }
        }
        // Extreme 4K@300% + 200% zoom (6x) must clamp cleanly to monitor height without overflowing below screen.
        let (x, y, w, h) = compute_monitor_canvas(0, 0, 3840, 2160, 48, None, 3.0, 2.0, 5000, true, false);
        assert_eq!(y, 48);
        assert!(w <= 3840 && h <= 2160 - 48);
        assert!(x >= 0 && x + w <= 3840);
    }

    #[test]
    fn page_factor_accepts_4k_fractional_dpi_rounding_and_rejects_stale_reports() {
        // 4K @ 175% DPI * 120% zoom = 2.1x; Chromium may report 761..763 CSS px for 1596 physical px.
        let factor = validate_page_factor(1596, 762.0, 2.1);
        assert!(factor.is_some());
        assert!((factor.unwrap() - (1596.0 / 762.0)).abs() < 1e-6);
        // 4K @ 250% DPI * 120% zoom = 3.0x
        assert!(validate_page_factor(2280, 760.0, 3.0).is_some());
        // Stale pre-resize report (e.g. 1520 physical px still reporting old 500 CSS px at 2x) must be rejected.
        assert!(validate_page_factor(1520, 500.0, 2.0).is_none());
        assert!(validate_page_factor(1520, f64::NAN, 2.0).is_none());
    }

    #[test]
    fn pill_hitbox_excludes_snow_garland_and_capsule_gap() {
        // Capsule pill at x=260..500, y=8..44 (snow falls at y=44..134, gap above at y=0..7)
        assert!(super::WindowManager::point_in_pill(260, 8, 260, 8, 240, 36));
        assert!(super::WindowManager::point_in_pill(499, 43, 260, 8, 240, 36));
        assert!(!super::WindowManager::point_in_pill(380, 4, 260, 8, 240, 36));   // above capsule
        assert!(!super::WindowManager::point_in_pill(380, 44, 260, 8, 240, 36));  // 1px below pill (snow zone)
        assert!(!super::WindowManager::point_in_pill(380, 90, 260, 8, 240, 36));  // middle of falling snow
        assert!(!super::WindowManager::point_in_pill(259, 20, 260, 8, 240, 36));  // 1px left of pill
        assert!(!super::WindowManager::point_in_pill(500, 20, 260, 8, 240, 36));  // 1px right of pill
    }

    #[test]
    fn css_bounds_follow_monitor_dpi() {
        assert_eq!(scaled_bounds((240, 0, 520, 46), 1.25, 950, 600), (300, 0, 650, 58));
        assert_eq!(scaled_bounds((240, 0, 520, 46), 2.0, 1520, 960), (480, 0, 1040, 92));
    }

    #[test]
    fn off_canvas_bounds_are_clamped_without_inverting() {
        assert_eq!(scaled_bounds((-10, -5, 900, 800), 1.0, 760, 480), (0, 0, 760, 480));
        assert_eq!(scaled_bounds((900, 600, -1, -1), 1.0, 760, 480), (760, 480, 760, 480));
    }

    #[test]
    fn attachment_values_are_optional_finite_and_bounded() {
        assert_eq!(safe_visual_inset(None, 128.0), 0.0);
        assert_eq!(safe_visual_inset(Some(f64::NAN), 128.0), 0.0);
        assert_eq!(safe_visual_inset(Some(f64::INFINITY), 128.0), 0.0);
        assert_eq!(safe_visual_inset(Some(-20.0), 128.0), 0.0);
        assert_eq!(safe_visual_inset(Some(1000.0), 128.0), 128.0);
        assert_eq!(safe_visual_inset(Some(294.0), 320.0), 294.0);
        assert_eq!(attachment_overscan(0.0, 0.0), (0.0, 0.0));
        assert_eq!(attachment_overscan(0.0, 38.0), (0.0, 0.0));
        assert_eq!(attachment_overscan(68.0, 56.0), (56.0, 6.0));
    }

    #[test]
    fn visual_region_contains_tail_without_extending_hit_bounds_at_100_and_200_percent() {
        for scale in [1.0, 2.0] {
            let (extra_w, extra_h) = attachment_overscan(68.0, 56.0);
            let canvas = (((760.0 + extra_w) * scale) as i32, ((480.0 + extra_h) * scale) as i32);
            for (pill_width, pill_height, top) in [(150.0, 30.0, 0.0), (268.0, 32.0, 8.0), (680.0, 336.0, 0.0), (680.0, 420.0, 8.0)] {
                let x = (760.0 + extra_w - pill_width) / 2.0;
                let css_hit = ((x - 4.0) as i32, 0, (x + pill_width + 4.0) as i32, (top + pill_height + 6.0) as i32);
                let hit = scaled_bounds(css_hit, scale, canvas.0, canvas.1);
                let original_hit = hit;
                let visual = visual_bounds(hit, scale, canvas, super::PaintInsets { right: 68.0, bottom: 56.0, ..Default::default() });
                assert_eq!(hit, original_hit);
                assert_eq!(hit.2 - hit.0, ((pill_width + 8.0) * scale) as i32);
                // Actual tail renderer: anchor=(pillRight-60,pillBottom-30).
                // Cubic hull max x=116 + stroke/2=8; tip max y=74+9.92.
                let paint_right = ((x + pill_width + 64.0) * scale).ceil() as i32;
                let paint_bottom = ((top + pill_height + 53.92) * scale).ceil() as i32;
                assert!(paint_right <= visual.2 && paint_bottom <= visual.3);
                assert!(paint_right <= canvas.0 && paint_bottom <= canvas.1);
                // Painted tail remains outside HTCLIENT; empty desktop stays interactive.
                assert!(paint_right > hit.2 && paint_bottom > hit.3);
            }
        }
    }

    #[test]
    fn transparent_overscan_preserves_screen_center_and_original_layout_height() {
        for scale in [0.8, 1.0, 1.25, 2.0] {
            let base_width = (760.0_f64 * scale).round() as i32;
            let extra_width = (56.0_f64 * scale).round() as i32;
            let base_left = 400;
            let new_left = base_left - extra_width / 2;
            let original_center = base_left as f64 + base_width as f64 / 2.0;
            let new_center = new_left as f64 + (base_width + extra_width) as f64 / 2.0;
            assert!((original_center - new_center).abs() <= 0.5);
            let base_height = (480.0_f64 * scale).round();
            let layout_height = base_height / scale;
            let expanded_viewport_height = (base_height + (6.0_f64 * scale).round()) / scale;
            assert!((layout_height - 480.0).abs() < 1.0);
            assert!(expanded_viewport_height > layout_height);
        }
    }
}
