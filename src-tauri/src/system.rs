use serde_json::{json, Value};
use std::{collections::HashMap, path::{Path, PathBuf}, process::{Command, Stdio}, os::windows::process::CommandExt, sync::Mutex, time::{Duration, Instant}};
use windows::core::{Interface, PCWSTR, w};

const APPS_PREFIX: &str = "shell:AppsFolder\\";
static APPS_CACHE: Mutex<Option<(Instant, Vec<Value>)>> = Mutex::new(None);
static ICON_CACHE: Mutex<Option<HashMap<String, (Instant, Option<String>)>>> = Mutex::new(None);

pub fn command(program: &str) -> Command {
    let mut c = Command::new(program);
    c.creation_flags(0x08000000).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    c
}

pub fn process_name_by_snapshot(pid: u32) -> Option<String> {
    if pid == 0 { return None; }
    use windows::Win32::{Foundation::CloseHandle, System::Diagnostics::ToolHelp::{CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS}};
    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
        let mut entry = PROCESSENTRY32W::default();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut found = None;
        if Process32FirstW(snapshot, &mut entry).is_ok() {
            loop {
                if entry.th32ProcessID == pid {
                    let len = entry.szExeFile.iter().position(|c| *c == 0).unwrap_or(entry.szExeFile.len());
                    if len > 0 { found = Some(String::from_utf16_lossy(&entry.szExeFile[..len])); }
                    break;
                }
                if Process32NextW(snapshot, &mut entry).is_err() { break; }
            }
        }
        let _ = CloseHandle(snapshot);
        found
    }
}

pub fn process_name(pid: u32) -> Option<String> {
    use windows::Win32::{Foundation::CloseHandle, System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION}};
    unsafe {
        if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            let mut buf = vec![0u16; 32768];
            let mut len = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(handle, PROCESS_NAME_WIN32, windows::core::PWSTR(buf.as_mut_ptr()), &mut len);
            let _ = CloseHandle(handle);
            if ok.is_ok() {
                if let Some(name) = Path::new(&String::from_utf16_lossy(&buf[..len as usize])).file_name() {
                    return Some(name.to_string_lossy().into_owned());
                }
            }
        }
    }
    process_name_by_snapshot(pid)
}

pub fn open_path(path: &str, reveal: bool, elevated: bool) -> Result<(), String> {
    use windows::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    if path.trim().is_empty() { return Err("Path or URL is required".into()); }
    if let Some(aumid) = path.strip_prefix(APPS_PREFIX) {
        if reveal || elevated { return Err("Store apps do not support reveal or administrator launch".into()); }
        return launch_store(aumid);
    }
    if reveal {
        return command("explorer.exe").arg(format!("/select,{}", path)).spawn().map(|_| ()).map_err(|e| e.to_string());
    }
    let wide: Vec<u16> = path.encode_utf16().chain(Some(0)).collect();
    let verb = if elevated { w!("runas") } else { w!("open") };
    let result = unsafe { ShellExecuteW(None, verb, PCWSTR(wide.as_ptr()), None, None, SW_SHOWNORMAL) };
    if result.0 as isize > 32 { Ok(()) } else { Err(format!("Windows could not open the target (code {})", result.0 as isize)) }
}

pub fn open_path_as_admin(path: &str) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("Path is required".into());
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("http://") || lower.starts_with("https://") {
        return Err("Нельзя запустить веб-ссылку от имени администратора".into());
    }
    match open_path(trimmed, false, true) {
        Ok(()) => Ok(()),
        Err(err) if err.contains("code 5") || err.contains("code 1223") => {
            Err("Запуск от администратора отменён".into())
        }
        Err(err) => Err(err),
    }
}

pub fn run_shell(shell: &str, text: &str) -> Result<(), String> {
    let (program, option) = match shell.to_lowercase().as_str() {
        "cmd" | "cmd.exe" => ("cmd.exe", "/C"),
        "pwsh" | "pwsh.exe" => ("pwsh.exe", "-Command"),
        "powershell" | "powershell.exe" | "" => ("powershell.exe", "-Command"),
        _ => return Err("Supported shells: cmd, powershell, pwsh".into()),
    };
    command(program).arg(option).arg(text).spawn().map(|_| ()).map_err(|e| e.to_string())
}

pub fn run_vpn_command(text: &str, elevated: bool) -> Result<(), String> {
    use base64::Engine;
    if text.trim().is_empty() || text.len() > 16384 || text.contains('\0') { return Err("VPN command must contain 1–16384 characters".into()); }
    let script = format!("$ErrorActionPreference='Stop'; try {{ & {{ {text}\n }}; if (-not $?) {{ exit 1 }}; if ($null -ne $LASTEXITCODE) {{ exit $LASTEXITCODE }} }} catch {{ exit 1 }}");
    let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    if elevated {
        use windows::Win32::{Foundation::{CloseHandle, WAIT_OBJECT_0}, System::Threading::{GetExitCodeProcess, WaitForSingleObject}, UI::Shell::{ShellExecuteExW, SHELLEXECUTEINFOW, SEE_MASK_NOCLOSEPROCESS, SEE_MASK_NOASYNC}};
        let args: Vec<_> = format!("-NoProfile -NonInteractive -WindowStyle Hidden -EncodedCommand {encoded}").encode_utf16().chain(Some(0)).collect();
        let mut info = SHELLEXECUTEINFOW { cbSize:std::mem::size_of::<SHELLEXECUTEINFOW>() as u32, fMask:SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC, lpVerb:w!("runas"), lpFile:w!("powershell.exe"), lpParameters:PCWSTR(args.as_ptr()), nShow:0, ..Default::default() };
        unsafe {
            ShellExecuteExW(&mut info).map_err(|e|format!("Windows could not elevate the VPN command: {e}"))?;
            if info.hProcess.is_invalid() { return Err("Windows did not return a VPN command process".into()); }
            let wait = WaitForSingleObject(info.hProcess, 30000);
            let mut code = 1;
            let queried = GetExitCodeProcess(info.hProcess, &mut code);
            let _ = CloseHandle(info.hProcess);
            if wait != WAIT_OBJECT_0 { return Err("VPN command did not finish within 30 seconds; its result is unknown".into()); }
            queried.map_err(|e|e.to_string())?;
            return if code == 0 { Ok(()) } else { Err(format!("VPN command exited with code {code}")) };
        }
    }
    let mut child = command("powershell.exe").args(["-NoProfile","-NonInteractive","-EncodedCommand",&encoded]).spawn().map_err(|e|e.to_string())?;
    let started = Instant::now();
    loop {
        if let Some(status) = child.try_wait().map_err(|e|e.to_string())? {
            return if status.success() { Ok(()) } else { Err(format!("VPN command exited with code {}",status.code().unwrap_or(-1))) };
        }
        if started.elapsed() >= Duration::from_secs(30) { let _ = child.kill(); let _ = child.wait(); return Err("VPN command exceeded 30 seconds".into()); }
        std::thread::sleep(Duration::from_millis(50));
    }
}

pub fn item(path: &Path) -> Value {
    let metadata = std::fs::metadata(path).ok();
    let directory = metadata.as_ref().map(|m| m.is_dir()).unwrap_or(false);
    json!({"path":path.to_string_lossy(),"name":path.file_stem().unwrap_or_default().to_string_lossy(),"isDir":directory,"kind":if directory{"folder"}else{"file"},"icon":null,"exists":metadata.is_some(),"size":metadata.map(|m|m.len()).unwrap_or(0)})
}

fn collect(dir: &Path, depth: usize, max: usize, out: &mut Vec<Value>, query: Option<&str>, shortcuts: bool) {
    if out.len() >= max || depth == 0 { return; }
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            if out.len() >= max { break; }
            let path = entry.path();
            // Do not traverse symlinks/junctions or hidden dependency trees.
            let ty = match entry.file_type() { Ok(t) => t, Err(_) => continue };
            if ty.is_symlink() { continue; }
            let name = entry.file_name().to_string_lossy().to_lowercase();
            if ["node_modules", ".git", "target", ".obsidian"].contains(&name.as_str()) { continue; }
            if ty.is_dir() {
                if !shortcuts && query.map(|q| name.contains(q)).unwrap_or(true) { out.push(item(&path)); }
                collect(&path, depth-1, max, out, query, shortcuts);
            } else if (!shortcuts || path.extension().map(|e| e.eq_ignore_ascii_case("lnk") || e.eq_ignore_ascii_case("url")).unwrap_or(false)) && query.map(|q| name.contains(q)).unwrap_or(true) {
                out.push(item(&path));
            }
        }
    }
}

fn desktop_apps() -> Vec<Value> {
    let mut out = Vec::new();
    for base in [std::env::var_os("APPDATA").map(PathBuf::from), std::env::var_os("PROGRAMDATA").map(PathBuf::from)].into_iter().flatten() {
        let programs = ["Microsoft", "Windows", "Start Menu", "Programs"].iter()
            .fold(base, |directory, folder| directory.join(folder));
        collect(&programs, 6, 2000, &mut out, None, true);
    }
    use windows::Win32::UI::Shell::{FOLDERID_Desktop, FOLDERID_PublicDesktop, KF_FLAG_DEFAULT, SHGetKnownFolderPath};
    for folder in [FOLDERID_Desktop, FOLDERID_PublicDesktop] {
        // Windows resolves redirected desktops, including OneDrive.
        let directory = unsafe {
            let Ok(path) = SHGetKnownFolderPath(&folder, KF_FLAG_DEFAULT, None) else { continue; };
            let directory = path.to_string().map(PathBuf::from);
            windows::Win32::System::Com::CoTaskMemFree(Some(path.0.cast()));
            directory
        };
        if let Ok(directory) = directory {
            collect(&directory, 1, 2000, &mut out, None, true);
        }
    }
    out.sort_by(|a,b| a["name"].as_str().unwrap_or_default().cmp(b["name"].as_str().unwrap_or_default()));
    out.dedup_by(|a,b| a["path"] == b["path"]);
    out
}

/// Read a shortcut's launch target without resolving it over the network or
/// invoking the target. Arguments and working directory distinguish shortcuts
/// for different profiles of the same program.
fn shortcut_identity(path: &str) -> Option<String> {
    use windows::Win32::System::Com::{CoCreateInstance, IPersistFile, CLSCTX_INPROC_SERVER, STGM_READ};
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink, SLGP_RAWPATH};
    if !Path::new(path).extension().is_some_and(|value| value.eq_ignore_ascii_case("lnk")) {
        return None;
    }
    let path: Vec<_> = path.replace('/', "\\").encode_utf16().chain(Some(0)).collect();
    let read = |buffer: &[u16]| String::from_utf16_lossy(&buffer[..buffer.iter().position(|value| *value == 0).unwrap_or(buffer.len())]);
    let _apartment = crate::audio::ComApartment::new().ok()?;
    unsafe {
        let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).ok()?;
        let file: IPersistFile = link.cast().ok()?;
        file.Load(PCWSTR(path.as_ptr()), STGM_READ).ok()?;
        let mut buffer = vec![0u16; 32768];
        link.GetPath(&mut buffer, std::ptr::null_mut(), SLGP_RAWPATH.0 as u32).ok()?;
        let target = read(&buffer).replace('/', "\\").to_lowercase();
        if target.is_empty() { return None; }
        buffer.fill(0);
        link.GetArguments(&mut buffer).ok()?;
        let args = read(&buffer);
        buffer.fill(0);
        link.GetWorkingDirectory(&mut buffer).ok()?;
        let working = read(&buffer).replace('/', "\\").to_lowercase();
        let default = Path::new(&target).parent().map(|parent| parent.to_string_lossy());
        let directory = if default.as_deref() == Some(&working) { "" } else { &working };
        Some(json!([target, args.trim(), directory]).to_string())
    }
}

pub fn launcher_identity(path: &str) -> String {
    shortcut_identity(path).unwrap_or_else(|| {
        let normalized = path.replace('/', "\\").to_lowercase();
        if Path::new(path).extension().is_some_and(|value| value.eq_ignore_ascii_case("exe")) {
            json!([normalized, "", ""]).to_string()
        } else { normalized }
    })
}

fn deduplicate_catalog(items: &mut Vec<Value>) {
    use std::collections::HashSet;
    let mut counts = HashMap::new();
    for item in items.iter() {
        if let Some(name) = item["name"].as_str() {
            *counts.entry(name.trim().to_lowercase()).or_insert(0usize) += 1;
        }
    }
    let mut seen = HashSet::new();
    items.retain_mut(|item| {
        let Some(name) = item["name"].as_str().map(|name| name.trim().to_lowercase()) else { return true; };
        if counts.get(&name).copied().unwrap_or(0) < 2 { return true; }
        let Some(path) = item["path"].as_str() else { return true; };
        let identity = launcher_identity(path);
        item["launchKey"] = json!(identity);
        seen.insert((name, identity))
    });
}

fn valid_aumid(aumid: &str) -> bool {
    aumid.len() <= 256 && aumid.split_once('!').is_some_and(|(family, app)| {
        !family.is_empty() && !app.is_empty() && aumid.chars().all(|c|c.is_ascii_alphanumeric() || "._!-".contains(c))
    })
}

unsafe fn shell_name(item: &windows::Win32::UI::Shell::IShellItem, mode: windows::Win32::UI::Shell::SIGDN) -> Option<String> {
    let raw = item.GetDisplayName(mode).ok()?;
    let result = raw.to_string().ok();
    windows::Win32::System::Com::CoTaskMemFree(Some(raw.0 as _));
    result
}

fn store_apps() -> Vec<Value> {
    use windows::Win32::UI::Shell::*;
    let Ok(_apartment) = crate::audio::ComApartment::new() else { return Vec::new(); };
    unsafe {
        let Ok(folder): Result<IShellItem, _> = SHCreateItemFromParsingName(w!("shell:AppsFolder"), None) else { return Vec::new(); };
        let Ok(items): Result<IEnumShellItems, _> = folder.BindToHandler(None, &BHID_EnumItems) else { return Vec::new(); };
        let mut output = Vec::new();
        for _ in 0..2000 {
            let mut fetched = 0;
            let mut next = [None];
            if items.Next(&mut next, Some(&mut fetched)).is_err() || fetched == 0 { break; }
            let Some(item) = next[0].take() else { continue; };
            let Some(aumid) = shell_name(&item, SIGDN_PARENTRELATIVEPARSING).filter(|id|valid_aumid(id)) else { continue; };
            let name = shell_name(&item, SIGDN_NORMALDISPLAY).unwrap_or_else(||aumid.clone());
            output.push(json!({"path":format!("{APPS_PREFIX}{aumid}"),"name":name,"aumid":aumid,"isDir":false,"kind":"app","icon":null,"exists":true,"size":0}));
        }
        output
    }
}

/// Cache inventory on demand; the HUD never scans Start Menu/AppX in a timer.
pub fn apps() -> Vec<Value> {
    let mut cache = APPS_CACHE.lock().unwrap_or_else(|e|e.into_inner());
    if let Some((at, items)) = cache.as_ref() { if at.elapsed() < Duration::from_secs(60) { return items.clone(); } }
    let mut items = desktop_apps();
    items.extend(store_apps());
    items.sort_by(|a,b|a["name"].as_str().unwrap_or_default().to_lowercase().cmp(&b["name"].as_str().unwrap_or_default().to_lowercase()));
    items.dedup_by(|a,b|a["path"] == b["path"]);
    deduplicate_catalog(&mut items);
    *cache = Some((Instant::now(), items.clone()));
    items
}

pub fn app_item(path: &str) -> Result<Value, String> {
    if path.starts_with(APPS_PREFIX) {
        return apps().into_iter().find(|item|item["path"].as_str() == Some(path)).ok_or_else(||"Store app is no longer installed".into());
    }
    let local = Path::new(path);
    if !local.exists() { return Err(format!("File does not exist: {path}")); }
    let mut value = item(local);
    value["launchKey"] = json!(launcher_identity(path));
    Ok(value)
}

fn launch_store(aumid: &str) -> Result<(), String> {
    use windows::Win32::{System::Com::{CoCreateInstance, CLSCTX_LOCAL_SERVER}, UI::Shell::{ApplicationActivationManager, IApplicationActivationManager, AO_NONE}};
    if !valid_aumid(aumid) { return Err("Invalid Store application ID".into()); }
    let _apartment = crate::audio::ComApartment::new()?;
    let wide: Vec<_> = aumid.encode_utf16().chain(Some(0)).collect();
    unsafe {
        let manager: IApplicationActivationManager = CoCreateInstance(&ApplicationActivationManager, None, CLSCTX_LOCAL_SERVER).map_err(|e|e.to_string())?;
        manager.ActivateApplication(PCWSTR(wide.as_ptr()), PCWSTR::null(), AO_NONE).map(|_|()).map_err(|e|e.to_string())
    }
}

fn expand_env(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(start) = rest.find('%') {
        out.push_str(&rest[..start]);
        let after = &rest[start + 1..];
        if let Some(end) = after.find('%') {
            let var = &after[..end];
            if !var.is_empty() {
                if let Ok(val) = std::env::var(var) {
                    out.push_str(&val);
                    rest = &after[end + 1..];
                    continue;
                }
            }
            out.push('%');
            out.push_str(var);
            out.push('%');
            rest = &after[end + 1..];
        } else {
            out.push('%');
            rest = after;
            break;
        }
    }
    out.push_str(rest);
    out
}

/// Parses a Windows `.url` internet shortcut (including Steam/Epic game shortcuts).
pub fn parse_url_shortcut(path: &str) -> (Option<String>, Option<String>, i32) {
    let Ok(text) = std::fs::read_to_string(path) else { return (None, None, 0); };
    let mut url = None;
    let mut icon_file = None;
    let mut icon_index = 0i32;
    for line in text.lines() {
        let trimmed = line.trim();
        if let Some((k, v)) = trimmed.split_once('=') {
            let key = k.trim().to_ascii_lowercase();
            let val = v.trim().trim_matches('"');
            match key.as_str() {
                "url" if !val.is_empty() => url = Some(val.to_owned()),
                "iconfile" if !val.is_empty() => {
                    let expanded = expand_env(val).replace('/', "\\");
                    icon_file = Some(expanded);
                }
                "iconindex" => icon_index = val.parse::<i32>().unwrap_or(0),
                _ => {}
            }
        }
    }
    (url, icon_file, icon_index)
}

fn direct_image_icon(path: &str) -> Option<String> {
    let ext = Path::new(path).extension()?.to_string_lossy().to_ascii_lowercase();
    if !["ico", "png", "jpg", "jpeg", "webp"].contains(&ext.as_str()) { return None; }
    let img = image::open(path).ok()?.thumbnail(64, 64).into_rgba8();
    crate::capture::data_url(&img).ok()
}

unsafe fn bitmap_to_data_url(bitmap: windows::Win32::Graphics::Gdi::HBITMAP) -> Option<String> {
    use windows::Win32::Graphics::Gdi::*;
    let mut details = BITMAP::default();
    if GetObjectW(bitmap, std::mem::size_of::<BITMAP>() as i32, Some(&mut details as *mut _ as _)) == 0 { return None; }
    let (width, height) = (details.bmWidth, details.bmHeight.abs());
    if width <= 0 || height <= 0 || width > 256 || height > 256 { return None; }
    let mut info = BITMAPINFO::default();
    info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    info.bmiHeader.biWidth = width;
    info.bmiHeader.biHeight = -height;
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;
    info.bmiHeader.biCompression = BI_RGB.0;
    let mut bytes = vec![0u8; width as usize * height as usize * 4];
    let dc = GetDC(None);
    if dc.is_invalid() { return None; }
    let rows = GetDIBits(dc, bitmap, 0, height as u32, Some(bytes.as_mut_ptr() as _), &mut info, DIB_RGB_COLORS);
    ReleaseDC(None, dc);
    if rows != height { return None; }
    let has_alpha = bytes.chunks_exact(4).any(|pixel| pixel[3] != 0);
    for pixel in bytes.chunks_exact_mut(4) {
        pixel.swap(0, 2);
        if !has_alpha { pixel[3] = 255; }
        else if pixel[3] > 0 && pixel[3] < 255 {
            for channel in 0..3 { pixel[channel] = ((pixel[channel] as u32 * 255 / pixel[3] as u32).min(255)) as u8; }
        }
    }
    let image = image::RgbaImage::from_raw(width as u32, height as u32, bytes)?;
    crate::capture::data_url(&image::imageops::thumbnail(&image, 64, 64)).ok()
}

unsafe fn hicon_to_data_url(hicon: windows::Win32::UI::WindowsAndMessaging::HICON) -> Option<String> {
    use windows::Win32::{Graphics::Gdi::*, UI::WindowsAndMessaging::{GetIconInfo, ICONINFO}};
    if hicon.is_invalid() { return None; }
    let mut info = ICONINFO::default();
    if GetIconInfo(hicon, &mut info).is_err() { return None; }
    let result = (|| {
        let color = info.hbmColor;
        if !color.is_invalid() {
            let mut details = BITMAP::default();
            if GetObjectW(color, std::mem::size_of::<BITMAP>() as i32, Some(&mut details as *mut _ as _)) == 0 { return None; }
            let (width, height) = (details.bmWidth, details.bmHeight.abs());
            if width <= 0 || height <= 0 || width > 256 || height > 256 { return None; }
            let mut bmi = BITMAPINFO::default();
            bmi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
            bmi.bmiHeader.biWidth = width;
            bmi.bmiHeader.biHeight = -height;
            bmi.bmiHeader.biPlanes = 1;
            bmi.bmiHeader.biBitCount = 32;
            bmi.bmiHeader.biCompression = BI_RGB.0;
            let dc = GetDC(None);
            if dc.is_invalid() { return None; }
            let mut bytes = vec![0u8; width as usize * height as usize * 4];
            let rows = GetDIBits(dc, color, 0, height as u32, Some(bytes.as_mut_ptr() as _), &mut bmi, DIB_RGB_COLORS);
            let mut has_alpha = bytes.chunks_exact(4).any(|p| p[3] != 0);
            if !has_alpha && !info.hbmMask.is_invalid() {
                let mut mask_bytes = vec![0u8; width as usize * height as usize * 4];
                let mrows = GetDIBits(dc, info.hbmMask, 0, height as u32, Some(mask_bytes.as_mut_ptr() as _), &mut bmi, DIB_RGB_COLORS);
                if mrows == height {
                    for (px, mp) in bytes.chunks_exact_mut(4).zip(mask_bytes.chunks_exact(4)) {
                        px[3] = if mp[0] == 0 { 255 } else { 0 };
                    }
                    has_alpha = true;
                }
            }
            ReleaseDC(None, dc);
            if rows != height { return None; }
            for px in bytes.chunks_exact_mut(4) {
                px.swap(0, 2);
                if !has_alpha { px[3] = 255; }
            }
            let image = image::RgbaImage::from_raw(width as u32, height as u32, bytes)?;
            if image.pixels().all(|p| p[3] == 0) { return None; }
            return crate::capture::data_url(&image::imageops::thumbnail(&image, 64, 64)).ok();
        }
        None
    })();
    if !info.hbmColor.is_invalid() { let _ = DeleteObject(info.hbmColor); }
    if !info.hbmMask.is_invalid() { let _ = DeleteObject(info.hbmMask); }
    result
}

fn extract_icon_from_binary(path: &str, index: i32) -> Option<String> {
    use windows::Win32::UI::{Shell::ExtractIconExW, WindowsAndMessaging::{DestroyIcon, HICON}};
    let wide: Vec<u16> = path.encode_utf16().chain(Some(0)).collect();
    unsafe {
        let mut large = HICON::default();
        let count = ExtractIconExW(PCWSTR(wide.as_ptr()), index, Some(&mut large), None, 1);
        if count > 0 && !large.is_invalid() {
            let res = hicon_to_data_url(large);
            let _ = DestroyIcon(large);
            return res;
        }
    }
    None
}

fn shgetfileinfo_icon(path: &str) -> Option<String> {
    use windows::Win32::UI::{Shell::{SHGetFileInfoW, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON}, WindowsAndMessaging::DestroyIcon};
    let wide: Vec<u16> = path.encode_utf16().chain(Some(0)).collect();
    unsafe {
        let mut info = SHFILEINFOW::default();
        let ok = SHGetFileInfoW(PCWSTR(wide.as_ptr()), windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES(0), Some(&mut info), std::mem::size_of::<SHFILEINFOW>() as u32, SHGFI_ICON | SHGFI_LARGEICON);
        if ok != 0 && !info.hIcon.is_invalid() {
            let res = hicon_to_data_url(info.hIcon);
            let _ = DestroyIcon(info.hIcon);
            return res;
        }
    }
    None
}

fn lnk_icon_location_and_target(path: &str) -> (Option<(String, i32)>, Option<String>) {
    use windows::Win32::System::Com::{CoCreateInstance, IPersistFile, CLSCTX_INPROC_SERVER, STGM_READ};
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink, SLGP_RAWPATH};
    let wide: Vec<_> = path.replace('/', "\\").encode_utf16().chain(Some(0)).collect();
    let read = |buffer: &[u16]| String::from_utf16_lossy(&buffer[..buffer.iter().position(|value| *value == 0).unwrap_or(buffer.len())]);
    unsafe {
        let Ok(link): Result<IShellLinkW, _> = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER) else { return (None, None); };
        let Ok(file): Result<IPersistFile, _> = link.cast() else { return (None, None); };
        if file.Load(PCWSTR(wide.as_ptr()), STGM_READ).is_err() { return (None, None); }
        let mut icon_buf = vec![0u16; 32768];
        let mut icon_idx = 0i32;
        let icon_loc = if link.GetIconLocation(&mut icon_buf, &mut icon_idx).is_ok() {
            let raw = expand_env(&read(&icon_buf)).replace('/', "\\");
            (!raw.trim().is_empty()).then_some((raw, icon_idx))
        } else { None };
        let mut target_buf = vec![0u16; 32768];
        let target = if link.GetPath(&mut target_buf, std::ptr::null_mut(), SLGP_RAWPATH.0 as u32).is_ok() {
            let raw = expand_env(&read(&target_buf)).replace('/', "\\");
            (!raw.trim().is_empty()).then_some(raw)
        } else { None };
        (icon_loc, target)
    }
}

fn resolve_target_executable(path: &str) -> Option<String> {
    if path.starts_with(APPS_PREFIX) || path.starts_with("http://") || path.starts_with("https://") {
        return None;
    }
    let ext = Path::new(path).extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    if ext == "exe" {
        return Some(path.replace('/', "\\").to_lowercase());
    }
    if ext == "lnk" {
        let target = std::thread::spawn({
            let path = path.to_owned();
            move || {
                let _apartment = crate::audio::ComApartment::sta().ok()?;
                lnk_icon_location_and_target(&path).1
            }
        }).join().ok().flatten()?;
        if target.to_lowercase().ends_with(".exe") {
            return Some(target.to_lowercase());
        }
    }
    None
}

/// If a window for the launcher target is already open, restore and focus it like the Windows taskbar.
pub fn focus_existing_app(path: &str) -> bool {
    let Some(target_exe) = resolve_target_executable(path) else { return false; };
    let target_name = Path::new(&target_exe).file_name().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
    if target_name.is_empty() { return false; }
    use windows::Win32::{
        Foundation::{BOOL, CloseHandle, HWND, LPARAM},
        Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED},
        System::Threading::{AttachThreadInput, GetCurrentThreadId, OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION},
        UI::WindowsAndMessaging::*,
    };
    struct Search { target_exe: String, target_name: String, self_pid: u32, found: Option<HWND> }
    unsafe extern "system" fn enum_proc(hwnd: HWND, param: LPARAM) -> BOOL {
        let s = &mut *(param.0 as *mut Search);
        if !IsWindowVisible(hwnd).as_bool() { return BOOL(1); }
        let ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        if (ex & WS_EX_TOOLWINDOW.0 as isize) != 0 { return BOOL(1); }
        if GetWindow(hwnd, GW_OWNER).is_ok_and(|o| !o.0.is_null()) { return BOOL(1); }
        let mut cloaked = 0u32;
        if DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &mut cloaked as *mut _ as _, std::mem::size_of::<u32>() as u32).is_ok() && cloaked != 0 {
            return BOOL(1);
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == 0 || pid == s.self_pid { return BOOL(1); }
        let mut matched = false;
        if let Ok(handle) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
            let mut buf = [0u16; 1024];
            let mut len = buf.len() as u32;
            if QueryFullProcessImageNameW(handle, PROCESS_NAME_WIN32, windows::core::PWSTR(buf.as_mut_ptr()), &mut len).is_ok() && len > 0 {
                let full = String::from_utf16_lossy(&buf[..len as usize]).replace('/', "\\").to_lowercase();
                if full == s.target_exe || Path::new(&full).file_name().is_some_and(|n| n.to_string_lossy().to_lowercase() == s.target_name) {
                    matched = true;
                }
            }
            let _ = CloseHandle(handle);
        } else if let Some(name) = process_name_by_snapshot(pid) {
            if name.to_lowercase() == s.target_name { matched = true; }
        }
        if matched {
            s.found = Some(hwnd);
            return BOOL(0);
        }
        BOOL(1)
    }
    let mut search = Search { target_exe, target_name, self_pid: std::process::id(), found: None };
    unsafe {
        let _ = EnumWindows(Some(enum_proc), LPARAM((&mut search as *mut Search) as isize));
        if let Some(hwnd) = search.found {
            if IsIconic(hwnd).as_bool() {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            } else {
                let _ = ShowWindow(hwnd, SW_SHOW);
            }
            let fg = GetForegroundWindow();
            let fg_tid = if !fg.0.is_null() { GetWindowThreadProcessId(fg, None) } else { 0 };
            let target_tid = GetWindowThreadProcessId(hwnd, None);
            let cur_tid = GetCurrentThreadId();
            let attach_fg = fg_tid != 0 && fg_tid != cur_tid && AttachThreadInput(fg_tid, cur_tid, true).as_bool();
            let attach_tgt = target_tid != 0 && target_tid != cur_tid && target_tid != fg_tid && AttachThreadInput(target_tid, cur_tid, true).as_bool();
            let _ = AllowSetForegroundWindow(ASFW_ANY);
            let _ = BringWindowToTop(hwnd);
            let _ = SetForegroundWindow(hwnd);
            if attach_tgt { let _ = AttachThreadInput(target_tid, cur_tid, false); }
            if attach_fg { let _ = AttachThreadInput(fg_tid, cur_tid, false); }
            return true;
        }
    }
    false
}

fn shell_icon_on_sta(path: &str) -> Option<String> {
    use windows::Win32::{Foundation::SIZE, Graphics::Gdi::DeleteObject, UI::Shell::*};
    let ext = Path::new(path).extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    if let Some(direct) = direct_image_icon(path) { return Some(direct); }
    if ext == "url" {
        let (_, icon_file, icon_index) = parse_url_shortcut(path);
        if let Some(file) = icon_file {
            if let Some(direct) = direct_image_icon(&file) { return Some(direct); }
            if let Some(extracted) = extract_icon_from_binary(&file, icon_index) { return Some(extracted); }
            if let Some(sh) = shgetfileinfo_icon(&file) { return Some(sh); }
        }
    }
    let wide: Vec<_> = path.encode_utf16().chain(Some(0)).collect();
    unsafe {
        if let Ok(shell) = SHCreateItemFromParsingName::<_, _, IShellItem>(PCWSTR(wide.as_ptr()), None) {
            if let Ok(factory) = shell.cast::<IShellItemImageFactory>() {
                if let Ok(bitmap) = factory.GetImage(SIZE { cx: 64, cy: 64 }, SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK) {
                    let result = bitmap_to_data_url(bitmap);
                    let _ = DeleteObject(bitmap);
                    if result.is_some() { return result; }
                }
            }
        }
    }
    if ext == "lnk" {
        let (icon_loc, target) = lnk_icon_location_and_target(path);
        if let Some((icon_path, idx)) = icon_loc {
            if let Some(direct) = direct_image_icon(&icon_path) { return Some(direct); }
            if let Some(extracted) = extract_icon_from_binary(&icon_path, idx) { return Some(extracted); }
            if let Some(sh) = shgetfileinfo_icon(&icon_path) { return Some(sh); }
        }
        if let Some(target_path) = target {
            if let Some(extracted) = extract_icon_from_binary(&target_path, 0) { return Some(extracted); }
            if let Some(sh) = shgetfileinfo_icon(&target_path) { return Some(sh); }
        }
    }
    extract_icon_from_binary(path, 0).or_else(|| shgetfileinfo_icon(path))
}

fn shell_icon(path: &str) -> (Option<String>, bool) {
    if let Ok(_apartment) = crate::audio::ComApartment::sta() {
        return (shell_icon_on_sta(path), true);
    }
    // Current thread is already MTA (e.g. tokio spawn_blocking pool); run Shell icon APIs on a clean STA thread.
    let owned = path.to_owned();
    let result = std::thread::Builder::new()
        .name("woods-shell-icon".into())
        .spawn(move || {
            let Ok(_apartment) = crate::audio::ComApartment::sta() else { return (None, false); };
            (shell_icon_on_sta(&owned), true)
        })
        .ok()
        .and_then(|handle| handle.join().ok())
        .unwrap_or((None, false));
    result
}

/// Resolve native executable, shortcut and packaged-app icons only when requested.
pub fn icon(path: &str) -> Option<String> {
    if path.is_empty() || path.len() > 32768 || path.contains('\0') { return None; }
    // SHCreateItemFromParsingName needs Windows separators for filesystem paths.
    // Existing launcher entries may have been saved with mixed separators.
    let normalized;
    let path = if Path::new(path).is_absolute() && path.contains('/') {
        normalized = path.replace('/', "\\");
        normalized.as_str()
    } else { path };
    {
        let cache = ICON_CACHE.lock().unwrap_or_else(|e|e.into_inner());
        if let Some((at, result)) = cache.as_ref().and_then(|entries|entries.get(path)) {
            if at.elapsed() < Duration::from_secs(if result.is_some() {300} else {5}) { return result.clone(); }
        }
    }
    let (result, cacheable) = shell_icon(path);
    if cacheable {
        let mut cache = ICON_CACHE.lock().unwrap_or_else(|e|e.into_inner());
        let entries = cache.get_or_insert_with(HashMap::new);
        if entries.len() >= 256 { entries.retain(|_,(at,_)|at.elapsed() < Duration::from_secs(30)); if entries.len() >= 256 { entries.clear(); } }
        entries.insert(path.into(), (Instant::now(),result.clone()));
    }
    result
}

pub fn recent() -> Vec<Value> {
    let mut out = Vec::new();
    if let Some(base) = std::env::var_os("APPDATA") {
        collect(&PathBuf::from(base).join("Microsoft/Windows/Recent"), 1, 100, &mut out, None, true);
    }
    out
}

pub fn search_files(query: &str, folders: &[String]) -> Vec<Value> {
    if query.trim().len() < 2 { return Vec::new(); }
    let q = query.to_lowercase();
    let mut out = Vec::new();
    let defaults = std::env::var_os("USERPROFILE").map(|h| vec![PathBuf::from(&h).join("Desktop"),PathBuf::from(&h).join("Documents"),PathBuf::from(&h).join("Downloads")]).unwrap_or_default();
    let paths: Vec<PathBuf> = if folders.is_empty() { defaults } else { folders.iter().map(PathBuf::from).collect() };
    for path in paths { collect(&path, 4, 60, &mut out, Some(&q), false); }
    out
}

pub fn pick_files() -> Result<Vec<String>, String> {
    pick_files_for(windows::Win32::Foundation::HWND::default(), false)
}

pub fn pick_files_for(owner: windows::Win32::Foundation::HWND, preserve_shortcuts: bool) -> Result<Vec<String>, String> {
    use windows::Win32::{Foundation::ERROR_CANCELLED, System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER}, UI::Shell::{FileOpenDialog, IFileOpenDialog, FOS_ALLOWMULTISELECT, FOS_FILEMUSTEXIST, FOS_NODEREFERENCELINKS, SIGDN_FILESYSPATH}};
    let _apartment = crate::audio::ComApartment::sta()?;
    unsafe {
        let dialog: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER).map_err(|e| e.to_string())?;
        let mut opts = dialog.GetOptions().map_err(|e| e.to_string())? | FOS_ALLOWMULTISELECT | FOS_FILEMUSTEXIST;
        if preserve_shortcuts { opts |= FOS_NODEREFERENCELINKS; }
        dialog.SetOptions(opts).map_err(|e| e.to_string())?;
        if let Err(error) = dialog.Show(owner) {
            if error.code() == ERROR_CANCELLED.to_hresult() { return Ok(vec![]); }
            return Err(error.to_string());
        }
        let results = dialog.GetResults().map_err(|e| e.to_string())?;
        let mut files = Vec::new();
        for i in 0..results.GetCount().map_err(|e| e.to_string())? {
            if let Ok(item) = results.GetItemAt(i) {
                if let Ok(name) = item.GetDisplayName(SIGDN_FILESYSPATH) {
                    let path = name.to_string();
                    windows::Win32::System::Com::CoTaskMemFree(Some(name.0 as _));
                    files.push(path.map_err(|e| e.to_string())?);
                }
            }
        }
        Ok(files)
    }
}

pub fn autostart(enabled: bool) -> Result<(), String> {
    use windows::Win32::System::Registry::{RegCreateKeyExW, RegSetValueExW, RegDeleteValueW, RegCloseKey, HKEY_CURRENT_USER, HKEY, KEY_SET_VALUE, REG_OPTION_NON_VOLATILE, REG_SZ};
    unsafe {
        let mut key = HKEY::default();
        RegCreateKeyExW(HKEY_CURRENT_USER, w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run"), 0, None, REG_OPTION_NON_VOLATILE, KEY_SET_VALUE, None, &mut key, None).ok().map_err(|e| e.to_string())?;
        let result = if enabled {
            let executable = std::env::current_exe().map_err(|e|e.to_string())?;
            let text = format!("\"{}\"", executable.display());
            let data: Vec<u16> = text.encode_utf16().chain(Some(0)).collect();
            let bytes = std::slice::from_raw_parts(data.as_ptr() as *const u8, data.len()*2);
            RegSetValueExW(key, w!("WoodsIsland"), 0, REG_SZ, Some(bytes)).ok().map_err(|e|e.to_string())
        } else {
            let status = RegDeleteValueW(key, w!("WoodsIsland"));
            if status.0 == 2 { Ok(()) } else { status.ok().map_err(|e|e.to_string()) }
        };
        let _ = RegCloseKey(key);
        result
    }
}

fn radio_states() -> (Option<bool>, Option<bool>) {
    let mut states = (None, None);
    let Ok(_apartment) = crate::audio::WinRtApartment::new() else { return states; };
    let Ok(radios) = windows::Devices::Radios::Radio::GetRadiosAsync().and_then(|op| op.get()) else { return states; };
    use windows::Devices::Radios::{RadioKind, RadioState};
    for radio in &radios {
        let (Ok(kind), Ok(state)) = (radio.Kind(), radio.State()) else { continue; };
        let slot = if kind == RadioKind::WiFi { &mut states.0 }
            else if kind == RadioKind::Bluetooth { &mut states.1 } else { continue; };
        *slot = Some(slot.unwrap_or(false) || state == RadioState::On);
    }
    states
}

pub fn radio_set(kind: windows::Devices::Radios::RadioKind, on: bool) -> Result<(), String> {
    let _apartment = crate::audio::WinRtApartment::new()?;
    use windows::Devices::Radios::{Radio, RadioState, RadioAccessStatus};
    let radios = Radio::GetRadiosAsync().map_err(|e|e.to_string())?.get().map_err(|e|e.to_string())?;
    for radio in &radios {
        if radio.Kind().map_err(|e|e.to_string())? == kind {
            let status = radio.SetStateAsync(if on { RadioState::On } else { RadioState::Off }).map_err(|e|e.to_string())?.get().map_err(|e|e.to_string())?;
            return if status == RadioAccessStatus::Allowed { Ok(()) } else { Err("Windows denied radio access. Use Windows network/Bluetooth settings.".into()) };
        }
    }
    Err("This computer has no such radio adapter".into())
}

pub fn controls() -> Value {
    use windows::Win32::System::Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD};
    let mut light = 0u32;
    let mut size = 4u32;
    let dark = unsafe { RegGetValueW(HKEY_CURRENT_USER, w!("Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"), w!("AppsUseLightTheme"), RRF_RT_REG_DWORD, None, Some(&mut light as *mut _ as _), Some(&mut size)).is_ok() }.then_some(light == 0);
    let (wifi, bluetooth) = radio_states();
    let ethernet = crate::network::ethernet_adapter();
    json!({"wifi":wifi,"bluetooth":bluetooth,"ethernet":ethernet.as_ref().map(|a|a["connected"].as_bool().unwrap_or(false)),"ethernetAdapter":ethernet,"dark":dark,"canSleep":unsafe{windows::Win32::System::Power::IsPwrSuspendAllowed().as_bool()},"vpns":[]})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn packaged_ids_accept_real_ids_and_reject_paths_and_arguments() {
        assert!(valid_aumid("Microsoft.WindowsCalculator_8wekyb3d8bbwe!App"));
        assert!(valid_aumid("Vendor.App_xyz!Desktop.App"));
        for id in ["", "App", "!App", "Family!", "Family!App --flag", "Family!../App", "Family!App\\other", "Family!App\0hidden"] { assert!(!valid_aumid(id),"{id:?}"); }
        assert!(!valid_aumid(&format!("{}!App","a".repeat(257))));
    }
    #[test]
    fn executable_icons_are_native_png_and_cached() {
        let root=std::env::var("WINDIR").unwrap_or_else(|_|"C:\\Windows".into());
        let path=format!("{root}\\System32\\notepad.exe");
        let first=icon(&path).expect("Windows Notepad should have a native executable icon");
        assert!(first.starts_with("data:image/png;base64,"));
        assert_eq!(icon(&path),Some(first));
        assert!(icon("missing-island-icon.exe").is_none());
    }
    #[test]
    fn inventory_does_not_follow_dependency_trees() {
        let base = std::env::temp_dir().join(format!("woods-inventory-{}",std::process::id()));
        std::fs::create_dir_all(base.join("node_modules")).unwrap();
        std::fs::write(base.join("actual.txt"),"a").unwrap();
        std::fs::write(base.join("node_modules/hidden.txt"),"b").unwrap();
        let mut out=Vec::new(); collect(&base,4,100,&mut out,Some("txt"),false);
        assert_eq!(out.len(),1); assert_eq!(out[0]["name"],"actual");
        std::fs::remove_dir_all(base).unwrap();
    }
}
