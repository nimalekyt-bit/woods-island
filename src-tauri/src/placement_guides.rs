//! Temporary, click-through guides for a native placement gesture.
use crate::{dock::present_layered, placement::{Edge, Screen, SNAP_DISTANCE}, taskbar_placement::minimum_lane};
use windows::{
    core::w,
    Win32::{
        Foundation::{HWND, RECT},
        System::LibraryLoader::GetModuleHandleW,
        UI::WindowsAndMessaging::{
            CreateWindowExW, DestroyWindow, DispatchMessageW, PeekMessageW, SetWindowPos,
            ShowWindow, HWND_TOPMOST, MSG, PM_REMOVE, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
            SWP_NOZORDER, SW_SHOWNOACTIVATE, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
            WS_EX_TOPMOST, WS_EX_TRANSPARENT, WS_POPUP,
        },
    },
};

#[derive(Clone, Copy, PartialEq)]
enum Paint {
    Zone(Edge, i32),
    Lane(Edge),
    Target(bool, bool, Option<Edge>),
}

struct Guide {
    hwnd: HWND,
    last: Option<(RECT, Paint)>,
}

impl Guide {
    fn new() -> Option<Self> {
        let hwnd = unsafe {
            CreateWindowExW(WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                w!("STATIC"), w!("Woods Island Placement"), WS_POPUP, 0, 0, 1, 1, None, None,
                GetModuleHandleW(None).ok()?, None).ok()?
        };
        Some(Self { hwnd, last: None })
    }

    fn draw(&mut self, rect: RECT, paint: Paint) {
        let (width, height) = (rect.right - rect.left, rect.bottom - rect.top);
        if width <= 0 || height <= 0 || self.last == Some((rect, paint)) {
            return;
        }
        if self.last.is_some_and(|(prev, style)| style == paint &&
            prev.right - prev.left == width && prev.bottom - prev.top == height)
        {
            unsafe {
                let _ = SetWindowPos(self.hwnd, None, rect.left, rect.top, 0, 0, SWP_NOACTIVATE | SWP_NOSIZE | SWP_NOZORDER);
            }
        } else {
            let mut pixels = vec![0; (width * height * 4) as usize];
            for y in 0..height {
                for x in 0..width {
                    let d = |edge| match edge {
                        Edge::Left => x,
                        Edge::Right => width - x - 1,
                        Edge::Top => y,
                        Edge::Bottom => height - y - 1,
                        Edge::Floating => 0,
                    };
                    let cross = |edge: Edge| if edge.vertical() { (y, height) } else { (x, width) };
                    let alpha = match paint {
                        Paint::Zone(edge, center) => {
                            let (along, _) = cross(edge);
                            let depth = if edge.vertical() { width } else { height };
                            if (along - center).abs() <= 1 && d(edge) <= 14 { 172 }
                            else if d(edge) <= 1 { 84 }
                            else { (44 * (depth - d(edge)) / depth) as u8 }
                        }
                        Paint::Lane(edge) => {
                            let (along, span) = cross(edge);
                            if d(edge) == 0 || along == 0 || along == span - 1 { 127 }
                            else if (along - span / 2).abs() <= 1 && d(edge) < 12 { 198 }
                            else { 52 }
                        }
                        Paint::Target(snapped, centered, joined) => {
                            let r = (width.min(height) as f32 / 2.0).min(26.0);
                            let straight_edge = joined.is_some_and(|edge| (d(edge) as f32) < r);
                            let qx = (x as f32 + 0.5 - width as f32 / 2.0).abs() - (width as f32 / 2.0 - r);
                            let qy = (y as f32 + 0.5 - height as f32 / 2.0).abs() - (height as f32 / 2.0 - r);
                            let distance = if straight_edge { -(d(joined.unwrap()) as f32) - 0.5 }
                                else { qx.max(0.0).hypot(qy.max(0.0)) + qx.max(qy).min(0.0) - r };
                            let inside = (0.5 - distance).clamp(0.0, 1.0);
                            let stroke = if distance > -2.0 { if centered { 245 } else { 201 } }
                                else if snapped { 52 } else { 26 };
                            (stroke as f32 * inside) as u8
                        }
                    };
                    let index = ((y * width + x) * 4) as usize;
                    let channel = |value: u16| (value * u16::from(alpha) / 255) as u8;
                    pixels[index..index + 4].copy_from_slice(&[channel(255), channel(196), channel(142), alpha]);
                }
            }
            unsafe {
                present_layered(self.hwnd, rect.left, rect.top, width, height, &pixels);
                if self.last.is_none() { let _ = ShowWindow(self.hwnd, SW_SHOWNOACTIVATE); }
            }
        }
        self.last = Some((rect, paint));
    }
}

impl Drop for Guide {
    fn drop(&mut self) {
        unsafe { let _ = DestroyWindow(self.hwnd); }
    }
}

#[derive(Default)]
pub(crate) struct Guides {
    zones: Vec<Guide>,
    target: Option<Guide>,
    screen: Option<RECT>,
}

impl Guides {
    pub(crate) fn preview(&mut self, hwnd: HWND, screen: &Screen, scale: f64, target: RECT, edge: Edge, centered: bool, flush: bool) {
        if self.screen != Some(screen.bounds) {
            self.zones.clear();
            self.screen = Some(screen.bounds);
            let mut add = |rect, paint| {
                if let Some(mut guide) = Guide::new() {
                    guide.draw(rect, paint);
                    self.zones.push(guide);
                }
            };
            let work = screen.work;
            let depth = (SNAP_DISTANCE * screen.dpi).round() as i32;
            for edge in Edge::SIDES {
                let mut zone = work;
                let center = if edge.vertical() { (work.bottom - work.top) / 2 } else { (work.right - work.left) / 2 };
                match edge {
                    Edge::Left => zone.right = work.left + depth,
                    Edge::Right => zone.left = work.right - depth,
                    Edge::Top => zone.bottom = work.top + depth,
                    Edge::Bottom => zone.top = work.bottom - depth,
                    Edge::Floating => (),
                }
                add(zone, Paint::Zone(edge, center));
            }
            if let Some(bar) = &screen.bar {
                for &(start, end) in &bar.lanes {
                    if end - start < minimum_lane(scale) { continue; }
                    let mut rect = bar.rect;
                    if bar.edge.vertical() { rect.top = start; rect.bottom = end; }
                    else { rect.left = start; rect.right = end; }
                    add(rect, Paint::Lane(bar.edge));
                }
            }
            self.target = Guide::new();
            unsafe { let _ = SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOACTIVATE | SWP_NOSIZE | SWP_NOMOVE); }
        }
        if let Some(guide) = &mut self.target {
            guide.draw(target, Paint::Target(edge != Edge::Floating, centered, flush.then_some(edge)));
        }
        // These temporary windows belong to the cursor thread, not the WebView thread.
        unsafe {
            let mut msg = MSG::default();
            while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
                DispatchMessageW(&msg);
            }
        }
    }
}
