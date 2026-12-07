//! Ultra-lightweight native Win32 DWM Thumbnail multi-monitor pill mirroring.
//!
//! Instead of spawning extra WebView2 renderers (+70–150 MB RAM each), each secondary
//! monitor gets a tiny click-through native Win32 HWND backed by `DwmRegisterThumbnail`.
//! Windows DWM composites the live pill, including artwork and seasonal effects.
//! During interaction the secondary windows hold the last genuine compact WebView frame.

use std::collections::HashMap;
use crate::placement::{self, Edge, Placement};
use std::time::{Duration, Instant};
use std::sync::{
    atomic::{AtomicBool, AtomicU32, Ordering},
    Arc, Mutex,
};
use windows::core::w;
use windows::Win32::Foundation::{BOOL, HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{
    DwmExtendFrameIntoClientArea, DwmRegisterThumbnail, DwmUnregisterThumbnail,
    DwmUpdateThumbnailProperties, DWM_THUMBNAIL_PROPERTIES, DWM_TNP_OPACITY,
    DWM_TNP_RECTDESTINATION, DWM_TNP_RECTSOURCE, DWM_TNP_SOURCECLIENTAREAONLY, DWM_TNP_VISIBLE,
};
use windows::Win32::Graphics::Gdi::HBRUSH;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Controls::MARGINS;
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetClientRect, GetMessageW,
    KillTimer, PostThreadMessageW, RegisterClassW, SetTimer, SetWindowDisplayAffinity, SetWindowPos, ShowWindow,
    TranslateMessage, HICON, HTTRANSPARENT, HWND_TOPMOST, MSG, SWP_NOACTIVATE, SWP_SHOWWINDOW,
    SW_HIDE, SW_SHOWNOACTIVATE, WDA_EXCLUDEFROMCAPTURE, WDA_NONE, WM_APP, WM_ERASEBKGND, WM_NCHITTEST, WM_QUIT,
    WM_TIMER, WNDCLASSW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST, WS_EX_TRANSPARENT, WS_POPUP,
};

const WM_MIRROR_SYNC: u32 = WM_APP + 41;
const FOLD_SETTLE: Duration = Duration::from_millis(550);
const TIMER_FOLD: usize = 2;

#[derive(Clone, Debug, PartialEq)]
pub struct MirrorMonitor {
    pub name: String,
    pub left: i32,
    pub top: i32,
    pub width: i32,
    pub height: i32,
    pub scale: f64,
    pub hidden_by_fullscreen: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct MirrorState {
    pub enabled: bool,
    pub source_hwnd: isize,
    pub source_scale: f64,
    pub source_visual: Option<(i32, i32, i32, i32)>,
    pub source_hit: Option<(i32, i32, i32, i32)>,
    pub source_height: i32,
    pub source_layout_height: i32,
    pub anchor: String,
    pub(crate) placement: Option<Placement>,
    pub(crate) flush: bool,
    pub offset_x: i32,
    pub under_taskbar: bool,
    pub capture_visible: bool,
    pub active_visible: bool,
    pub expanded: bool,
    pub resume_after: Option<Instant>,
    pub zoom: f64,
    pub monitors: Vec<MirrorMonitor>,
}

impl Default for MirrorState {
    fn default() -> Self {
        Self {
            enabled: false,
            source_hwnd: 0,
            source_scale: 1.0,
            source_visual: None,
            source_hit: None,
            source_height: 0,
            source_layout_height: 0,
            anchor: "top".into(),
            placement: None,
            flush: false,
            offset_x: 0,
            under_taskbar: true,
            capture_visible: false,
            active_visible: false,
            expanded: false,
            resume_after: None,
            zoom: 1.0,
            monitors: Vec::new(),
        }
    }
}

static THREAD_ID: AtomicU32 = AtomicU32::new(0);
static DESIRED: std::sync::LazyLock<Mutex<MirrorState>> =
    std::sync::LazyLock::new(|| Mutex::new(MirrorState::default()));
static PLACED_HITS: std::sync::LazyLock<Mutex<HashMap<String, RECT>>> = std::sync::LazyLock::new(|| Mutex::new(HashMap::new()));

pub(crate) fn cursor_on_placed_mirror(name: &str, x: i32, y: i32) -> bool {
    PLACED_HITS.lock().unwrap().get(name)
        .is_some_and(|area| (area.left..area.right).contains(&x) && (area.top..area.bottom).contains(&y))
}

fn placed_mirror(
    screen: &placement::Screen, position: Placement, flush: bool, scale: f64, ratio: f64,
    visual: (i32, i32, i32, i32), hit: (i32, i32, i32, i32),
) -> Option<((i32, i32, i32, i32), RECT)> {
    let px = |v: i32| (f64::from(v) * ratio).round() as i32;
    let (w, h) = (px(hit.2 - hit.0), px(hit.3 - hit.1));
    let size = (f64::from(w) / scale, f64::from(h) / scale);
    let canvas = screen.resolve(position, flush, scale);
    let mut area = screen.work;
    if canvas.flush {
        match position.edge {
            Edge::Left => area.left = screen.bounds.left,
            Edge::Right => area.right = screen.bounds.right,
            Edge::Top => area.top = screen.bounds.top,
            Edge::Bottom => area.bottom = screen.bounds.bottom,
            Edge::Floating => (),
        }
    }
    if w <= 2 || h <= 2 || w > area.right - area.left || h > area.bottom - area.top {
        return None;
    }
    let target = canvas.landing(size, scale, false, 18.);
    let x = target.left.clamp(area.left, area.right - w);
    let y = target.top.clamp(area.top, area.bottom - h);
    let width = px(visual.2 - visual.0).clamp(1, area.right - area.left);
    let height = px(visual.3 - visual.1).clamp(1, area.bottom - area.top);
    let left = (x - px(hit.0 - visual.0)).clamp(area.left, area.right - width);
    let top = (y - px(hit.1 - visual.1)).clamp(area.top, area.bottom - height);
    let hit_left = left + px(hit.0 - visual.0);
    let hit_top = top + px(hit.1 - visual.1);
    Some(((left, top, width, height), RECT {
        left: hit_left, top: hit_top, right: hit_left + w, bottom: hit_top + h,
    }))
}

/// Computes the physical screen rectangle `(x, y, w, h)` for a mirrored pill on `target`,
/// scaling proportionally from `source_scale` to `target.scale` and respecting anchor/offset.
pub fn compute_mirror_rect(
    target_left: i32,
    target_top: i32,
    target_width: i32,
    target_height: i32,
    target_work_top: i32,
    target_work_bottom: i32,
    target_scale: f64,
    source_visual: (i32, i32, i32, i32),
    source_layout_height: i32,
    source_scale: f64,
    anchor: &str,
    offset_x: i32,
    under_taskbar: bool,
) -> Option<(i32, i32, i32, i32)> {
    let (sl, st, sr, sb) = source_visual;
    let src_w = sr - sl;
    let src_h = sb - st;
    if src_w <= 2 || src_h <= 2 || target_width <= 0 || target_height <= 0 {
        return None;
    }
    let src_s = if source_scale.is_finite() && source_scale > 0.2 {
        source_scale
    } else {
        1.0
    };
    let dst_s = if target_scale.is_finite() && target_scale > 0.2 {
        target_scale
    } else {
        1.0
    };
    let ratio = (dst_s / src_s).clamp(0.5, 2.5);
    let dst_w = ((src_w as f64 * ratio).round() as i32).clamp(1, target_width);
    let dst_h = ((src_h as f64 * ratio).round() as i32).clamp(1, target_height);
    let offset_px = (offset_x as f64 * dst_s).round() as i32;
    let centered_x = target_left + (target_width - dst_w) / 2 + offset_px;
    let desired_x = if anchor == "taskbar" { target_left + (12.0 * dst_s).round() as i32 + offset_px } else { centered_x };
    let x = desired_x.clamp(target_left, target_left + target_width - dst_w);
    let y = if anchor == "bottom" || anchor == "taskbar" {
        let bleed = if source_layout_height > 0 { ((sb - source_layout_height) as f64 * ratio).round() as i32 } else { 0 };
        (target_work_bottom + bleed - dst_h).clamp(target_top, target_top + target_height - dst_h)
    } else if under_taskbar {
        target_work_top.max(target_top)
    } else {
        target_top
    };
    Some((x, y, dst_w, dst_h))
}

struct MirrorSlot {
    hwnd: HWND,
    thumb: isize,
    source_hwnd: isize,
    capture_visible: bool,
    frozen: HWND,
    frozen_frame: Option<(Instant, (i32, i32, i32, i32))>,
    rect: Option<(i32, i32, i32, i32)>,
}

struct CompactFrame { at: Instant, bounds: (i32, i32, i32, i32), hit: (i32, i32, i32, i32), layout_height: i32, scale: f64, pixels: image::RgbaImage }
#[derive(PartialEq)]
struct CaptureGeometry {
    window: RECT,
    client: (i32, i32),
    visual: (i32, i32, i32, i32),
    hit: (i32, i32, i32, i32),
    layout_height: i32,
}

impl CaptureGeometry {
    fn read(hwnd: HWND) -> Option<Self> {
        use crate::win::WindowManager;
        let mut client = RECT::default();
        unsafe { GetClientRect(hwnd, &mut client) }.ok()?;
        if client.right <= 0 || client.bottom <= 0 { return None; }
        Some(Self {
            window: WindowManager::get_window_rect(hwnd)?,
            client: (client.right, client.bottom),
            visual: WindowManager::visual_bounds_snapshot()?,
            hit: WindowManager::hit_bounds()?,
            layout_height: WindowManager::base_canvas_height(),
        })
    }

    fn crop(&self, pixels: &image::RgbaImage) -> Option<image::RgbaImage> {
        let map = |p: i32, canvas: i32, extent: u32| {
            (f64::from(p) * f64::from(extent) / f64::from(canvas)).round() as u32
        };
        let x = |p| map(p, self.client.0, pixels.width());
        let y = |p| map(p, self.client.1, pixels.height());
        let (left, top, right, bottom) = self.visual;
        let (left, top, right, bottom) = (x(left), y(top), x(right).min(pixels.width()), y(bottom).min(pixels.height()));
        let (hit_left, hit_top, hit_right, hit_bottom) = self.hit;
        let (hit_left, hit_top, hit_right, hit_bottom) = (x(hit_left), y(hit_top), x(hit_right), y(hit_bottom));
        if right <= left || bottom <= top || hit_right <= hit_left || hit_bottom <= hit_top { return None; }
        let inset = (hit_right - hit_left) / 8;
        let middle = hit_top + (hit_bottom - hit_top) / 2;
        let body = [hit_left + inset, hit_right - inset - 1];
        if middle < top || middle >= bottom || body.iter().any(|&x| x < left || x >= right || pixels[(x, middle)][3] < 8) {
            return None;
        }
        // The body must end inside the crop. Isolated snowflakes can touch an edge.
        let band = ((hit_bottom - hit_top) / 6).max(1);
        let solid_edge = |x| (middle.saturating_sub(band).max(top)..(middle + band + 1).min(bottom))
            .all(|y| pixels[(x, y)][3] >= 64);
        if solid_edge(left) || solid_edge(right - 1) { return None; }
        Some(image::imageops::crop_imm(pixels, left, top, right - left, bottom - top).to_image())
    }
}

static FRAME: Mutex<Option<Arc<CompactFrame>>> = Mutex::new(None);
static LAST_CAPTURE: Mutex<Option<Instant>> = Mutex::new(None);
static CAPTURE_BUSY: AtomicBool = AtomicBool::new(false);
static WAKE_PENDING: AtomicBool = AtomicBool::new(false);

pub(crate) fn passive_frame_qa() -> bool {
    crate::win::WindowManager::passive_qa()
        && std::env::var("WOODS_QA_MIRROR_FRAME").as_deref() == Ok("1")
}

pub fn request_compact_frame(app: &tauri::AppHandle, hwnd: HWND) {
    use base64::Engine;
    use tauri::Manager;
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows_core_webview::w as webview_w;
    let enabled = DESIRED.lock().is_ok_and(|state| state.enabled && !state.monitors.is_empty());
    if !enabled && !passive_frame_qa() { return; }
    let Some(geometry) = CaptureGeometry::read(hwnd) else { return; };
    let scale = crate::win::WindowManager::scale_factor(hwnd);
    let Some(webview) = app.get_webview("main") else { return; };
    let source = hwnd.0 as isize;
    let now = Instant::now();
    {
        let mut last = LAST_CAPTURE.lock().unwrap_or_else(|e| e.into_inner());
        if last.is_some_and(|previous| now.duration_since(previous) < Duration::from_millis(900))
            || CAPTURE_BUSY.swap(true, Ordering::AcqRel) { return; }
        *last = Some(now);
    }
    if webview.with_webview(move |platform| unsafe {
        let start = || {
            let core = platform.controller().CoreWebView2().ok()?;
            let completed = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |result, response| {
                CAPTURE_BUSY.store(false, Ordering::Release);
                if result.is_err() { return Ok(()); }
                if response.len() > 16 * 1024 * 1024
                    || CaptureGeometry::read(HWND(source as _)).as_ref() != Some(&geometry)
                    || DESIRED.lock().is_ok_and(|state| state.expanded)
                {
                    return Ok(());
                }
                tauri::async_runtime::spawn_blocking(move || {
                    let Ok(result) = serde_json::from_str::<serde_json::Value>(&response) else { return; };
                    let Some(data) = result["data"].as_str() else { return; };
                    let Ok(png) = base64::engine::general_purpose::STANDARD.decode(data) else { return; };
                    let Ok(pixels) = image::load_from_memory_with_format(&png, image::ImageFormat::Png) else { return; };
                    let Some(pixels) = geometry.crop(&pixels.into_rgba8()) else { return; };
                    let frame = CompactFrame { at: now, bounds: geometry.visual, hit: geometry.hit, layout_height: geometry.layout_height, scale, pixels };
                    let mut latest = FRAME.lock().unwrap_or_else(|e| e.into_inner());
                    if latest.as_ref().is_none_or(|old| old.at < frame.at) {
                        *latest = Some(Arc::new(frame));
                        drop(latest);
                        wake_worker();
                    }
                });
                Ok(())
            }));
            // An explicit CDP clip uses page coordinates, which can diverge from
            // the client rectangle at non-default WebView zoom.
            core.CallDevToolsProtocolMethod(webview_w!("Page.captureScreenshot"),
                webview_w!(r#"{"format":"png","captureBeyondViewport":false}"#), &completed).ok()
        };
        if start().is_none() { CAPTURE_BUSY.store(false, Ordering::Release); }
    }).is_err() { CAPTURE_BUSY.store(false, Ordering::Release); }
}

pub(crate) fn frame_diagnostics() -> Option<serde_json::Value> {
    let frame = FRAME.lock().ok()?.clone()?;
    Some(serde_json::json!({
        "width": frame.pixels.width(), "height": frame.pixels.height(),
        "transparent": frame.pixels.pixels().filter(|pixel| pixel[3] == 0).count(),
        "opaque": frame.pixels.pixels().filter(|pixel| pixel[3] == 255).count(),
    }))
}

unsafe fn show_frozen(slot: &mut MirrorSlot, frame: &CompactFrame, rect: (i32, i32, i32, i32)) -> bool {
    if slot.frozen.0.is_null() {
        let Ok(instance) = GetModuleHandleW(None) else { return false; };
        let style = WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT;
        let Ok(hwnd) = CreateWindowExW(style, w!("WoodsIslandMirrorHost"), w!("Woods Island Mirror Snapshot"),
            WS_POPUP, 0, 0, 1, 1, None, None, instance, None) else { return false; };
        slot.frozen = hwnd;
        let _ = SetWindowDisplayAffinity(hwnd, if slot.capture_visible { WDA_NONE } else { WDA_EXCLUDEFROMCAPTURE });
    }
    if slot.frozen_frame != Some((frame.at, rect)) {
        let pixels = image::imageops::resize(&frame.pixels, rect.2 as u32, rect.3 as u32, image::imageops::FilterType::Triangle);
        let mut bgra = pixels.into_raw();
        for pixel in bgra.chunks_exact_mut(4) {
            let alpha = u16::from(pixel[3]);
            pixel.swap(0, 2);
            for channel in &mut pixel[0..3] { *channel = ((u16::from(*channel) * alpha + 127) / 255) as u8; }
        }
        crate::dock::present_layered(slot.frozen, rect.0, rect.1, rect.2, rect.3, &bgra);
        slot.frozen_frame = Some((frame.at, rect));
    }
    let _ = ShowWindow(slot.frozen, SW_SHOWNOACTIVATE);
    true
}

fn use_standby(expanded: bool, height: i32, scale: f64, zoom: f64) -> bool {
    expanded || height as f64 > 80. * scale.max(0.5) * zoom.max(0.5)
}

unsafe fn glass(hwnd: HWND, enabled: bool) {
    let edge = if enabled { -1 } else { 0 };
    let margins = MARGINS { cxLeftWidth: edge, cxRightWidth: edge, cyTopHeight: edge, cyBottomHeight: edge };
    let _ = DwmExtendFrameIntoClientArea(hwnd, &margins);
}

impl MirrorSlot {
    unsafe fn hide(&self) {
        let _ = ShowWindow(self.hwnd, SW_HIDE);
        if !self.frozen.0.is_null() { let _ = ShowWindow(self.frozen, SW_HIDE); }
    }

    unsafe fn destroy(self) {
        if !self.frozen.0.is_null() { let _ = DestroyWindow(self.frozen); }
        if self.thumb != 0 {
            let _ = DwmUnregisterThumbnail(self.thumb);
        }
        if !self.hwnd.0.is_null() {
            let _ = DestroyWindow(self.hwnd);
        }
    }
}

unsafe extern "system" fn mirror_wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match msg {
        WM_ERASEBKGND => LRESULT(1),
        WM_NCHITTEST => LRESULT(HTTRANSPARENT as isize),
        WM_TIMER if wparam.0 == TIMER_FOLD => {
            let _ = KillTimer(hwnd, TIMER_FOLD);
            wake_worker();
            LRESULT(0)
        }
        _ => DefWindowProcW(hwnd, msg, wparam, lparam),
    }
}

unsafe fn create_mirror_window(
    source_hwnd: HWND,
    capture_visible: bool,
) -> Option<MirrorSlot> {
    let hinstance = GetModuleHandleW(None).ok()?;
    let ex_style = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT;
    let hwnd = CreateWindowExW(
        ex_style,
        w!("WoodsIslandMirrorHost"),
        w!("Woods Island Mirror"),
        WS_POPUP,
        0,
        0,
        1,
        1,
        None,
        None,
        hinstance,
        None,
    )
    .ok()?;
    // Full glass sheet enables true per-pixel alpha compositing for DWM thumbnails.
    glass(hwnd, true);
    let affinity = if capture_visible {
        WDA_NONE
    } else {
        WDA_EXCLUDEFROMCAPTURE
    };
    let _ = SetWindowDisplayAffinity(hwnd, affinity);
    let thumb = match DwmRegisterThumbnail(hwnd, source_hwnd) {
        Ok(t) => t,
        Err(_) => {
            let _ = DestroyWindow(hwnd);
            return None;
        }
    };
    Some(MirrorSlot {
        hwnd,
        thumb,
        source_hwnd: source_hwnd.0 as isize,
        capture_visible,
        frozen: HWND::default(),
        frozen_frame: None,
        rect: None,
    })
}

unsafe fn apply_state(slots: &mut HashMap<String, MirrorSlot>, state: &MirrorState) {
    let show_any = state.enabled
        && state.active_visible
        && state.source_hwnd != 0
        && state.source_visual.is_some()
        && !state.monitors.is_empty();

    if !show_any {
        PLACED_HITS.lock().unwrap().clear();
        if !state.enabled || state.monitors.is_empty() {
            for (_, slot) in slots.drain() {
                slot.destroy();
            }
        } else {
            for slot in slots.values() {
                slot.hide();
            }
        }
        return;
    }

    let source_visual = state.source_visual.unwrap();
    let remaining = state.resume_after.map(|until| until.saturating_duration_since(Instant::now())).filter(|delay| !delay.is_zero());
    let vertical = matches!(state.anchor.as_str(), "left" | "right");
    let thickness = if vertical { state.source_hit.map_or(0, |hit| hit.2 - hit.0) } else { state.source_height };
    let standby = remaining.is_some() || if vertical {
        state.expanded || f64::from(thickness) > 128.0 * state.source_scale * state.zoom
    } else {
        use_standby(state.expanded, thickness, state.source_scale, state.zoom)
    };
    let snapshot = if standby { FRAME.lock().unwrap_or_else(|e| e.into_inner()).clone() } else { None };
    let (source_shape, source_height, source_scale) = snapshot.as_ref().map_or(
        (source_visual, state.source_layout_height, state.source_scale),
        |frame| (frame.bounds, frame.layout_height, frame.scale),
    );
    let src_hwnd = HWND(state.source_hwnd as _);
    let mut placed_hits = HashMap::new();

    // Drop mirrors for monitors that are no longer secondary (active monitor moved or unplugged).
    let wanted_names: std::collections::HashSet<&str> =
        state.monitors.iter().map(|m| m.name.as_str()).collect();
    let stale: Vec<String> = slots
        .keys()
        .filter(|k| !wanted_names.contains(k.as_str()))
        .cloned()
        .collect();
    for key in stale {
        if let Some(slot) = slots.remove(&key) {
            slot.destroy();
        }
    }

    for mon in &state.monitors {
        if mon.hidden_by_fullscreen {
            if let Some(slot) = slots.get(&mon.name) {
                slot.hide();
            }
            continue;
        }
        let screen = placement::Screen::from_bounds(mon.left, mon.top, mon.width, mon.height, mon.scale);
        let area = screen.work;
        let mut placed_hit = None;
        let destination = if let Some(placement) = state.placement {
            let hit = snapshot.as_ref().map(|frame| frame.hit).or(state.source_hit);
            let ratio = (mon.scale / source_scale.max(0.2)).clamp(0.5, 2.5);
            hit.and_then(|hit| placed_mirror(&screen, placement, state.flush, mon.scale * state.zoom, ratio, source_shape, hit))
                .map(|(rect, hit)| { placed_hit = Some(hit); rect })
        } else { compute_mirror_rect(
            mon.left,
            mon.top,
            mon.width,
            mon.height,
            area.top,
            area.bottom,
            mon.scale,
            source_shape,
            source_height,
            source_scale,
            &state.anchor,
            state.offset_x,
            state.under_taskbar,
        ) };
        let Some((x, y, dst_w, dst_h)) = destination else {
            if let Some(slot) = slots.get(&mon.name) {
                slot.hide();
            }
            continue;
        };

        let needs_recreate = slots
            .get(&mon.name)
            .is_some_and(|s| s.source_hwnd != state.source_hwnd);
        if needs_recreate {
            if let Some(old) = slots.remove(&mon.name) {
                old.destroy();
            }
        }
        if !slots.contains_key(&mon.name) {
            if let Some(slot) = create_mirror_window(src_hwnd, state.capture_visible) {
                slots.insert(mon.name.clone(), slot);
            } else {
                continue;
            }
        }
        let Some(slot) = slots.get_mut(&mon.name) else {
            continue;
        };
        if slot.capture_visible != state.capture_visible {
            let affinity = if state.capture_visible {
                WDA_NONE
            } else {
                WDA_EXCLUDEFROMCAPTURE
            };
            let _ = SetWindowDisplayAffinity(slot.hwnd, affinity);
            if !slot.frozen.0.is_null() { let _ = SetWindowDisplayAffinity(slot.frozen, affinity); }
            slot.capture_visible = state.capture_visible;
        }
        let next_rect = (x, y, dst_w, dst_h);
        if let Some(delay) = remaining {
            SetTimer(slot.hwnd, TIMER_FOLD, delay.as_millis().max(1) as u32, None);
        } else {
            let _ = KillTimer(slot.hwnd, TIMER_FOLD);
        }
        if standby {
            if snapshot.as_ref().is_some_and(|frame| show_frozen(slot, frame, next_rect)) {
                let _ = ShowWindow(slot.hwnd, SW_HIDE);
                if let Some(hit) = placed_hit { placed_hits.insert(mon.name.clone(), hit); }
            } else { slot.hide(); }
            continue;
        }
        if slot.rect != Some(next_rect) {
            let _ = SetWindowPos(slot.hwnd, HWND_TOPMOST, x, y, dst_w, dst_h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
            slot.rect = Some(next_rect);
        } else {
            let _ = ShowWindow(slot.hwnd, SW_SHOWNOACTIVATE);
        }
        let props = DWM_THUMBNAIL_PROPERTIES {
            dwFlags: DWM_TNP_RECTDESTINATION
                | DWM_TNP_RECTSOURCE
                | DWM_TNP_VISIBLE
                | DWM_TNP_OPACITY
                | DWM_TNP_SOURCECLIENTAREAONLY,
            rcDestination: RECT {
                left: 0,
                top: 0,
                right: dst_w,
                bottom: dst_h,
            },
            rcSource: RECT {
                left: source_visual.0,
                top: source_visual.1,
                right: source_visual.2,
                bottom: source_visual.3,
            },
            opacity: 255,
            fVisible: BOOL(1),
            fSourceClientAreaOnly: BOOL(1),
        };
        let _ = DwmUpdateThumbnailProperties(slot.thumb, &props);
        if let Some(hit) = placed_hit { placed_hits.insert(mon.name.clone(), hit); }
        if !slot.frozen.0.is_null() { let _ = ShowWindow(slot.frozen, SW_HIDE); }
    }
    *PLACED_HITS.lock().unwrap() = placed_hits;
}

fn wake_worker() {
    let tid = THREAD_ID.load(Ordering::Acquire);
    if tid != 0 && !WAKE_PENDING.swap(true, Ordering::AcqRel) {
        unsafe {
            if PostThreadMessageW(tid, WM_MIRROR_SYNC, WPARAM(0), LPARAM(0)).is_err() {
                WAKE_PENDING.store(false, Ordering::Release);
            }
        }
    }
}

pub fn start() {
    if crate::win::WindowManager::passive_qa() && !passive_frame_qa() {
        return;
    }
    if THREAD_ID.load(Ordering::Acquire) != 0 {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("woods-mirror".into())
        .spawn(|| unsafe {
            let hinstance = match GetModuleHandleW(None) {
                Ok(h) => h,
                Err(_) => return,
            };
            let wc = WNDCLASSW {
                lpfnWndProc: Some(mirror_wnd_proc),
                hInstance: hinstance.into(),
                lpszClassName: w!("WoodsIslandMirrorHost"),
                hbrBackground: HBRUSH(std::ptr::null_mut()),
                hIcon: HICON(std::ptr::null_mut()),
                ..Default::default()
            };
            let _ = RegisterClassW(&wc);
            let tid = GetCurrentThreadId();
            THREAD_ID.store(tid, Ordering::Release);

            let mut slots: HashMap<String, MirrorSlot> = HashMap::new();
            let mut msg = MSG::default();
            // Sync initial state if already populated.
            let initial = DESIRED.lock().unwrap_or_else(|e| e.into_inner()).clone();
            apply_state(&mut slots, &initial);

            while GetMessageW(&mut msg, HWND(std::ptr::null_mut()), 0, 0).as_bool() {
                if msg.message == WM_MIRROR_SYNC {
                    WAKE_PENDING.store(false, Ordering::Release);
                    let next = DESIRED.lock().unwrap_or_else(|e| e.into_inner()).clone();
                    apply_state(&mut slots, &next);
                } else {
                    let _ = TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            }
            for (_, slot) in slots.drain() {
                slot.destroy();
            }
            THREAD_ID.store(0, Ordering::Release);
        });
}

fn resume_deadline(was_expanded: bool, expanded: bool, deadline: Option<Instant>, now: Instant) -> Option<Instant> {
    if expanded { None }
    else if was_expanded { Some(now + FOLD_SETTLE) }
    else { deadline.filter(|until| *until > now) }
}

pub fn sync(mut next: MirrorState) {
    if !next.enabled && !passive_frame_qa() {
        *FRAME.lock().unwrap_or_else(|e| e.into_inner()) = None;
        *LAST_CAPTURE.lock().unwrap_or_else(|e| e.into_inner()) = None;
    }
    let changed = {
        let mut guard = DESIRED.lock().unwrap_or_else(|e| e.into_inner());
        if next.enabled {
            next.resume_after = resume_deadline(guard.expanded, next.expanded, guard.resume_after, Instant::now());
        }
        if *guard == next {
            false
        } else {
            *guard = next;
            true
        }
    };
    if changed {
        wake_worker();
    }
}

pub fn notify_bounds(visual: Option<(i32, i32, i32, i32)>, hit: Option<(i32, i32, i32, i32)>) {
    let height = hit.map_or(0, |hit| hit.3 - hit.1);
    let changed = {
        let mut guard = DESIRED.lock().unwrap_or_else(|e| e.into_inner());
        if !guard.enabled || (guard.source_visual == visual && guard.source_hit == hit) {
            false
        } else {
            guard.source_visual = visual;
            guard.source_hit = hit;
            guard.source_height = height;
            true
        }
    };
    if changed {
        wake_worker();
    }
}

pub fn set_active_visible(visible: bool, expanded: bool) {
    let changed = {
        let mut guard = DESIRED.lock().unwrap_or_else(|e| e.into_inner());
        if !guard.enabled || (guard.active_visible == visible && guard.expanded == expanded) {
            false
        } else {
            guard.active_visible = visible;
            guard.resume_after = resume_deadline(guard.expanded, expanded, guard.resume_after, Instant::now());
            guard.expanded = expanded;
            true
        }
    };
    if changed {
        wake_worker();
    }
}

pub fn shutdown() {
    let tid = THREAD_ID.swap(0, Ordering::AcqRel);
    if tid != 0 {
        unsafe {
            let _ = PostThreadMessageW(tid, WM_QUIT, WPARAM(0), LPARAM(0));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compact_capture_preserves_both_edges_at_fractional_zoom() {
        let geometry = CaptureGeometry {
            window: RECT { left: -900, top: 0, right: 300, bottom: 600 },
            client: (1200, 600),
            visual: (350, 0, 850, 120),
            hit: (380, 10, 820, 50),
            layout_height: 600,
        };
        // The renderer surface can be in CSS pixels while the HWND uses physical pixels.
        let mut surface = image::RgbaImage::new(960, 480);
        let body = image::Rgba([18, 18, 22, 255]);
        for y in 8..40 {
            for x in 304..656 {
                surface.put_pixel(x, y, body);
            }
        }
        surface.put_pixel(679, 70, image::Rgba([255, 255, 255, 255]));
        let cropped = geometry.crop(&surface).unwrap();
        assert_eq!(cropped.dimensions(), (400, 96));
        assert_eq!(cropped[(375, 24)], body);
        assert_eq!(cropped[(399, 24)][3], 0);
        assert_eq!(cropped[(399, 70)][3], 255);

        for y in 8..40 {
            for x in 570..656 {
                surface.put_pixel(x, y, image::Rgba([0; 4]));
            }
        }
        assert!(geometry.crop(&surface).is_none(), "reject a buffer with a missing right side");

        for y in 8..40 {
            for x in 304..700 {
                surface.put_pixel(x, y, body);
            }
        }
        assert!(geometry.crop(&surface).is_none(), "reject a crop running through the body");
    }

    #[test]
    fn expanded_and_closing_sources_use_standby_until_the_source_is_compact() {
        assert!(use_standby(true, 34, 1., 1.));
        assert!(use_standby(false, 180, 1.5, 1.));
        assert!(!use_standby(false, 90, 1.5, 1.));
        let now = Instant::now();
        let closing = resume_deadline(true, false, None, now);
        assert_eq!(closing, Some(now + FOLD_SETTLE));
        assert_eq!(resume_deadline(false, false, closing, now + Duration::from_millis(20)), closing);
        assert_eq!(resume_deadline(false, true, closing, now), None);
    }

    #[test]
    fn mirror_rect_scales_across_mixed_dpi_and_negative_origin() {
        // Source pill 300x50 on 150% DPI monitor -> mirrored onto 100% DPI left monitor at x=-1920
        let rect = compute_mirror_rect(
            -1920,
            0,
            1920,
            1080,
            0,
            1080,
            1.0,
            (230, 0, 530, 50),
            0,
            1.5,
            "top",
            0,
            true,
        )
        .unwrap();
        assert_eq!(rect, (-1060, 0, 200, 33));
    }

    #[test]
    fn mirror_rect_respects_bottom_anchor_and_offset() {
        let rect = compute_mirror_rect(
            1920,
            0,
            2560,
            1440,
            0,
            1392,
            1.0,
            (100, 0, 340, 48),
            0,
            1.0,
            "bottom",
            100,
            false,
        )
        .unwrap();
        assert_eq!(rect, (1920 + (2560 - 240) / 2 + 100, 1392 - 48, 240, 48));
    }
}
