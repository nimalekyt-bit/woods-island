//! Native Win32 layered Side Dock (zero WebView2, ~2–4 MB RAM, ~0% idle CPU).
//!
//! Renders a sleek Woods Island obsidian glass vertical capsule (`#08080c` + `#8ea2ff`
//! hover ring) strictly clamped to the left or right edge of its own monitor (never
//! bleeding onto adjacent displays), with uniform rounded app icons, proper hand/arrow
//! cursor (`WM_SETCURSOR`), and a crisp Woods obsidian hover tooltip with the app name.

use base64::Engine;
use image::{imageops::FilterType, RgbaImage};
use serde_json::Value;
use std::sync::{
    atomic::{AtomicU32, Ordering},
    Arc, Mutex,
};
use std::time::Instant;
use windows::core::w;
use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, SIZE, WPARAM};
use windows::Win32::Graphics::Gdi::{
    CreateCompatibleDC, CreateDIBSection, CreateFontW, DeleteDC, DeleteObject, DrawTextW,
    SelectObject, SetBkMode, SetTextColor, AC_SRC_ALPHA, AC_SRC_OVER, BITMAPINFO,
    BITMAPINFOHEADER, BI_RGB, BLENDFUNCTION, CLEARTYPE_QUALITY, CLIP_DEFAULT_PRECIS,
    DEFAULT_CHARSET, DEFAULT_PITCH, DIB_RGB_COLORS, DT_CALCRECT, DT_CENTER, DT_NOPREFIX,
    DT_SINGLELINE, DT_VCENTER, FF_DONTCARE, FW_MEDIUM, HBRUSH, HGDIOBJ, OUT_DEFAULT_PRECIS,
    TRANSPARENT,
};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::WindowsAndMessaging::{
    CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetCursorPos, GetMessageW,
    KillTimer, LoadCursorW, PostThreadMessageW, RegisterClassW, SetCursor, SetTimer,
    SetWindowDisplayAffinity, SetWindowPos, ShowWindow, TranslateMessage, UpdateLayeredWindow,
    HICON, HWND_TOPMOST, IDC_ARROW, IDC_HAND, MSG, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    SW_HIDE, SW_SHOWNOACTIVATE, ULW_ALPHA, WDA_EXCLUDEFROMCAPTURE, WDA_NONE, WM_APP,
    WM_LBUTTONDOWN, WM_LBUTTONUP, WM_MOUSEMOVE, WM_QUIT, WM_RBUTTONUP, WM_SETCURSOR, WM_TIMER,
    WNDCLASSW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST,
    WS_EX_TRANSPARENT, WS_POPUP,
};

const WM_DOCK_SYNC: u32 = WM_APP + 52;
const TIMER_ANIM: usize = 1;
const TIMER_EDGE_POLL: usize = 2;
const MAX_DOCK_ITEMS: usize = 10;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DockSide {
    Left,
    Right,
}

impl DockSide {
    pub fn parse(raw: &str) -> Self {
        if raw.trim().eq_ignore_ascii_case("left") {
            Self::Left
        } else {
            Self::Right
        }
    }

    fn opposite(self) -> Self {
        match self { Self::Left => Self::Right, Self::Right => Self::Left }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct DockAppItem {
    pub id: String,
    pub name: String,
    pub path: String,
    pub icon_data_url: Option<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct DockConfig {
    pub enabled: bool,
    pub side: DockSide,
    pub mon_left: i32,
    pub mon_top: i32,
    pub mon_width: i32,
    pub mon_height: i32,
    pub scale: f64,
    pub capture_visible: bool,
    pub fullscreen_hidden: bool,
    pub island_hwnd: isize,
    pub empty_label: String,
    pub items: Vec<DockAppItem>,
}

impl Default for DockConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            side: DockSide::Right,
            mon_left: 0,
            mon_top: 0,
            mon_width: 1920,
            mon_height: 1080,
            scale: 1.0,
            capture_visible: false,
            fullscreen_hidden: false,
            island_hwnd: 0,
            empty_label: "Лаунчер".into(),
            items: Vec::new(),
        }
    }
}

static THREAD_ID: AtomicU32 = AtomicU32::new(0);
static DESIRED: std::sync::LazyLock<Mutex<DockConfig>> =
    std::sync::LazyLock::new(|| Mutex::new(DockConfig::default()));
static OPEN_LAUNCHER_CB: std::sync::LazyLock<Mutex<Option<Arc<dyn Fn() + Send + Sync>>>> =
    std::sync::LazyLock::new(|| Mutex::new(None));

struct CachedItem {
    item: DockAppItem,
    icon_normal: Option<RgbaImage>,
    icon_hover: Option<RgbaImage>,
}

/// Applies an anti-aliased Woods squircle/rounded-square alpha mask so square app icons
/// look uniformly sleek inside the obsidian dock.
fn apply_rounded_icon_mask(mut img: RgbaImage) -> RgbaImage {
    let w = img.width() as f32;
    let h = img.height() as f32;
    let cx = w * 0.5;
    let cy = h * 0.5;
    let hx = w * 0.5;
    let hy = h * 0.5;
    let rad = (w.min(h) * 0.25).max(3.0);
    for y in 0..img.height() {
        for x in 0..img.width() {
            let d = sdf_round_rect(x as f32 + 0.5, y as f32 + 0.5, cx, cy, hx, hy, rad);
            if d > -0.6 {
                let mask = 1.0 - smoothstep(-0.6, 0.6, d);
                let p = img.get_pixel_mut(x, y);
                p[3] = ((p[3] as f32) * mask).round() as u8;
            }
        }
    }
    img
}

fn decode_icon(data_url: Option<&str>, px: u32) -> Option<RgbaImage> {
    let raw = data_url?.split_once("base64,")?.1;
    let bytes = base64::engine::general_purpose::STANDARD.decode(raw).ok()?;
    let img = image::load_from_memory(&bytes).ok()?.into_rgba8();
    let resized = image::imageops::resize(&img, px, px, FilterType::Lanczos3);
    Some(apply_rounded_icon_mask(resized))
}

/// Computes dock geometry `(canvas_w, canvas_h, capsule_x, capsule_y, capsule_w, capsule_h, slot_stride)` in physical px.
pub fn dock_layout(item_count: usize, scale: f64) -> (i32, i32, i32, i32, i32, i32, i32) {
    let s = scale.clamp(1.0, 3.0);
    let count = item_count.clamp(1, MAX_DOCK_ITEMS) as i32;
    let shadow = (12.0 * s).round() as i32;
    let edge_gap = (6.0 * s).round() as i32;
    let cap_w = (54.0 * s).round() as i32;
    let pad_y = (8.0 * s).round() as i32;
    let stride = (44.0 * s).round() as i32;
    let cap_h = pad_y * 2 + count * stride;
    let canvas_w = cap_w + shadow + edge_gap;
    let canvas_h = cap_h + shadow * 2;
    (canvas_w, canvas_h, shadow, shadow, cap_w, cap_h, stride)
}

/// Keep the handle and the opened dock centered on the same point. Reserve the
/// entire opened height when finding a slot so the handle never promises a blocked dock.
fn dock_center(top: i32, bottom: i32, height: i32, avoid: Option<(i32, i32)>, gap: i32, center: i32) -> Option<i32> {
    let fit = |start, end| {
        let min = start + height / 2;
        let max = end - (height - height / 2);
        (min <= max).then(|| center.clamp(min, max))
    };
    let Some((y1, y2)) = avoid.filter(|(y1, y2)| *y1 < bottom && *y2 > top) else {
        return fit(top, bottom);
    };
    [fit(top, y1 - gap), fit(y2 + gap, bottom)].into_iter().flatten()
        .min_by_key(|candidate| (candidate - center).abs())
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct DockPosition {
    side: DockSide,
    center: i32,
}

fn dock_position(
    cfg: &DockConfig,
    item_count: usize,
    island: Option<RECT>,
    open_slot: Option<DockPosition>,
) -> Option<DockPosition> {
    let (width, height, ..) = dock_layout(item_count, cfg.scale);
    let gap = (12.0 * cfg.scale).round() as i32;
    let right = cfg.mon_left + cfg.mon_width;
    let first_side = open_slot.map_or(cfg.side, |slot| slot.side);
    [first_side, first_side.opposite()].into_iter().find_map(|side| {
        let range = match side {
            DockSide::Left => (cfg.mon_left, cfg.mon_left + width),
            DockSide::Right => (right - width, right),
        };
        let avoid = island.filter(|pill| pill.left - gap < range.1 && pill.right + gap > range.0)
            .map(|pill| (pill.top, pill.bottom));
        let center = open_slot.filter(|slot| slot.side == side)
            .map_or(cfg.mon_top + cfg.mon_height / 2, |slot| slot.center);
        dock_center(cfg.mon_top, cfg.mon_top + cfg.mon_height, height, avoid, gap, center)
            .map(|center| DockPosition { side, center })
    })
}

/// Maps a local pixel `(lx, ly)` inside the open dock canvas to an item index.
pub fn hit_test_slot(
    lx: i32,
    ly: i32,
    item_count: usize,
    scale: f64,
    side: DockSide,
) -> Option<usize> {
    if item_count == 0 {
        return None;
    }
    let s = scale.clamp(1.0, 3.0);
    let (canvas_w, _, shadow, cy, cw, ch, stride) = dock_layout(item_count, scale);
    let edge_gap = (6.0 * s).round() as i32;
    let cx = match side {
        DockSide::Right => shadow,
        DockSide::Left => edge_gap,
    };
    let _ = canvas_w;
    if lx < cx || lx >= cx + cw || ly < cy || ly >= cy + ch {
        return None;
    }
    let pad_y = ((8.0 * s).round() as i32).max(1);
    let rel = ly - (cy + pad_y);
    if rel < 0 {
        return None;
    }
    let idx = (rel / stride.max(1)) as usize;
    (idx < item_count.min(MAX_DOCK_ITEMS)).then_some(idx)
}

#[inline]
fn sdf_round_rect(px: f32, py: f32, cx: f32, cy: f32, hx: f32, hy: f32, r: f32) -> f32 {
    let qx = (px - cx).abs() - (hx - r);
    let qy = (py - cy).abs() - (hy - r);
    let ox = qx.max(0.0);
    let oy = qy.max(0.0);
    (ox * ox + oy * oy).sqrt() + qx.max(qy).min(0.0) - r
}

#[inline]
fn smoothstep(edge0: f32, edge1: f32, x: f32) -> f32 {
    let t = ((x - edge0) / (edge1 - edge0)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

#[inline]
fn blend_over(dst: &mut [u8], r: f32, g: f32, b: f32, a: f32) {
    if a <= 0.001 {
        return;
    }
    let a = a.clamp(0.0, 1.0);
    let inv = 1.0 - a;
    let db = dst[0] as f32 / 255.0;
    let dg = dst[1] as f32 / 255.0;
    let dr = dst[2] as f32 / 255.0;
    let da = dst[3] as f32 / 255.0;
    let ob = b * a + db * inv;
    let og = g * a + dg * inv;
    let or = r * a + dr * inv;
    let oa = a + da * inv;
    dst[0] = (ob.clamp(0.0, 1.0) * 255.0).round() as u8;
    dst[1] = (og.clamp(0.0, 1.0) * 255.0).round() as u8;
    dst[2] = (or.clamp(0.0, 1.0) * 255.0).round() as u8;
    dst[3] = (oa.clamp(0.0, 1.0) * 255.0).round() as u8;
}

fn blit_icon(buf: &mut [u8], buf_w: i32, buf_h: i32, img: &RgbaImage, ox: i32, oy: i32, opacity: f32) {
    let iw = img.width() as i32;
    let ih = img.height() as i32;
    for y in 0..ih {
        let dy = oy + y;
        if dy < 0 || dy >= buf_h {
            continue;
        }
        for x in 0..iw {
            let dx = ox + x;
            if dx < 0 || dx >= buf_w {
                continue;
            }
            let p = img.get_pixel(x as u32, y as u32);
            let a = (p[3] as f32 / 255.0) * opacity;
            if a <= 0.002 {
                continue;
            }
            let idx = ((dy * buf_w + dx) * 4) as usize;
            blend_over(
                &mut buf[idx..idx + 4],
                p[0] as f32 / 255.0,
                p[1] as f32 / 255.0,
                p[2] as f32 / 255.0,
                a,
            );
        }
    }
}

/// Renders either the resting edge handle (`progress < 0.02`) or the full
/// anti-aliased Woods Island obsidian capsule sliding purely INSIDE the monitor bounds.
fn render_dock_frame(
    items: &[CachedItem],
    scale: f64,
    side: DockSide,
    progress: f32,
    hovered: Option<usize>,
    pressed: Option<usize>,
    activated: Option<(usize, f32)>,
) -> (i32, i32, Vec<u8>) {
    let s = scale.clamp(1.0, 3.0) as f32;
    if progress < 0.02 {
        let w = (8.0 * s).round() as i32;
        let h = (68.0 * s).round() as i32;
        let mut buf = vec![0u8; (w * h * 4) as usize];
        let pill_w = 5.0 * s;
        let pill_h = 56.0 * s;
        let cx = if side == DockSide::Right { w as f32 - pill_w * 0.5 } else { pill_w * 0.5 };
        let cy = h as f32 * 0.5;
        let r = 2.5 * s;
        for y in 0..h {
            for x in 0..w {
                let d = sdf_round_rect(x as f32 + 0.5, y as f32 + 0.5, cx, cy, pill_w * 0.5, pill_h * 0.5, r);
                let idx = ((y * w + x) * 4) as usize;
                if d < 2.0 * s {
                    let sh = (1.0 - smoothstep(0.0, 2.0 * s, d)) * 0.32;
                    blend_over(&mut buf[idx..idx + 4], 0.0, 0.0, 0.0, sh);
                }
                if d < 0.75 {
                    let fill_a = (1.0 - smoothstep(-0.6, 0.6, d)) * 0.90;
                    blend_over(&mut buf[idx..idx + 4], 0.045, 0.045, 0.06, fill_a);
                    let d_accent = sdf_round_rect(x as f32 + 0.5, y as f32 + 0.5, cx, cy, 1.1 * s, 15.0 * s, 1.0 * s);
                    if d_accent < 0.75 {
                        let gl = (1.0 - smoothstep(-0.5, 0.6, d_accent)) * 0.78;
                        blend_over(&mut buf[idx..idx + 4], 0.557, 0.635, 1.0, gl);
                    }
                }
            }
        }
        return (w, h, buf);
    }

    let (canvas_w, canvas_h, shadow, cap_y, cap_w, cap_h, stride) = dock_layout(items.len(), scale);
    let edge_gap = (6.0 * s).round() as i32;
    let base_cap_x = match side {
        DockSide::Right => shadow,
        DockSide::Left => edge_gap,
    };
    // Slide capsule strictly INSIDE the canvas so the HWND never crosses onto an adjacent monitor!
    let slide_px = (1.0 - progress) * (cap_w as f32 + edge_gap as f32);
    let cap_x_f = match side {
        DockSide::Right => base_cap_x as f32 + slide_px,
        DockSide::Left => base_cap_x as f32 - slide_px,
    };

    let mut buf = vec![0u8; (canvas_w * canvas_h * 4) as usize];
    let cx = cap_x_f + cap_w as f32 * 0.5;
    let cy = cap_y as f32 + cap_h as f32 * 0.5;
    let hx = cap_w as f32 * 0.5;
    let hy = cap_h as f32 * 0.5;
    let rad = (17.0 * s).min(hx).min(hy);
    let shadow_r = 11.0 * s;
    let alpha_mul = smoothstep(0.0, 0.35, progress);

    for y in 0..canvas_h {
        let fy = y as f32 + 0.5;
        let grad_t = ((fy - cap_y as f32) / cap_h.max(1) as f32).clamp(0.0, 1.0);
        for x in 0..canvas_w {
            let fx = x as f32 + 0.5;
            let d = sdf_round_rect(fx, fy, cx, cy, hx, hy, rad);
            let idx = ((y * canvas_w + x) * 4) as usize;
            if d > 0.0 && d < shadow_r {
                let t = 1.0 - d / shadow_r;
                let sa = t * t * 0.36 * alpha_mul;
                blend_over(&mut buf[idx..idx + 4], 0.0, 0.0, 0.0, sa);
            }
            if d < 0.8 {
                let cov = (1.0 - smoothstep(-0.6, 0.6, d)) * alpha_mul;
                let base_r = 0.066 * (1.0 - grad_t) + 0.024 * grad_t;
                let base_g = 0.066 * (1.0 - grad_t) + 0.024 * grad_t;
                let base_b = 0.090 * (1.0 - grad_t) + 0.036 * grad_t;
                blend_over(&mut buf[idx..idx + 4], base_r, base_g, base_b, cov * 0.94);
                let border_band = 1.0 - smoothstep(0.0, 1.15 * s.max(1.0), (d + 0.65 * s).abs());
                if border_band > 0.01 {
                    blend_over(&mut buf[idx..idx + 4], 1.0, 1.0, 1.0, border_band * 0.13 * cov);
                }
            }
        }
    }

    let pad_y = (8.0 * s).round() as i32;
    let tile_half = 18.5 * s;
    let tile_rad = 11.0 * s;

    if items.is_empty() {
        let tcx = cx;
        let tcy = (cap_y + pad_y + stride / 2) as f32;
        let is_hov = hovered == Some(0);
        let y0 = (tcy - tile_half - 2.0).max(0.0) as i32;
        let y1 = (tcy + tile_half + 2.0).min(canvas_h as f32) as i32;
        let x0 = (tcx - tile_half - 2.0).max(0.0) as i32;
        let x1 = (tcx + tile_half + 2.0).min(canvas_w as f32) as i32;
        for y in y0..y1 {
            for x in x0..x1 {
                let d = sdf_round_rect(x as f32 + 0.5, y as f32 + 0.5, tcx, tcy, tile_half, tile_half, tile_rad);
                let idx = ((y * canvas_w + x) * 4) as usize;
                if d < 0.7 {
                    let cov = (1.0 - smoothstep(-0.6, 0.6, d)) * alpha_mul;
                    blend_over(&mut buf[idx..idx + 4], 0.557, 0.635, 1.0, cov * if is_hov { 0.24 } else { 0.10 });
                }
                let dx = (x as f32 + 0.5 - tcx).abs();
                let dy = (y as f32 + 0.5 - tcy).abs();
                if (dx < 1.1 * s && dy < 7.0 * s) || (dy < 1.1 * s && dx < 7.0 * s) {
                    blend_over(&mut buf[idx..idx + 4], 0.78, 0.84, 1.0, 0.85 * alpha_mul);
                }
            }
        }
        return (canvas_w, canvas_h, buf);
    }

    for (i, cached) in items.iter().take(MAX_DOCK_ITEMS).enumerate() {
        let reveal = smoothstep((i as f32 * 0.035).min(0.32), 0.96, progress);
        let tcx = cx;
        let tcy = (cap_y + pad_y + (i as i32) * stride + stride / 2) as f32 + (1.0 - reveal) * 7.0 * s;
        let is_hov = hovered == Some(i);
        let is_prs = pressed == Some(i);
        let pulse = activated.filter(|(index, _)| *index == i).map(|(_, progress)| progress);

        if is_hov || is_prs || pulse.is_some() || cached.icon_normal.is_none() {
            let y0 = (tcy - tile_half - 3.0).max(0.0) as i32;
            let y1 = (tcy + tile_half + 3.0).min(canvas_h as f32) as i32;
            let x0 = (tcx - tile_half - 3.0).max(0.0) as i32;
            let x1 = (tcx + tile_half + 3.0).min(canvas_w as f32) as i32;
            for y in y0..y1 {
                for x in x0..x1 {
                    let size = tile_half - pulse.map_or(0.0, |progress| (1.0 - progress) * 4.0 * s);
                    let d = sdf_round_rect(x as f32 + 0.5, y as f32 + 0.5, tcx, tcy, size, size, tile_rad);
                    let idx = ((y * canvas_w + x) * 4) as usize;
                    if d < 0.75 {
                        let cov = (1.0 - smoothstep(-0.6, 0.6, d)) * alpha_mul;
                        if is_hov || is_prs || pulse.is_some() {
                            let bg_a = pulse.map_or(if is_prs { 0.28 } else { 0.18 }, |progress| 0.52 * (1.0 - progress));
                            blend_over(&mut buf[idx..idx + 4], 0.557, 0.635, 1.0, cov * bg_a);
                            let ring = 1.0 - smoothstep(0.0, 1.1 * s.max(1.0), (d + 0.6 * s).abs());
                            if ring > 0.01 {
                                blend_over(&mut buf[idx..idx + 4], 0.557, 0.635, 1.0, ring * 0.55 * cov);
                            }
                        } else {
                            blend_over(&mut buf[idx..idx + 4], 1.0, 1.0, 1.0, cov * 0.07);
                        }
                    }
                }
            }
        }

        let icon_opt = if is_hov && !is_prs {
            cached.icon_hover.as_ref().or(cached.icon_normal.as_ref())
        } else {
            cached.icon_normal.as_ref()
        };
        if let Some(img) = icon_opt {
            let ox = (tcx - img.width() as f32 * 0.5).round() as i32;
            let oy = (tcy - img.height() as f32 * 0.5).round() as i32;
            blit_icon(&mut buf, canvas_w, canvas_h, img, ox, oy, alpha_mul * reveal);
        } else {
            let rr = 6.5 * s;
            let y0 = (tcy - rr - 2.0).max(0.0) as i32;
            let y1 = (tcy + rr + 2.0).min(canvas_h as f32) as i32;
            let x0 = (tcx - rr - 2.0).max(0.0) as i32;
            let x1 = (tcx + rr + 2.0).min(canvas_w as f32) as i32;
            for y in y0..y1 {
                for x in x0..x1 {
                    let dx = x as f32 + 0.5 - tcx;
                    let dy = y as f32 + 0.5 - tcy;
                    let d = (dx * dx + dy * dy).sqrt() - rr;
                    if d < 0.7 {
                        let cov = (1.0 - smoothstep(-0.6, 0.6, d)) * alpha_mul;
                        let idx = ((y * canvas_w + x) * 4) as usize;
                        blend_over(&mut buf[idx..idx + 4], 0.557, 0.635, 1.0, cov * 0.85);
                    }
                }
            }
        }
    }

    (canvas_w, canvas_h, buf)
}

pub(crate) unsafe fn present_layered(hwnd: HWND, screen_x: i32, screen_y: i32, w: i32, h: i32, bgra: &[u8]) {
    if w <= 0 || h <= 0 || bgra.len() < (w * h * 4) as usize {
        return;
    }
    let hdc_mem = CreateCompatibleDC(None);
    if hdc_mem.is_invalid() {
        return;
    }
    let bmi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut bits_ptr: *mut std::ffi::c_void = std::ptr::null_mut();
    let hbm = CreateDIBSection(hdc_mem, &bmi, DIB_RGB_COLORS, &mut bits_ptr, None, 0);
    if let Ok(bitmap) = hbm {
        if !bits_ptr.is_null() {
            std::ptr::copy_nonoverlapping(bgra.as_ptr(), bits_ptr as *mut u8, (w * h * 4) as usize);
            let old: HGDIOBJ = SelectObject(hdc_mem, bitmap);
            let pt_dst = POINT { x: screen_x, y: screen_y };
            let sz = SIZE { cx: w, cy: h };
            let pt_src = POINT { x: 0, y: 0 };
            let blend = BLENDFUNCTION {
                BlendOp: AC_SRC_OVER as u8,
                BlendFlags: 0,
                SourceConstantAlpha: 255,
                AlphaFormat: AC_SRC_ALPHA as u8,
            };
            let _ = UpdateLayeredWindow(
                hwnd,
                None,
                Some(&pt_dst),
                Some(&sz),
                hdc_mem,
                Some(&pt_src),
                COLORREF(0),
                Some(&blend),
                ULW_ALPHA,
            );
            let _ = SelectObject(hdc_mem, old);
        }
        let _ = DeleteObject(bitmap);
    }
    let _ = DeleteDC(hdc_mem);
}

/// Renders and shows a crisp Woods Island obsidian tooltip pill with ClearType text beside the hovered slot.
unsafe fn show_tooltip(
    tip_hwnd: HWND,
    label: &str,
    anchor_x: i32,
    anchor_y: i32,
    side: DockSide,
    mon_left: i32,
    mon_width: i32,
    scale: f64,
) {
    let s = scale.clamp(1.0, 3.0) as f32;
    let hdc = CreateCompatibleDC(None);
    if hdc.is_invalid() {
        return;
    }
    let font_h = -(12.5 * s).round() as i32;
    let hfont = CreateFontW(
        font_h,
        0,
        0,
        0,
        FW_MEDIUM.0 as i32,
        0,
        0,
        0,
        DEFAULT_CHARSET.0 as u32,
        OUT_DEFAULT_PRECIS.0 as u32,
        CLIP_DEFAULT_PRECIS.0 as u32,
        CLEARTYPE_QUALITY.0 as u32,
        (DEFAULT_PITCH.0 | FF_DONTCARE.0) as u32,
        w!("Segoe UI"),
    );
    let old_font = SelectObject(hdc, hfont);
    let truncated: String = label.chars().take(36).collect();
    let mut wide: Vec<u16> = truncated.encode_utf16().collect();
    let mut calc = RECT::default();
    let _ = DrawTextW(hdc, &mut wide, &mut calc, DT_CALCRECT | DT_SINGLELINE | DT_NOPREFIX);
    let pad_x = (11.0 * s).round() as i32;
    let pad_y = (6.0 * s).round() as i32;
    let w = (calc.right - calc.left + pad_x * 2).clamp((44.0 * s) as i32, (240.0 * s) as i32);
    let h = (calc.bottom - calc.top + pad_y * 2).max((26.0 * s) as i32);

    // Draw obsidian pill background + specular border
    let mut bg = vec![0u8; (w * h * 4) as usize];
    let cx = w as f32 * 0.5;
    let cy = h as f32 * 0.5;
    let rad = (9.0 * s).min(cy);
    for y in 0..h {
        for x in 0..w {
            let d = sdf_round_rect(x as f32 + 0.5, y as f32 + 0.5, cx, cy, cx - 1.0, cy - 1.0, rad);
            if d < 0.7 {
                let cov = 1.0 - smoothstep(-0.6, 0.6, d);
                let idx = ((y * w + x) * 4) as usize;
                blend_over(&mut bg[idx..idx + 4], 0.05, 0.05, 0.075, cov * 0.95);
                let ring = 1.0 - smoothstep(0.0, 1.1 * s.max(1.0), (d + 0.6 * s).abs());
                if ring > 0.01 {
                    blend_over(&mut bg[idx..idx + 4], 0.557, 0.635, 1.0, ring * 0.35 * cov);
                }
            }
        }
    }

    // Draw GDI text onto a separate DIB, extract luminance as alpha, and composite crisp white text
    let bmi = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: w,
            biHeight: -h,
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut ptr: *mut std::ffi::c_void = std::ptr::null_mut();
    if let Ok(hbm) = CreateDIBSection(hdc, &bmi, DIB_RGB_COLORS, &mut ptr, None, 0) {
        if !ptr.is_null() {
            std::ptr::write_bytes(ptr as *mut u8, 0, (w * h * 4) as usize);
            let old_bm = SelectObject(hdc, hbm);
            SetBkMode(hdc, TRANSPARENT);
            SetTextColor(hdc, COLORREF(0x00FF_FFFF));
            let mut tr = RECT { left: 0, top: 0, right: w, bottom: h };
            let _ = DrawTextW(hdc, &mut wide, &mut tr, DT_CENTER | DT_VCENTER | DT_SINGLELINE | DT_NOPREFIX);
            let txt_slice = std::slice::from_raw_parts(ptr as *const u8, (w * h * 4) as usize);
            for i in 0..(w * h) as usize {
                let lum = txt_slice[i * 4].max(txt_slice[i * 4 + 1]).max(txt_slice[i * 4 + 2]);
                if lum > 8 {
                    let a = (lum as f32 / 255.0).min(1.0);
                    blend_over(&mut bg[i * 4..i * 4 + 4], 0.96, 0.97, 1.0, a);
                }
            }
            let _ = SelectObject(hdc, old_bm);
        }
        let _ = DeleteObject(hbm);
    }
    let _ = SelectObject(hdc, old_font);
    let _ = DeleteObject(hfont);
    let _ = DeleteDC(hdc);

    let gap = (8.0 * s).round() as i32;
    let raw_x = match side {
        DockSide::Right => anchor_x - w - gap,
        DockSide::Left => anchor_x + gap,
    };
    let x = raw_x.clamp(mon_left + 4, (mon_left + mon_width - w - 4).max(mon_left));
    let y = anchor_y - h / 2;
    present_layered(tip_hwnd, x, y, w, h, &bg);
    let _ = ShowWindow(tip_hwnd, SW_SHOWNOACTIVATE);
    let _ = SetWindowPos(tip_hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
}

struct DockRuntime {
    hwnd: HWND,
    tip_hwnd: HWND,
    cfg: DockConfig,
    cached: Vec<CachedItem>,
    progress: f32,
    target_open: bool,
    hovered: Option<usize>,
    pressed: Option<usize>,
    activated: Option<(usize, Instant)>,
    wait_for_edge_exit: bool,
    leave_since: Option<Instant>,
    animating: bool,
    visible: bool,
    tip_visible: bool,
    capture_visible: bool,
    last_win_x: i32,
    last_win_y: i32,
    last_win_w: i32,
    last_win_h: i32,
    position: Option<DockPosition>,
}

impl DockRuntime {
    fn side(&self) -> DockSide {
        self.position.map_or(self.cfg.side, |position| position.side)
    }

    unsafe fn refresh_position(&mut self) -> Option<DockPosition> {
        let next = if self.cfg.enabled && !self.cfg.fullscreen_hidden && !crate::placement::dragging() {
            let island = crate::win::WindowManager::screen_pill_bounds(HWND(self.cfg.island_hwnd as _));
            let open_slot = self.position.filter(|_| self.target_open || self.progress > 0.0);
            dock_position(&self.cfg, self.cached.len(), island, open_slot)
        } else {
            None
        };
        if next != self.position {
            self.position = next;
            self.hovered = None;
            self.pressed = None;
            self.leave_since = None;
            self.hide_tooltip();
        }
        if next.is_none() && (self.visible || self.target_open) {
            self.wait_for_edge_exit = self.target_open;
            self.hide_dock();
        }
        next
    }

    unsafe fn hide_dock(&mut self) {
        self.target_open = false;
        self.progress = 0.0;
        self.hovered = None;
        self.pressed = None;
        self.leave_since = None;
        self.ensure_anim_timer(false);
        self.hide_tooltip();
        if self.visible {
            let _ = ShowWindow(self.hwnd, SW_HIDE);
            self.visible = false;
        }
    }

    fn rebuild_icons(&mut self) {
        let s = self.cfg.scale.clamp(1.0, 3.0);
        let norm_px = (28.0 * s).round().max(16.0) as u32;
        let hov_px = (32.0 * s).round().max(18.0) as u32;
        self.cached = self
            .cfg
            .items
            .iter()
            .take(MAX_DOCK_ITEMS)
            .map(|item| CachedItem {
                item: item.clone(),
                icon_normal: decode_icon(item.icon_data_url.as_deref(), norm_px),
                icon_hover: decode_icon(item.icon_data_url.as_deref(), hov_px),
            })
            .collect();
    }

    unsafe fn hide_tooltip(&mut self) {
        if self.tip_visible {
            let _ = ShowWindow(self.tip_hwnd, SW_HIDE);
            self.tip_visible = false;
        }
    }

    unsafe fn update_tooltip(&mut self) {
        if !self.visible || self.progress < 0.85 {
            self.hide_tooltip();
            return;
        }
        let Some(idx) = self.hovered else {
            self.hide_tooltip();
            return;
        };
        let label = if self.cached.is_empty() {
            if self.cfg.empty_label.is_empty() { "Лаунчер" } else { self.cfg.empty_label.as_str() }
        } else if let Some(item) = self.cached.get(idx) {
            item.item.name.as_str()
        } else {
            self.hide_tooltip();
            return;
        };
        let s = self.cfg.scale.clamp(1.0, 3.0);
        let (_, _, shadow, cap_y, cap_w, _, stride) = dock_layout(self.cached.len(), self.cfg.scale);
        let pad_y = (8.0 * s).round() as i32;
        let edge_gap = (6.0 * s).round() as i32;
        let anchor_y = self.last_win_y + cap_y + pad_y + (idx as i32) * stride + stride / 2;
        let anchor_x = match self.side() {
            DockSide::Right => self.last_win_x + shadow,
            DockSide::Left => self.last_win_x + edge_gap + cap_w,
        };
        show_tooltip(
            self.tip_hwnd,
            label,
            anchor_x,
            anchor_y,
            self.side(),
            self.cfg.mon_left,
            self.cfg.mon_width,
            self.cfg.scale,
        );
        self.tip_visible = true;
    }

    unsafe fn paint(&mut self) {
        if let Some(position) = self.refresh_position() {
            self.paint_at(position);
        }
    }

    unsafe fn paint_at(&mut self, DockPosition { side, center }: DockPosition) {
        let eased = {
            let t = self.progress.clamp(0.0, 1.0);
            1.0 - (1.0 - t).powi(3)
        };
        let (w, h, bgra) = render_dock_frame(
            &self.cached,
            self.cfg.scale,
            side,
            eased,
            self.hovered,
            self.pressed,
            self.activated.map(|(index, at)| (index, (at.elapsed().as_secs_f32() / 0.18).min(1.0))),
        );
        // Strictly clamp HWND inside its own monitor — NEVER bleeds onto adjacent monitors!
        let screen_x = match side {
            DockSide::Right => self.cfg.mon_left + self.cfg.mon_width - w,
            DockSide::Left => self.cfg.mon_left,
        };
        let screen_y = center - h / 2;
        self.last_win_x = screen_x;
        self.last_win_y = screen_y;
        self.last_win_w = w;
        self.last_win_h = h;

        if self.capture_visible != self.cfg.capture_visible {
            let affinity = if self.cfg.capture_visible { WDA_NONE } else { WDA_EXCLUDEFROMCAPTURE };
            let _ = SetWindowDisplayAffinity(self.hwnd, affinity);
            let _ = SetWindowDisplayAffinity(self.tip_hwnd, affinity);
            self.capture_visible = self.cfg.capture_visible;
        }
        present_layered(self.hwnd, screen_x, screen_y, w, h, &bgra);
        if !self.visible {
            let _ = ShowWindow(self.hwnd, SW_SHOWNOACTIVATE);
            self.visible = true;
        }
        let _ = SetWindowPos(self.hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        self.update_tooltip();
    }

    unsafe fn ensure_anim_timer(&mut self, active: bool) {
        if active && !self.animating {
            SetTimer(self.hwnd, TIMER_ANIM, 16, None);
            self.animating = true;
        } else if !active && self.animating {
            let _ = KillTimer(self.hwnd, TIMER_ANIM);
            self.animating = false;
        }
    }

    unsafe fn set_target_open(&mut self, open: bool) {
        if open {
            self.leave_since = None;
            if !self.target_open {
                self.target_open = true;
                self.ensure_anim_timer(true);
            }
        } else if self.target_open {
            self.target_open = false;
            self.hovered = None;
            self.pressed = None;
            self.hide_tooltip();
            self.ensure_anim_timer(true);
        }
    }

    unsafe fn on_edge_poll(&mut self) {
        if !self.cfg.enabled || self.cfg.fullscreen_hidden {
            return;
        }
        let previous = self.position;
        let Some(position @ DockPosition { side, center }) = self.refresh_position() else { return; };
        if !self.visible || previous != Some(position) {
            self.paint_at(position);
        }
        if crate::win::WindowManager::passive_qa() { return; }
        let mut pt = POINT::default();
        if GetCursorPos(&mut pt).is_err() {
            return;
        }
        let handle_range = (36.0 * self.cfg.scale).round() as i32;
        let near_handle = (pt.y - center).abs() <= handle_range;
        let trigger = (8.0 * self.cfg.scale).round() as i32;
        let edge_hit = match side {
            DockSide::Right => {
                pt.x >= self.cfg.mon_left + self.cfg.mon_width - trigger
                    && pt.x < self.cfg.mon_left + self.cfg.mon_width
                    && near_handle
            }
            DockSide::Left => {
                pt.x >= self.cfg.mon_left && pt.x < self.cfg.mon_left + trigger && near_handle
            }
        };
        let inside_win = self.visible
            && pt.x >= self.last_win_x
            && pt.x < self.last_win_x + self.last_win_w
            && pt.y >= self.last_win_y
            && pt.y < self.last_win_y + self.last_win_h;

        if self.wait_for_edge_exit {
            self.wait_for_edge_exit = edge_hit || inside_win;
            return;
        }
        if edge_hit || inside_win {
            self.set_target_open(true);
        } else if self.target_open {
            let since = *self.leave_since.get_or_insert_with(Instant::now);
            if since.elapsed().as_millis() >= 220 {
                self.set_target_open(false);
            }
        }
    }

    unsafe fn on_anim_tick(&mut self) {
        if self.activated.is_some_and(|(_, at)| at.elapsed().as_millis() < 125) {
            self.paint();
            return;
        }
        if self.activated.is_some_and(|(_, at)| at.elapsed().as_millis() >= 180) {
            self.activated = None;
        }
        let step = if self.target_open { 0.069 } else { 0.105 };
        let next = if self.target_open {
            (self.progress + step).min(1.0)
        } else {
            (self.progress - step).max(0.0)
        };
        if (next - self.progress).abs() > 0.0001 {
            self.progress = next;
            self.paint();
        }
        let done = (self.target_open && self.progress >= 1.0)
            || (!self.target_open && self.progress <= 0.0);
        if done {
            self.ensure_anim_timer(false);
            if self.target_open {
                self.update_tooltip();
            }
        }
    }
}

thread_local! {
    static RT: std::cell::RefCell<Option<DockRuntime>> = const { std::cell::RefCell::new(None) };
}

unsafe extern "system" fn tip_wnd_proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

unsafe extern "system" fn dock_wnd_proc(
    hwnd: HWND,
    msg: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    match msg {
        WM_SETCURSOR => {
            let over_slot = RT.with(|cell| {
                cell.borrow().as_ref().is_some_and(|rt| rt.hovered.is_some())
            });
            let id = if over_slot { IDC_HAND } else { IDC_ARROW };
            if let Ok(cur) = LoadCursorW(None, id) {
                SetCursor(cur);
            }
            return LRESULT(1);
        }
        WM_TIMER => {
            RT.with(|cell| {
                if let Some(rt) = cell.borrow_mut().as_mut() {
                    if wparam.0 == TIMER_ANIM {
                        rt.on_anim_tick();
                    } else if wparam.0 == TIMER_EDGE_POLL {
                        rt.on_edge_poll();
                    }
                }
            });
            return LRESULT(0);
        }
        WM_MOUSEMOVE => {
            let lx = (lparam.0 & 0xFFFF) as i16 as i32;
            let ly = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            RT.with(|cell| {
                if let Some(rt) = cell.borrow_mut().as_mut() {
                    rt.set_target_open(true);
                    if rt.progress > 0.5 {
                        let count = rt.cached.len().max(1);
                        let slot = hit_test_slot(lx, ly, count, rt.cfg.scale, rt.side());
                        if slot != rt.hovered {
                            rt.hovered = slot;
                            rt.paint();
                        }
                    }
                }
            });
            return LRESULT(0);
        }
        WM_LBUTTONDOWN => {
            let lx = (lparam.0 & 0xFFFF) as i16 as i32;
            let ly = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            RT.with(|cell| {
                if let Some(rt) = cell.borrow_mut().as_mut() {
                    if rt.progress > 0.5 {
                        let count = rt.cached.len().max(1);
                        rt.pressed = hit_test_slot(lx, ly, count, rt.cfg.scale, rt.side());
                        rt.paint();
                    }
                }
            });
            return LRESULT(0);
        }
        WM_LBUTTONUP => {
            let lx = (lparam.0 & 0xFFFF) as i16 as i32;
            let ly = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            let mut to_launch: Option<String> = None;
            let mut open_empty = false;
            RT.with(|cell| {
                if let Some(rt) = cell.borrow_mut().as_mut() {
                    let pressed = rt.pressed.take();
                    if rt.progress > 0.5 {
                        if rt.cached.is_empty() {
                            if hit_test_slot(lx, ly, 1, rt.cfg.scale, rt.side()).is_some() && pressed.is_some() {
                                open_empty = true;
                            }
                        } else if let Some(idx) = hit_test_slot(lx, ly, rt.cached.len(), rt.cfg.scale, rt.side()).filter(|idx| Some(*idx) == pressed) {
                            to_launch = Some(rt.cached[idx].item.path.clone());
                            rt.activated = Some((idx, Instant::now()));
                            rt.wait_for_edge_exit = true;
                        }
                        rt.set_target_open(false);
                        rt.paint();
                    }
                }
            });
            if let Some(path) = to_launch {
                std::thread::spawn(move || {
                    let _ = crate::system::open_path(&path, false, false);
                });
            } else if open_empty {
                if let Some(cb) = OPEN_LAUNCHER_CB.lock().ok().and_then(|g| g.clone()) {
                    cb();
                }
            }
            return LRESULT(0);
        }
        WM_RBUTTONUP => {
            let lx = (lparam.0 & 0xFFFF) as i16 as i32;
            let ly = ((lparam.0 >> 16) & 0xFFFF) as i16 as i32;
            let mut to_reveal: Option<String> = None;
            RT.with(|cell| {
                if let Some(rt) = cell.borrow_mut().as_mut() {
                    if rt.progress > 0.5 {
                        if let Some(idx) = hit_test_slot(lx, ly, rt.cached.len(), rt.cfg.scale, rt.side()) {
                            to_reveal = Some(rt.cached[idx].item.path.clone());
                        }
                    }
                }
            });
            if let Some(path) = to_reveal {
                std::thread::spawn(move || {
                    let _ = crate::system::open_path(&path, true, false);
                });
            }
            return LRESULT(0);
        }
        _ => {}
    }
    DefWindowProcW(hwnd, msg, wparam, lparam)
}

fn wake_worker() {
    let tid = THREAD_ID.load(Ordering::Acquire);
    if tid != 0 {
        unsafe {
            let _ = PostThreadMessageW(tid, WM_DOCK_SYNC, WPARAM(0), LPARAM(0));
        }
    }
}

pub fn start(on_empty_click: Arc<dyn Fn() + Send + Sync>) {
    let passive = crate::win::WindowManager::passive_qa();
    if passive && std::env::var("WOODS_QA_PASSIVE_DOCK").as_deref() != Ok("1") {
        return;
    }
    *OPEN_LAUNCHER_CB.lock().unwrap_or_else(|e| e.into_inner()) = Some(on_empty_click);
    if THREAD_ID.load(Ordering::Acquire) != 0 {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("woods-dock".into())
        .spawn(move || unsafe {
            let hinstance = match GetModuleHandleW(None) {
                Ok(h) => h,
                Err(_) => return,
            };
            let arrow = LoadCursorW(None, IDC_ARROW).unwrap_or_default();
            let wc = WNDCLASSW {
                lpfnWndProc: Some(dock_wnd_proc),
                hInstance: hinstance.into(),
                lpszClassName: w!("WoodsIslandSideDock"),
                hbrBackground: HBRUSH(std::ptr::null_mut()),
                hCursor: arrow,
                hIcon: HICON(std::ptr::null_mut()),
                ..Default::default()
            };
            let _ = RegisterClassW(&wc);
            let tip_wc = WNDCLASSW {
                lpfnWndProc: Some(tip_wnd_proc),
                hInstance: hinstance.into(),
                lpszClassName: w!("WoodsIslandDockTip"),
                hbrBackground: HBRUSH(std::ptr::null_mut()),
                hCursor: arrow,
                hIcon: HICON(std::ptr::null_mut()),
                ..Default::default()
            };
            let _ = RegisterClassW(&tip_wc);

            let mut ex = WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE;
            if passive { ex |= WS_EX_TRANSPARENT; }
            let Ok(hwnd) = CreateWindowExW(
                ex,
                w!("WoodsIslandSideDock"),
                w!("Woods Island Dock"),
                WS_POPUP,
                0, 0, 1, 1,
                None, None, hinstance, None,
            ) else {
                return;
            };
            let Ok(tip_hwnd) = CreateWindowExW(
                ex | WS_EX_TRANSPARENT,
                w!("WoodsIslandDockTip"),
                w!("Woods Dock Tip"),
                WS_POPUP,
                0, 0, 1, 1,
                None, None, hinstance, None,
            ) else {
                let _ = DestroyWindow(hwnd);
                return;
            };

            let initial = DESIRED.lock().unwrap_or_else(|e| e.into_inner()).clone();
            let mut runtime = DockRuntime {
                hwnd,
                tip_hwnd,
                cfg: initial,
                cached: Vec::new(),
                progress: 0.0,
                target_open: false,
                hovered: None,
                pressed: None,
                activated: None,
                wait_for_edge_exit: false,
                leave_since: None,
                animating: false,
                visible: false,
                tip_visible: false,
                capture_visible: false,
                last_win_x: 0,
                last_win_y: 0,
                last_win_w: 0,
                last_win_h: 0,
                position: None,
            };
            runtime.rebuild_icons();
            runtime.paint();
            if runtime.cfg.enabled {
                SetTimer(hwnd, TIMER_EDGE_POLL, 85, None);
            }
            RT.with(|cell| *cell.borrow_mut() = Some(runtime));

            let tid = GetCurrentThreadId();
            THREAD_ID.store(tid, Ordering::Release);

            let mut msg = MSG::default();
            while GetMessageW(&mut msg, HWND(std::ptr::null_mut()), 0, 0).as_bool() {
                if msg.message == WM_DOCK_SYNC {
                    let next = DESIRED.lock().unwrap_or_else(|e| e.into_inner()).clone();
                    RT.with(|cell| {
                        if let Some(rt) = cell.borrow_mut().as_mut() {
                            let icons_changed =
                                rt.cfg.items != next.items || (rt.cfg.scale - next.scale).abs() > 0.01;
                            let was_enabled = rt.cfg.enabled;
                            if rt.cfg.side != next.side || rt.cfg.mon_left != next.mon_left
                                || rt.cfg.mon_top != next.mon_top || rt.cfg.mon_width != next.mon_width
                                || rt.cfg.mon_height != next.mon_height
                            {
                                rt.position = None;
                            }
                            rt.cfg = next;
                            if icons_changed {
                                rt.rebuild_icons();
                            }
                            if rt.cfg.enabled && !was_enabled {
                                SetTimer(rt.hwnd, TIMER_EDGE_POLL, 85, None);
                            } else if !rt.cfg.enabled && was_enabled {
                                let _ = KillTimer(rt.hwnd, TIMER_EDGE_POLL);
                                rt.ensure_anim_timer(false);
                                rt.progress = 0.0;
                                rt.target_open = false;
                                rt.hide_tooltip();
                            }
                            rt.paint();
                        }
                    });
                } else {
                    let _ = TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            }

            RT.with(|cell| {
                if let Some(rt) = cell.borrow_mut().take() {
                    let _ = KillTimer(rt.hwnd, TIMER_ANIM);
                    let _ = KillTimer(rt.hwnd, TIMER_EDGE_POLL);
                    let _ = DestroyWindow(rt.tip_hwnd);
                    let _ = DestroyWindow(rt.hwnd);
                }
            });
            THREAD_ID.store(0, Ordering::Release);
        });
}

pub fn sync(next: DockConfig) {
    let changed = {
        let mut guard = DESIRED.lock().unwrap_or_else(|e| e.into_inner());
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

pub fn items_from_launcher(raw: &[Value]) -> Vec<DockAppItem> {
    raw.iter()
        .take(MAX_DOCK_ITEMS)
        .filter_map(|v| {
            let id = v["id"].as_str()?.to_owned();
            let path = v["path"].as_str()?.to_owned();
            let name = v["name"].as_str().unwrap_or(&path).to_owned();
            let icon_data_url = v["icon"].as_str().map(str::to_owned);
            Some(DockAppItem {
                id,
                name,
                path,
                icon_data_url,
            })
        })
        .collect()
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
    fn placement_keeps_the_dock_on_its_side_when_it_fits_and_moves_when_crowded() {
        let cfg = DockConfig { side: DockSide::Right, mon_left: -1440, mon_width: 1440,
            mon_top: 35, mon_height: 910, ..Default::default() };
        let pill = RECT { left: -98, right: -14, top: 420, bottom: 560 };
        let slot = dock_position(&cfg, 3, Some(pill), None).unwrap();
        assert_eq!(slot.side, DockSide::Right);
        let half = dock_layout(3, cfg.scale).1 / 2;
        assert!(slot.center + half <= pill.top - 12 || slot.center - half >= pill.bottom + 12);
        assert_eq!(dock_position(&cfg, 10, Some(pill), None).unwrap().side, DockSide::Left);
        let panel = RECT { left: -1440, ..pill };
        assert!(dock_position(&cfg, 10, Some(panel), None).is_none());
        assert_eq!(dock_position(&cfg, 10, None, None).unwrap().center, cfg.mon_top + cfg.mon_height / 2);
    }

    #[test]
    fn open_dock_keeps_a_safe_slot_as_the_pill_resizes() {
        let cfg = DockConfig {
            side: DockSide::Right, mon_width: 1920, mon_height: 1032, ..Default::default()
        };
        let pill = RECT { left: 1868, right: 1920, top: 460, bottom: 580 };
        let open = dock_position(&cfg, 5, Some(pill), None).unwrap();
        assert_eq!(dock_position(&cfg, 5, None, Some(open)), Some(open));
        let expanded = RECT { top: 370, ..pill };
        let moved = dock_position(&cfg, 5, Some(expanded), Some(open)).unwrap();
        assert_eq!(moved.side, open.side);
        assert!(moved.center < open.center);
        assert_eq!(dock_position(&cfg, 5, Some(pill), Some(moved)), Some(moved));
    }

    #[test]
    fn dock_layout_and_slot_hit_test_stay_aligned() {
        let (cw, ch, cx, cy, cap_w, cap_h, stride) = dock_layout(5, 1.5);
        assert!(cw > cap_w && ch > cap_h);
        assert_eq!(hit_test_slot(cx + cap_w / 2, cy + 16, 5, 1.5, DockSide::Right), Some(0));
        assert_eq!(hit_test_slot(cx + cap_w / 2, cy + 16 + stride * 4, 5, 1.5, DockSide::Right), Some(4));
        assert_eq!(hit_test_slot(0, cy + 16, 5, 1.5, DockSide::Right), None);
        assert_eq!(hit_test_slot(cx + cap_w / 2, cy + cap_h + 1, 5, 1.5, DockSide::Right), None);
    }

    #[test]
    fn dock_renders_resting_handle_and_open_capsule_without_panic() {
        let (hw, hh, hbuf) = render_dock_frame(&[], 1.0, DockSide::Right, 0.0, None, None, None);
        assert_eq!(hbuf.len(), (hw * hh * 4) as usize);
        assert!(hbuf.iter().skip(3).step_by(4).any(|&a| a > 0));
        let sample = vec![CachedItem {
            item: DockAppItem {
                id: "1".into(),
                name: "Test".into(),
                path: "C:\\test.exe".into(),
                icon_data_url: None,
            },
            icon_normal: None,
            icon_hover: None,
        }];
        let (ow, oh, obuf) = render_dock_frame(&sample, 1.0, DockSide::Left, 1.0, Some(0), None, None);
        assert_eq!(obuf.len(), (ow * oh * 4) as usize);
        assert!(obuf.iter().skip(3).step_by(4).any(|&a| a > 200));
    }

    #[test]
    fn rounded_icon_mask_softens_square_corners() {
        let img = RgbaImage::from_pixel(32, 32, image::Rgba([255, 128, 64, 255]));
        let masked = apply_rounded_icon_mask(img);
        assert_eq!(masked.get_pixel(0, 0)[3], 0);
        assert_eq!(masked.get_pixel(16, 16)[3], 255);
    }
}
