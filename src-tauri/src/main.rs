#![windows_subsystem = "windows"]

fn webview2_installed() -> bool {
    if std::env::var_os("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER").is_some_and(|v| !v.is_empty()) {
        return true;
    }
    use windows::{
        core::{PCWSTR, w},
        Win32::System::Registry::{
            HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ, RegGetValueW,
        },
    };
    const KEYS: &[(HKEY, &str)] = &[
        (HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),
        (HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),
        (HKEY_CURRENT_USER, r"Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"),
    ];
    for (root, subkey) in KEYS {
        let wide: Vec<u16> = subkey.encode_utf16().chain(Some(0)).collect();
        let mut buf = [0u16; 128];
        let mut bytes = (buf.len() * 2) as u32;
        let status = unsafe {
            RegGetValueW(
                *root,
                PCWSTR(wide.as_ptr()),
                w!("pv"),
                RRF_RT_REG_SZ,
                None,
                Some(buf.as_mut_ptr().cast()),
                Some(&mut bytes),
            )
        };
        if status.is_ok() {
            let len = buf.iter().position(|c| *c == 0).unwrap_or(buf.len());
            let version = String::from_utf16_lossy(&buf[..len]);
            let trimmed = version.trim();
            if !trimmed.is_empty() && trimmed != "0.0.0.0" {
                return true;
            }
        }
    }
    false
}

fn ensure_webview2_or_prompt() -> bool {
    if webview2_installed() {
        return true;
    }
    woods_island_lib::app_log("Microsoft Edge WebView2 Runtime is missing; prompting user instead of crashing");
    use windows::{
        core::w,
        Win32::UI::{
            Shell::ShellExecuteW,
            WindowsAndMessaging::{IDYES, MB_ICONERROR, MB_YESNO, MessageBoxW, SW_SHOWNORMAL},
        },
    };
    let answer = unsafe {
        MessageBoxW(
            None,
            w!("Для запуска Woods Island требуется Microsoft Edge WebView2 Runtime.\nОткрыть официальную страницу загрузки Microsoft?\n\nMicrosoft Edge WebView2 Runtime is required to run Woods Island.\nOpen the official Microsoft download page?"),
            w!("Woods Island — WebView2 Runtime"),
            MB_YESNO | MB_ICONERROR,
        )
    };
    if answer == IDYES {
        unsafe {
            let _ = ShellExecuteW(
                None,
                w!("open"),
                w!("https://go.microsoft.com/fwlink/p/?LinkId=2124703"),
                None,
                None,
                SW_SHOWNORMAL,
            );
        }
    }
    false
}

fn main() {
    if let Err(error) = woods_island_lib::watchdog::wait_for_predecessor() {
        woods_island_lib::app_log(&format!("Recovery handoff refused: {error}"));
        return;
    }
    let args: Vec<String> = std::env::args().collect();
    if let Some(index) = args.iter().position(|arg| arg == "--g435-measure" || arg == "--g435-exit") {
        let result = if args.iter().any(|arg|arg=="--allow-audio-pause") {
            woods_island_lib::peripherals::g435_child(args.get(index+1).map(String::as_str).unwrap_or(""),args[index]=="--g435-exit")
        } else { serde_json::json!({"ok":false,"error":"g435ConfirmationRequired"}) };
        use std::io::Write;
        let _ = writeln!(std::io::stdout().lock(),"{result}");
        return;
    }
    if std::env::args().any(|arg| arg == "--peripheral-scan") {
        match woods_island_lib::peripherals::scan_payload() {
            Ok(snapshot) => {
                use std::io::Write;
                if writeln!(std::io::stdout().lock(), "{snapshot}").is_err() { std::process::exit(1); }
            }
            Err(_) => std::process::exit(1),
        }
        return;
    }
    if !ensure_webview2_or_prompt() {
        return;
    }
    std::panic::set_hook(Box::new(|info| {
        let msg = if let Some(s) = info.payload().downcast_ref::<String>() {
            s.clone()
        } else if let Some(s) = info.payload().downcast_ref::<&str>() {
            s.to_string()
        } else {
            format!("{:#?}", info)
        };
        let _ = std::fs::write("panic.log", format!("PANIC: {}\nLocation: {:?}", msg, info.location()));
    }));
    woods_island_lib::run();
}
