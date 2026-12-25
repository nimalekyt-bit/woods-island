//! Local, deliberately small support data. No paths, document names or secret values.
use serde_json::{json, Value};
use crate::AppState;

pub fn summary(state: &AppState) -> Value {
    let settings = state.settings.lock().unwrap().clone();
    let english = settings["language"] == "en";
    let text = |ru: &str, en: &str| if english { en.to_owned() } else { ru.to_owned() };
    let mut modules = Vec::new();
    let mut add = |id: &str, status: &str, detail: String| modules.push(json!({"id":id,"status":status,"detail":detail}));
    add("webview", "ready", text("Интерфейс работает на WebView2.", "The interface is running on WebView2."));
    let media = crate::media::get_current_media();
    add("media", if media.is_none() { "unavailable" } else { "ready" }, text(
        "Spotify, Яндекс Музыка, браузеры, AIMP и другие плееры работают автоматически через медиасессию Windows.",
        "Spotify, Yandex Music, browsers, AIMP and other players work automatically via Windows media sessions.",
    ));
    let bridge = crate::music_bridge::diagnostics();
    if bridge["connected"] == true || bridge["problem"].is_string() {
        add("yandex", if bridge["connected"] == true { "ready" } else { "error" }, text(
            "Подключён локальный медиамост (Sefirah или внешний коннектор). Обычные плееры Windows работают и без него.",
            "Local media bridge is active (Sefirah or external connector). Standard Windows players work without it.",
        ));
    }
    add("ffmpeg", if crate::recorder::executable().is_ok() { "ready" } else { "unavailable" },
        text("Инструменты записи входят в Setup и полный portable-архив.", "Recording tools are included in Setup and the complete portable archive."));
    let ai_configured = !settings["aiBaseUrl"].as_str().unwrap_or_default().is_empty() && !settings["aiModel"].as_str().unwrap_or_default().is_empty();
    add("ai", if ai_configured { "ready" } else { "notConfigured" }, text("Проверку ответа модели запускай в настройках ИИ. Здесь проверена только конфигурация.", "Run the model response test in AI settings. Only the configuration is checked here."));
    add("obs", if settings["obsStatus"] == true { "ready" } else { "notConfigured" }, text("Статус соединения показан на панели OBS; эта строка проверяет включение интеграции.", "The OBS panel shows its connection status; this row checks whether the integration is enabled."));
    add("notifications", if crate::notifications::access() { "ready" } else { "notConfigured" }, text("Разрешение Windows запрашивается отдельно в настройках событий.", "Windows permission is requested separately in event settings."));
    let connections = crate::agents::connections();
    let hooks = connections.as_object().is_some_and(|items| items.values().any(|v| v == "on"));
    add("agents", if hooks { "ready" } else { "notConfigured" }, text("Hooks настраиваются отдельно и требуют Node.js. Базовому приложению он не нужен.", "Hooks are configured separately and require Node.js. The base app does not need it."));
    add("hotkeys", if state.hotkey_errors.lock().unwrap().is_empty() { "ready" } else { "error" }, text("Конфликты сочетаний показаны в настройках горячих клавиш.", "Shortcut conflicts are shown in hotkey settings."));
    add("clipboard", if state.clipboard_store.is_temporary() { "error" } else { "ready" }, if state.clipboard_store.is_temporary() {
        text("История временная: исходная база сохранена. Проверь доступ к профилю и перезапусти приложение.", "History is temporary: the original database is preserved. Check profile access and restart the app.")
    } else { text("История сохраняется локально.", "History is stored locally.") });
    let recovery = crate::storage::recovery_warnings().into_iter().map(|message| json!({"kind":"storage","message":message})).collect::<Vec<_>>();
    json!({"version":env!("CARGO_PKG_VERSION"),"os":format!("Windows {}",std::env::consts::ARCH),
        "webview":tauri::webview_version().unwrap_or_else(|_|"unavailable".into()),"webAi":crate::webai::status(),"modules":modules,"recovery":recovery})
}

fn sanitize_log_line(line: &str) -> String {
    let mut out = line.to_owned();
    let lower = out.to_ascii_lowercase();
    if let Some(pos) = lower.find("bearer ") {
        let start = pos + "bearer ".len();
        let end = out[start..]
            .find(|c: char| c.is_whitespace() || matches!(c, '"' | '\'' | ',' | '}'))
            .map(|offset| start + offset)
            .unwrap_or(out.len());
        out.replace_range(start..end, "[redacted]");
    }
    for marker in ["api_key=", "apikey=", "token=", "authorization:", "sk-"] {
        let low = out.to_ascii_lowercase();
        if let Some(pos) = low.find(marker) {
            let start = if marker == "sk-" { pos } else { pos + marker.len() };
            let end = out[start..]
                .find(|c: char| c.is_whitespace() || matches!(c, '"' | '\'' | ',' | '}' | '&'))
                .map(|offset| start + offset)
                .unwrap_or(out.len());
            if end > start {
                out.replace_range(start..end, "[redacted]");
            }
        }
    }
    out
}

pub fn text_report(app: &tauri::AppHandle, state: &AppState) -> String {
    let settings = state.settings.lock().unwrap_or_else(|e| e.into_inner()).clone();
    let mut lines = Vec::new();
    lines.push(format!("Woods Island v{}", env!("CARGO_PKG_VERSION")));
    lines.push(format!("OS: Windows {} | WebView2: {}", std::env::consts::ARCH, tauri::webview_version().unwrap_or_else(|_| "unavailable".into())));
    let ocr_langs = crate::capture::ocr_available_languages()
        .map(|list| {
            list.iter()
                .filter_map(|v| v["tag"].as_str())
                .collect::<Vec<_>>()
                .join(", ")
        })
        .unwrap_or_else(|e| format!("unavailable ({e})"));
    lines.push(format!("OCR languages: {} (setting: {})", if ocr_langs.is_empty() { "none" } else { &ocr_langs }, settings["ocrLanguage"].as_str().unwrap_or("auto")));
    let monitors = app.available_monitors().map(|m| m.len()).unwrap_or(0);
    lines.push(format!("Monitors: {monitors}"));
    let flags = [
        "moduleMedia", "moduleShelf", "moduleLauncher", "moduleWeather",
        "showDownloads", "steamDownloads", "epicDownloads", "showPrivacy",
        "obsStatus", "discordRpc", "localApiEnabled", "snowScreen",
    ];
    let enabled_summary = flags
        .iter()
        .map(|key| format!("{key}={}", settings[*key].as_bool().map(|b| if b { "on" } else { "off" }).unwrap_or("default")))
        .collect::<Vec<_>>()
        .join(", ");
    lines.push(format!("Modules: {enabled_summary}"));
    let hotkey_errors = state.hotkey_errors.lock().unwrap_or_else(|e| e.into_inner()).len();
    lines.push(format!("Hotkey errors: {hotkey_errors}"));
    let recovery = crate::storage::recovery_warnings().len();
    lines.push(format!("Recovery warnings: {recovery}"));
    lines.push(String::new());
    lines.push("Recent app.log (last 40 lines):".into());
    let log_path = crate::storage::get_storage_dir().join("app.log");
    match std::fs::read_to_string(&log_path) {
        Ok(content) => {
            let tail: Vec<&str> = content.lines().rev().take(40).collect();
            for line in tail.into_iter().rev() {
                lines.push(sanitize_log_line(line));
            }
        }
        Err(_) => lines.push("(app.log unavailable)".into()),
    }
    lines.join("\n")
}
