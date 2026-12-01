//! Native Windows Discord Rich Presence (IPC v1 over `\\.\pipe\discord-ipc-0..9`).
//!
//! Zero OAuth, zero browser tokens, zero background CPU when disabled.
//! Works with Discord Desktop, PTB, Canary, and Vesktop/arRPC.

use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::windows::named_pipe::{ClientOptions, NamedPipeClient};
use tokio::sync::Notify;

/// Default public Discord Application ID for Woods Island.
pub const DEFAULT_CLIENT_ID: &str = "1577388351697330186";
pub const WOODS_WEBSITE_URL: &str = "https://island.woodslab.top";
pub const WOODS_ICON_URL: &str = "https://island.woodslab.top/island-icon-180.png";

const OP_HANDSHAKE: u32 = 0;
const OP_FRAME: u32 = 1;
const OP_CLOSE: u32 = 2;
const OP_PING: u32 = 3;
const OP_PONG: u32 = 4;

const MAX_FRAME_BYTES: usize = 256 * 1024;
const PAUSE_GRACE_MS: u64 = 15_000;
const CLEAR_TRANSITION_GRACE_MS: u64 = 3_000;
const RECONNECT_BACKOFF_SECS: u64 = 12;
const MIN_UPDATE_INTERVAL_MS: u64 = 2_500;
const TRACK_CHANGE_DEBOUNCE_MS: u64 = 450;
const TIMESTAMP_DRIFT_TOLERANCE_SECS: i64 = 4;

static WAKE: OnceLock<Notify> = OnceLock::new();
static FORCE_RECONNECT: AtomicBool = AtomicBool::new(false);
static NONCE_COUNTER: AtomicU64 = AtomicU64::new(1);

static STATUS_SNAPSHOT: Mutex<Option<Value>> = Mutex::new(None);
static FOCUS_EXTRA_JSON: Mutex<Option<Value>> = Mutex::new(None);
static COVER_URL_CACHE: Mutex<Option<(String, Option<String>)>> = Mutex::new(None);
static TEST_OVERRIDE: Mutex<Option<(String, Instant)>> = Mutex::new(None);

fn wake_signal() -> &'static Notify {
    WAKE.get_or_init(Notify::new)
}

/// Wakes the background Discord RPC worker whenever media, timer, OBS, agent,
/// fullscreen, or settings state changes.
pub fn notify() {
    wake_signal().notify_one();
}

/// Forces an immediate reconnect and state push (triggered by Settings UI).
pub fn request_reconnect() {
    FORCE_RECONNECT.store(true, Ordering::Relaxed);
    notify();
}

/// Updates the extra timers / Pomodoro snapshot pushed from the frontend multi-timer store.
pub fn update_focus_snapshot(raw_json: &str) {
    if let Ok(parsed) = serde_json::from_str::<Value>(raw_json) {
        *FOCUS_EXTRA_JSON.lock().unwrap_or_else(|e| e.into_inner()) = Some(parsed);
        notify();
    }
}

/// Temporarily previews a sample scene in the user's real Discord profile for 20 seconds.
pub fn trigger_test_scene(mode: Option<String>) {
    let mut guard = TEST_OVERRIDE.lock().unwrap_or_else(|e| e.into_inner());
    match mode.as_deref().map(str::trim) {
        Some("") | Some("live") | None => *guard = None,
        Some(other) => {
            *guard = Some((other.to_owned(), Instant::now() + Duration::from_secs(20)));
        }
    }
    drop(guard);
    notify();
}

/// Returns the latest Discord RPC connection and activity status for Settings UI.
pub fn status(settings: &Value) -> Value {
    if let Some(snap) = STATUS_SNAPSHOT
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
    {
        return snap;
    }
    let enabled = settings["discordRpc"].as_bool().unwrap_or(false);
    let client_id = effective_client_id(settings);
    let state = if !enabled {
        "off"
    } else if client_id.is_empty() {
        "missing_client_id"
    } else {
        "searching"
    };
    json!({
        "enabled": enabled,
        "state": state,
        "connected": false,
        "hasDefaultClientId": !DEFAULT_CLIENT_ID.is_empty(),
        "clientIdConfigured": !client_id.is_empty(),
        "user": Value::Null,
        "activeMode": Value::Null,
        "activeSummary": Value::Null,
        "activity": Value::Null,
        "testMode": Value::Null,
        "error": Value::Null,
        "updatedAt": now_unix_ms(),
    })
}

fn set_status(app: &AppHandle, value: Value) {
    let mut guard = STATUS_SNAPSHOT.lock().unwrap_or_else(|e| e.into_inner());
    let changed = guard.as_ref() != Some(&value);
    *guard = Some(value.clone());
    drop(guard);
    if changed {
        let _ = app.emit_to("settings", "discord:status", &value);
    }
}

fn now_unix_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Validates and returns the active Discord Application ID (17-22 ASCII digits).
pub fn effective_client_id(settings: &Value) -> String {
    let custom = settings["discordRpcClientId"]
        .as_str()
        .map(str::trim)
        .unwrap_or("");
    if is_valid_client_id(custom) {
        return custom.to_owned();
    }
    if is_valid_client_id(DEFAULT_CLIENT_ID) {
        return DEFAULT_CLIENT_ID.to_owned();
    }
    String::new()
}

pub fn is_valid_client_id(id: &str) -> bool {
    let trimmed = id.trim();
    (17..=22).contains(&trimmed.len()) && trimmed.bytes().all(|b| b.is_ascii_digit())
}

fn clamp_discord_text(raw: &str) -> Option<String> {
    let cleaned = raw.trim().replace(['\r', '\n'], " ");
    if cleaned.is_empty() {
        return None;
    }
    let mut out = String::new();
    for ch in cleaned.chars().take(128) {
        out.push(ch);
    }
    // Discord rejects details/state/tooltip strings shorter than 2 characters with error 4000.
    if out.chars().count() < 2 {
        out.push('\u{200B}');
    }
    Some(out)
}

fn clamp_button_label(raw: &str) -> Option<String> {
    let cleaned = raw.trim().replace(['\r', '\n'], " ");
    if cleaned.is_empty() {
        return None;
    }
    let out: String = cleaned.chars().take(32).collect();
    Some(out)
}

fn valid_http_url(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 512 {
        return None;
    }
    let parsed = reqwest::Url::parse(trimmed).ok()?;
    if !matches!(parsed.scheme(), "https" | "http") || parsed.host_str().is_none() {
        return None;
    }
    Some(parsed.to_string())
}

fn is_https_image_url(raw: &str) -> bool {
    let trimmed = raw.trim();
    if !trimmed.starts_with("https://") || trimmed.len() > 512 {
        return false;
    }
    reqwest::Url::parse(trimmed)
        .ok()
        .is_some_and(|u| u.scheme() == "https" && u.host_str().is_some())
}

fn is_browser_app(app_id: &str, app_name: &str) -> bool {
    let a = app_id.to_lowercase();
    let n = app_name.to_lowercase();
    [
        "chrome",
        "msedge",
        "edge",
        "firefox",
        "opera",
        "brave",
        "vivaldi",
        "arc",
        "yandexbrowser",
        "яндекс браузер",
        "yandex browser",
    ]
    .iter()
    .any(|needle| a.contains(needle) || n.contains(needle))
        || a.starts_with("yandex.")
}

fn is_video_media(app_id: &str, app_name: &str, title: &str, artist: &str) -> bool {
    let hay = format!(
        "{} {} {} {}",
        app_id.to_lowercase(),
        app_name.to_lowercase(),
        title.to_lowercase(),
        artist.to_lowercase()
    );
    [
        "youtube",
        "twitch",
        "kick.com",
        "rutube",
        "vk video",
        "вк видео",
        "kinopoisk",
        "кинопоиск",
        "netflix",
        "vlc",
        "mpc-hc",
        "mpc-be",
        "potplayer",
        "mpv",
    ]
    .iter()
    .any(|needle| hay.contains(needle))
        && !hay.contains("youtube music")
        && !hay.contains("music.youtube")
}

fn is_english(settings: &Value) -> bool {
    settings["language"].as_str() == Some("en")
}

fn pet_display_name(character_id: &str, en: bool) -> String {
    let pair = match character_id {
        "liquid" => ("Жидкий остров", "Liquid island"),
        "tail" => ("Хвост", "Tail"),
        "legs" => ("Остров на ножках", "Island on legs"),
        "pixel" => ("Пиксель", "Pixel"),
        "spark" => ("Искра", "Spark"),
        "eyes" => ("Глазки", "Eyes"),
        "bot" => ("Бот", "Bot"),
        "cat" => ("Котик", "Kitty"),
        "blob" => ("Капля", "Blob"),
        "jelly" => ("Медуза", "Jellyfish"),
        "sloth" => ("Ленивец", "Sloth"),
        "astro" => ("Космонавт", "Astronaut"),
        "sprout" => ("Росток", "Sprout"),
        "swarm" => ("Рой", "Swarm"),
        "kao" => ("Каомодзи", "Kaomoji"),
        "hamster" => ("Хомяк в колесе", "Hamster wheel"),
        "stick" => ("Человечек", "Stick figure"),
        "koi" => ("Карп кои", "Koi"),
        "snail" => ("Улитка", "Snail"),
        "fire" => ("Огонёк", "Campfire"),
        "lava" => ("Лава-лампа", "Lava lamp"),
        "iris" => ("Объектив", "Lens"),
        "coffee" => ("Кофе", "Coffee"),
        "cradle" => ("Маятник Ньютона", "Newton's cradle"),
        "pulse" => ("Пульс", "Pulse"),
        "fox" => ("Лисичка", "Fox"),
        "snowman" => ("Снеговик", "Snowman"),
        "frost" => ("Дед Мороз", "Father Frost"),
        "bullfinch" => ("Снегирь", "Bullfinch"),
        "ginger" => ("Пряник", "Gingerbread man"),
        "deer" => ("Олень", "Reindeer"),
        "pumpkin" => ("Тыква", "Pumpkin"),
        "iskorka-cat" => ("Искорка", "Iskorka"),
        "artifact-foldling" => ("Складень", "Foldling"),
        "artifact-knotling" => ("Узелок", "Knotling"),
        "noct-manta" => ("Лунный Нокт", "Lunar Noct"),
        "null-star-thief" => ("Нуль", "Null"),
        "paradox-fold" => ("Парадокс", "Paradox"),
        "kryazhik" => ("Кряжик", "Kryazhik"),
        "nokt" => ("Нокт", "Nokt"),
        "latunchik" => ("Латунчик", "Latunchik"),
        "shursh" => ("Шурш", "Shursh"),
        "skol" => ("Скол", "Skol"),
        "none" | "" => ("Woods Island", "Woods Island"),
        other => {
            let trimmed = other.strip_prefix("codex-pet-").unwrap_or(other);
            return trimmed.replace(['-', '_'], " ");
        }
    };
    if en {
        pair.1.to_owned()
    } else {
        pair.0.to_owned()
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct FocusSnapshot {
    pub kind: String, // "pomodoro_work" | "pomodoro_break" | "timer"
    pub label: String,
    pub cycle: u64,
    pub ends_at_ms: u64,
}

/// Extracts the highest-priority active countdown (Pomodoro or timer) from
/// both primary `timer.json` and the frontend multi-timer/Pomodoro store.
pub fn resolve_active_focus(
    primary_timer_json: &str,
    multi_json: Option<&Value>,
    now_ms: u64,
) -> Option<FocusSnapshot> {
    if let Some(multi) = multi_json {
        let pom = &multi["pomodoro"];
        if pom["active"].as_bool() == Some(true) {
            if let Some(ends_at) = pom["endsAt"].as_u64().filter(|&e| e > now_ms) {
                let phase = pom["phase"].as_str().unwrap_or("work");
                let cycle = pom["cycle"].as_u64().unwrap_or(1).max(1);
                return Some(FocusSnapshot {
                    kind: if phase == "break" {
                        "pomodoro_break".into()
                    } else {
                        "pomodoro_work".into()
                    },
                    label: String::new(),
                    cycle,
                    ends_at_ms: ends_at,
                });
            }
        }
        if let Some(extras) = multi["extras"].as_array() {
            if let Some(active) = extras.iter().find(|t| {
                t["endsAt"]
                    .as_u64()
                    .is_some_and(|e| e > now_ms)
            }) {
                return Some(FocusSnapshot {
                    kind: "timer".into(),
                    label: active["label"].as_str().unwrap_or("").trim().to_owned(),
                    cycle: 0,
                    ends_at_ms: active["endsAt"].as_u64().unwrap_or(now_ms),
                });
            }
        }
    }

    if let Ok(primary) = serde_json::from_str::<Value>(primary_timer_json) {
        if primary["state"].as_str() == Some("running") {
            if let Some(ends_at) = primary["endsAt"].as_u64().filter(|&e| e > now_ms) {
                return Some(FocusSnapshot {
                    kind: "timer".into(),
                    label: primary["label"].as_str().unwrap_or("").trim().to_owned(),
                    cycle: 0,
                    ends_at_ms: ends_at,
                });
            }
        }
    }
    None
}

#[derive(Debug, Clone)]
pub struct ResolvedActivity {
    pub mode: String,
    pub summary: String,
    pub activity: Value,
}

fn build_buttons(
    settings: &Value,
    en: bool,
    auto_button: Option<(String, String)>,
) -> Vec<Value> {
    let mut buttons = Vec::new();
    let action_mode = settings["discordRpcActionButton"]
        .as_str()
        .unwrap_or("auto");

    match action_mode {
        "auto" => {
            if let Some((label, url)) = auto_button {
                if let (Some(lbl), Some(u)) = (clamp_button_label(&label), valid_http_url(&url)) {
                    buttons.push(json!({ "label": lbl, "url": u }));
                }
            }
        }
        "custom" => {
            let label = settings["discordRpcCustomButtonLabel"]
                .as_str()
                .unwrap_or("");
            let url = settings["discordRpcCustomButtonUrl"]
                .as_str()
                .unwrap_or("");
            if let (Some(lbl), Some(u)) = (clamp_button_label(label), valid_http_url(url)) {
                buttons.push(json!({ "label": lbl, "url": u }));
            }
        }
        _ => {}
    }

    if settings["discordRpcShowWoodsButton"].as_bool().unwrap_or(true) && buttons.len() < 2 {
        buttons.push(json!({
            "label": "Woods Island",
            "url": WOODS_WEBSITE_URL
        }));
    }
    let _ = en;
    buttons
}

fn apply_common_card_fields(
    activity: &mut Value,
    buttons: Vec<Value>,
) {
    if !buttons.is_empty() {
        activity["buttons"] = json!(buttons);
    }
}

fn media_search_url(app_id: &str, artist: &str, title: &str) -> Option<String> {
    let query = format!("{} {}", artist.trim(), title.trim()).trim().to_owned();
    if query.is_empty() {
        return None;
    }
    let encoded = urlencoding::encode(&query);
    if app_id.to_lowercase().contains("yandex") {
        Some(format!("https://music.yandex.ru/search?text={encoded}"))
    } else if app_id.to_lowercase().contains("spotify") {
        Some(format!("https://open.spotify.com/search/{encoded}"))
    } else {
        Some(format!(
            "https://www.youtube.com/results?search_query={encoded}"
        ))
    }
}

/// Builds a synthetic preview payload for the "Test in Discord" button in Settings.
pub fn build_test_activity(mode: &str, settings: &Value, now_ms: u64) -> Option<ResolvedActivity> {
    let en = is_english(settings);
    match mode {
        "music" => {
            let sample = json!({
                "key": "test:music",
                "title": if en { "Midnight City" } else { "Ночной город" },
                "artist": "Woods FM",
                "album": "Woods Island Live",
                "app": "ru.yandex.desktop.music.mod.connector",
                "appName": if en { "Yandex Music" } else { "Яндекс Музыка" },
                "playing": true,
                "positionMs": 74_000,
                "durationMs": 204_000,
                "cover": WOODS_ICON_URL
            });
            let mut s = settings.clone();
            s["discordRpcMusic"] = json!(true);
            build_activity(&s, Some(&sample), Some(WOODS_ICON_URL), None, None, &Value::Null, &[], false, now_ms)
        }
        "pause" => {
            let sample = json!({
                "key": "test:pause",
                "title": if en { "Midnight City" } else { "Ночной город" },
                "artist": "Woods FM",
                "album": "Woods Island Live",
                "app": "ru.yandex.desktop.music.mod.connector",
                "appName": if en { "Yandex Music" } else { "Яндекс Музыка" },
                "playing": false,
                "positionMs": 74_000,
                "durationMs": 204_000,
                "cover": WOODS_ICON_URL
            });
            let mut s = settings.clone();
            s["discordRpcMusic"] = json!(true);
            s["discordRpcPauseMode"] = json!("show");
            build_activity(&s, Some(&sample), Some(WOODS_ICON_URL), Some(now_ms), None, &Value::Null, &[], false, now_ms)
        }
        "focus" => {
            let focus = FocusSnapshot {
                kind: "pomodoro_work".into(),
                label: if en { "Deep Work" } else { "Глубокий фокус" }.into(),
                cycle: 2,
                ends_at_ms: now_ms + 18 * 60_000 + 42_000,
            };
            let mut s = settings.clone();
            s["discordRpcFocus"] = json!(true);
            build_activity(&s, None, None, None, Some(&focus), &Value::Null, &[], false, now_ms)
        }
        "obs" => {
            let obs = json!({
                "connected": true,
                "streaming": true,
                "recording": false,
                "streamDuration": 1_840_000
            });
            let mut s = settings.clone();
            s["discordRpcObs"] = json!(true);
            build_activity(&s, None, None, None, None, &obs, &[], false, now_ms)
        }
        "agents" => {
            let agents = vec![json!({"agent": "claude", "state": "working"})];
            let mut s = settings.clone();
            s["discordRpcAgents"] = json!(true);
            build_activity(&s, None, None, None, None, &Value::Null, &agents, false, now_ms)
        }
        "pet" => {
            let mut s = settings.clone();
            s["discordRpcIdleMode"] = json!("pet");
            build_activity(&s, None, None, None, None, &Value::Null, &[], false, now_ms)
        }
        _ => None,
    }
}

/// Pure, deterministic builder that computes the Discord Rich Presence activity
/// from current Woods Island settings and live telemetry.
#[allow(clippy::too_many_arguments)]
pub fn build_activity(
    settings: &Value,
    media: Option<&Value>,
    resolved_cover_url: Option<&str>,
    paused_since_ms: Option<u64>,
    focus: Option<&FocusSnapshot>,
    obs: &Value,
    agents: &[Value],
    fullscreen: bool,
    now_ms: u64,
) -> Option<ResolvedActivity> {
    let en = is_english(settings);
    let fs_mode = settings["discordRpcFullscreenMode"]
        .as_str()
        .unwrap_or("music_only");
    if fullscreen && fs_mode == "hide_all" {
        return None;
    }
    let hide_non_music = fullscreen && fs_mode == "music_only";
    let card_style = settings["discordRpcCardStyle"]
        .as_str()
        .unwrap_or("classic");
    let pet_name = pet_display_name(settings["character"].as_str().unwrap_or("liquid"), en);

    // 1. Music / Video (highest priority — Discord cleanly displays Listening alongside games)
    if settings["discordRpcMusic"].as_bool().unwrap_or(true) {
        if let Some(m) = media {
            let title = m["title"].as_str().unwrap_or("").trim();
            let artist = m["artist"].as_str().unwrap_or("").trim();
            let album = m["album"].as_str().unwrap_or("").trim();
            let app_id = m["app"].as_str().unwrap_or("");
            let app_name = m["appName"].as_str().unwrap_or("Media");
            let playing = m["playing"].as_bool().unwrap_or(false);

            let filter = settings["discordRpcMediaFilter"].as_str().unwrap_or("all");
            let browser_blocked = filter == "music" && is_browser_app(app_id, app_name);

            let pause_mode = settings["discordRpcPauseMode"].as_str().unwrap_or("grace");
            let pause_allowed = if playing {
                true
            } else {
                match pause_mode {
                    "show" => true,
                    "grace" => paused_since_ms
                        .map(|since| now_ms.saturating_sub(since) <= PAUSE_GRACE_MS)
                        .unwrap_or(true),
                    _ => false,
                }
            };

            if !title.is_empty() && !browser_blocked && pause_allowed {
                let is_video = settings["discordRpcVideoWatching"].as_bool().unwrap_or(true)
                    && is_video_media(app_id, app_name, title, artist);
                let activity_type: u64 = if is_video { 3 } else { 2 };

                let status_display_type: u64 = match settings["discordRpcDisplayHeader"]
                    .as_str()
                    .unwrap_or("artist")
                {
                    "track" => 2,
                    "app" => 0,
                    _ => 1,
                };

                let details = clamp_discord_text(title)?;
                let state_raw = if !playing {
                    if artist.is_empty() {
                        if en { "Paused".to_owned() } else { "На паузе".to_owned() }
                    } else if en {
                        format!("{artist} · Paused")
                    } else {
                        format!("{artist} · На паузе")
                    }
                } else if !artist.is_empty() {
                    artist.to_owned()
                } else {
                    app_name.to_owned()
                };
                let state = clamp_discord_text(&state_raw);

                let large_image = resolved_cover_url
                    .filter(|u| is_https_image_url(u))
                    .or_else(|| m["cover"].as_str().filter(|u| is_https_image_url(u)))
                    .unwrap_or(WOODS_ICON_URL);

                let mut assets = json!({
                    "large_image": large_image,
                });

                if card_style == "pet" {
                    let line3 = if en {
                        format!("Pet: {pet_name}")
                    } else {
                        format!("Питомец: {pet_name}")
                    };
                    if let Some(txt) = clamp_discord_text(&line3) {
                        assets["large_text"] = json!(txt);
                    }
                    assets["small_image"] = json!(WOODS_ICON_URL);
                    assets["small_text"] = json!("Woods Island");
                } else if card_style != "minimal" {
                    let line3 = if !album.is_empty() {
                        format!("{album} · {app_name}")
                    } else {
                        app_name.to_owned()
                    };
                    if let Some(txt) = clamp_discord_text(&line3) {
                        assets["large_text"] = json!(txt);
                    }
                    assets["small_image"] = json!(WOODS_ICON_URL);
                    let badge = if !playing {
                        if en {
                            format!("Paused · {app_name}")
                        } else {
                            format!("На паузе · {app_name}")
                        }
                    } else {
                        format!("Woods Island · {app_name}")
                    };
                    if let Some(txt) = clamp_discord_text(&badge) {
                        assets["small_text"] = json!(txt);
                    }
                }

                let mut activity = json!({
                    "type": activity_type,
                    "status_display_type": status_display_type,
                    "details": details,
                    "assets": assets,
                });
                if let Some(st) = state {
                    activity["state"] = json!(st);
                }

                let ts_mode = settings["discordRpcTimestampMode"]
                    .as_str()
                    .unwrap_or("bar");
                if playing && ts_mode != "off" {
                    let pos_ms = m["positionMs"].as_u64().unwrap_or(0);
                    let dur_ms = m["durationMs"].as_u64().unwrap_or(0);
                    let now_secs = (now_ms / 1000) as i64;
                    let start_secs = now_secs.saturating_sub((pos_ms / 1000) as i64);
                    if ts_mode == "bar" && dur_ms >= 5_000 {
                        let end_secs = start_secs.saturating_add((dur_ms / 1000) as i64);
                        activity["timestamps"] = json!({
                            "start": start_secs,
                            "end": end_secs.max(now_secs + 1),
                        });
                    } else {
                        activity["timestamps"] = json!({ "start": start_secs });
                    }
                }

                let auto_btn = media_search_url(app_id, artist, title).map(|url| {
                    let label = if is_video {
                        if en { "Find video" } else { "Найти видео" }
                    } else if en {
                        "Find track"
                    } else {
                        "Найти трек"
                    };
                    (label.to_owned(), url)
                });
                apply_common_card_fields(&mut activity, build_buttons(settings, en, auto_btn));

                let summary = if artist.is_empty() {
                    title.to_owned()
                } else {
                    format!("{artist} — {title}")
                };
                return Some(ResolvedActivity {
                    mode: if is_video { "video".into() } else { "music".into() },
                    summary,
                    activity,
                });
            }
        }
    }

    // 2. OBS Stream / Recording (allowed during fullscreen games unless hide_all)
    if settings["discordRpcObs"].as_bool().unwrap_or(true)
        && obs["connected"].as_bool() == Some(true)
    {
        let streaming = obs["streaming"].as_bool() == Some(true);
        let recording = obs["recording"].as_bool() == Some(true);
        if streaming || recording {
            let details_raw = if streaming {
                if en { "Live on OBS Studio" } else { "В эфире · OBS Studio" }
            } else if en {
                "Recording in OBS Studio"
            } else {
                "Запись экрана · OBS Studio"
            };
            let state_raw = if streaming && recording {
                if en { "Streaming & recording" } else { "Стрим и запись" }
            } else if streaming {
                if en { "Live broadcast" } else { "Прямой эфир" }
            } else if en {
                "Screen capture active"
            } else {
                "Идёт запись"
            };
            let mut activity = json!({
                "type": if streaming { 3 } else { 0 },
                "details": clamp_discord_text(details_raw)?,
                "state": clamp_discord_text(state_raw)?,
                "assets": {
                    "large_image": WOODS_ICON_URL,
                    "large_text": "OBS Studio · Woods Island",
                }
            });
            let duration_ms = if streaming {
                obs["streamDuration"].as_u64().unwrap_or(0)
            } else {
                obs["recordDuration"].as_u64().unwrap_or(0)
            };
            if settings["discordRpcTimestampMode"].as_str() != Some("off") {
                let start_secs = ((now_ms.saturating_sub(duration_ms)) / 1000) as i64;
                activity["timestamps"] = json!({ "start": start_secs });
            }
            let stream_url = settings["discordRpcObsUrl"].as_str().unwrap_or("");
            let auto_btn = if streaming {
                valid_http_url(stream_url).map(|url| {
                    (
                        if en { "Watch stream" } else { "Смотреть стрим" }.to_owned(),
                        url,
                    )
                })
            } else {
                None
            };
            apply_common_card_fields(&mut activity, build_buttons(settings, en, auto_btn));
            return Some(ResolvedActivity {
                mode: "obs".into(),
                summary: details_raw.to_owned(),
                activity,
            });
        }
    }

    if hide_non_music {
        return None;
    }

    // 3. Focus / Pomodoro / Timer
    if settings["discordRpcFocus"].as_bool().unwrap_or(true) {
        if let Some(f) = focus {
            let show_label = settings["discordRpcFocusShowLabel"].as_bool().unwrap_or(false);
            let (details_raw, state_raw) = match f.kind.as_str() {
                "pomodoro_work" => (
                    if en { "Deep Focus".to_owned() } else { "В фокусе · Работа".to_owned() },
                    if en {
                        format!("Pomodoro · Round {}", f.cycle)
                    } else {
                        format!("Помодоро · Раунд {}", f.cycle)
                    },
                ),
                "pomodoro_break" => (
                    if en { "Short Break".to_owned() } else { "Короткий перерыв".to_owned() },
                    if en {
                        format!("Pomodoro · Round {}", f.cycle)
                    } else {
                        format!("Помодоро · Раунд {}", f.cycle)
                    },
                ),
                _ => {
                    let details = if show_label && !f.label.is_empty() {
                        f.label.clone()
                    } else if en {
                        "Focus Timer".to_owned()
                    } else {
                        "Таймер фокуса".to_owned()
                    };
                    let state = if en {
                        "Timer running".to_owned()
                    } else {
                        "Идёт отсчёт".to_owned()
                    };
                    (details, state)
                }
            };

            let mut activity = json!({
                "type": 0,
                "details": clamp_discord_text(&details_raw)?,
                "state": clamp_discord_text(&state_raw)?,
                "assets": {
                    "large_image": WOODS_ICON_URL,
                    "large_text": format!("Woods Island · {pet_name}"),
                }
            });
            if settings["discordRpcTimestampMode"].as_str() != Some("off") {
                activity["timestamps"] = json!({
                    "end": (f.ends_at_ms / 1000) as i64,
                });
            }
            apply_common_card_fields(&mut activity, build_buttons(settings, en, None));
            return Some(ResolvedActivity {
                mode: "focus".into(),
                summary: details_raw,
                activity,
            });
        }
    }

    // 4. AI Agents (privacy opt-in)
    if settings["discordRpcAgents"].as_bool().unwrap_or(false) {
        let active_agent = agents.iter().find(|a| {
            let st = a["state"].as_str().unwrap_or("");
            matches!(st, "working" | "running" | "ask" | "thinking")
        });
        if let Some(a) = active_agent {
            let name = match a["agent"].as_str().unwrap_or("ai") {
                "claude" => "Claude Code",
                "codex" => "OpenAI Codex",
                "opencode" => "OpenCode",
                "deepseek" => "DeepSeek",
                "hermes" => "Hermes",
                _ => "AI Agent",
            };
            let details_raw = if en {
                format!("Coding with {name}")
            } else {
                format!("Кодит с {name}")
            };
            let state_raw = if en {
                "Agent session active"
            } else {
                "Активная сессия агента"
            };
            let mut activity = json!({
                "type": 0,
                "details": clamp_discord_text(&details_raw)?,
                "state": clamp_discord_text(state_raw)?,
                "assets": {
                    "large_image": WOODS_ICON_URL,
                    "large_text": "Woods Island",
                }
            });
            apply_common_card_fields(&mut activity, build_buttons(settings, en, None));
            return Some(ResolvedActivity {
                mode: "agents".into(),
                summary: details_raw,
                activity,
            });
        }
    }

    // 5. Idle mode: Pet or Custom status (default: off / clear)
    match settings["discordRpcIdleMode"].as_str().unwrap_or("off") {
        "pet" => {
            let details_raw = if en {
                format!("Chilling with {pet_name}")
            } else {
                format!("Чиллит с питомцем: {pet_name}")
            };
            let state_raw = if en {
                "Woods Island HUD"
            } else {
                "Woods Island для Windows"
            };
            let mut activity = json!({
                "type": 0,
                "details": clamp_discord_text(&details_raw)?,
                "state": clamp_discord_text(state_raw)?,
                "assets": {
                    "large_image": WOODS_ICON_URL,
                    "large_text": format!("Woods Island · {pet_name}"),
                }
            });
            apply_common_card_fields(&mut activity, build_buttons(settings, en, None));
            Some(ResolvedActivity {
                mode: "pet".into(),
                summary: details_raw,
                activity,
            })
        }
        "custom" => {
            let details_raw = settings["discordRpcIdleDetails"]
                .as_str()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or("Woods Island");
            let state_raw = settings["discordRpcIdleState"]
                .as_str()
                .map(str::trim)
                .unwrap_or("");
            let mut activity = json!({
                "type": 0,
                "details": clamp_discord_text(details_raw)?,
                "assets": {
                    "large_image": WOODS_ICON_URL,
                    "large_text": "Woods Island",
                }
            });
            if let Some(st) = clamp_discord_text(state_raw) {
                activity["state"] = json!(st);
            }
            apply_common_card_fields(&mut activity, build_buttons(settings, en, None));
            Some(ResolvedActivity {
                mode: "custom".into(),
                summary: details_raw.to_owned(),
                activity,
            })
        }
        _ => None,
    }
}

/// Returns true when the visible identity of the activity (track title, artist,
/// cover, or type) changed — used to push track switches immediately without
/// waiting for the slower seek/jitter debounce.
pub fn activity_identity_changed(prev: &Option<Value>, next: &Option<Value>) -> bool {
    match (prev, next) {
        (Some(a), Some(b)) => {
            a["type"] != b["type"]
                || a["details"] != b["details"]
                || a["state"] != b["state"]
                || a["assets"]["large_image"] != b["assets"]["large_image"]
                || a["assets"]["large_text"] != b["assets"]["large_text"]
        }
        (None, Some(_)) => true,
        _ => false,
    }
}

/// Checks whether two activity JSON objects represent the same state, ignoring
/// small timestamp jitter (<= 4s) so normal playback never spams Discord IPC.
pub fn activities_equivalent(a: &Option<Value>, b: &Option<Value>) -> bool {
    match (a, b) {
        (None, None) => true,
        (Some(va), Some(vb)) => {
            let mut ca = va.clone();
            let mut cb = vb.clone();
            let ts_a = ca.as_object_mut().and_then(|o| o.remove("timestamps"));
            let ts_b = cb.as_object_mut().and_then(|o| o.remove("timestamps"));
            if ca != cb {
                return false;
            }
            match (ts_a, ts_b) {
                (None, None) => true,
                (Some(ta), Some(tb)) => {
                    let close = |k: &str| match (ta[k].as_i64(), tb[k].as_i64()) {
                        (None, None) => true,
                        (Some(x), Some(y)) => (x - y).abs() <= TIMESTAMP_DRIFT_TOLERANCE_SECS,
                        _ => false,
                    };
                    close("start") && close("end")
                }
                _ => false,
            }
        }
        _ => false,
    }
}

// ---------------------------------------------------------------------------
// Wire framing + Win32 Named Pipe client
// ---------------------------------------------------------------------------

pub fn encode_frame(opcode: u32, payload: &Value) -> Result<Vec<u8>, String> {
    let body = serde_json::to_vec(payload).map_err(|e| e.to_string())?;
    if body.len() > MAX_FRAME_BYTES {
        return Err("Discord IPC payload too large".into());
    }
    let mut buf = Vec::with_capacity(8 + body.len());
    buf.extend_from_slice(&opcode.to_le_bytes());
    buf.extend_from_slice(&(body.len() as u32).to_le_bytes());
    buf.extend_from_slice(&body);
    Ok(buf)
}

pub fn decode_frame_header(header: [u8; 8]) -> (u32, usize) {
    let op = u32::from_le_bytes([header[0], header[1], header[2], header[3]]);
    let len = u32::from_le_bytes([header[4], header[5], header[6], header[7]]) as usize;
    (op, len)
}

struct DiscordPipe {
    pipe: NamedPipeClient,
    client_id: String,
    user: Value,
}

impl DiscordPipe {
    async fn connect(client_id: &str) -> Result<Self, String> {
        let mut last_err = String::from("Discord is not running");
        for slot in 0..10 {
            let path = format!(r"\\.\pipe\discord-ipc-{slot}");
            let Ok(mut pipe) = ClientOptions::new().open(&path) else {
                continue;
            };
            let handshake = json!({ "v": 1, "client_id": client_id });
            if let Err(e) = write_frame(&mut pipe, OP_HANDSHAKE, &handshake).await {
                last_err = e;
                continue;
            }
            match read_frame(&mut pipe).await {
                Ok((OP_FRAME, msg)) => {
                    if msg["evt"].as_str() == Some("READY") {
                        let user = extract_user_summary(&msg["data"]["user"]);
                        return Ok(Self {
                            pipe,
                            client_id: client_id.to_owned(),
                            user,
                        });
                    }
                    if let Some(err) = msg["data"]["message"].as_str() {
                        return Err(err.to_owned());
                    }
                    last_err = format!("Unexpected handshake reply on pipe {slot}");
                }
                Ok((OP_CLOSE, msg)) => {
                    let reason = msg["message"]
                        .as_str()
                        .unwrap_or("Discord rejected Client ID");
                    return Err(reason.to_owned());
                }
                Ok(_) => {
                    last_err = "Unexpected Discord IPC opcode".into();
                }
                Err(e) => {
                    last_err = e;
                }
            }
        }
        Err(last_err)
    }

    async fn set_activity(&mut self, activity: Option<&Value>) -> Result<(), String> {
        let nonce = format!(
            "wi-{}",
            NONCE_COUNTER.fetch_add(1, Ordering::Relaxed)
        );
        let args = match activity {
            Some(act) => json!({ "pid": std::process::id(), "activity": act }),
            None => json!({ "pid": std::process::id(), "activity": Value::Null }),
        };
        let frame = json!({
            "cmd": "SET_ACTIVITY",
            "args": args,
            "nonce": nonce,
        });
        write_frame(&mut self.pipe, OP_FRAME, &frame).await?;
        loop {
            let (op, reply) = read_frame(&mut self.pipe).await?;
            match op {
                OP_PING => {
                    let _ = write_frame(&mut self.pipe, OP_PONG, &reply).await;
                }
                OP_CLOSE => {
                    return Err(reply["message"]
                        .as_str()
                        .unwrap_or("Discord closed IPC connection")
                        .to_owned());
                }
                OP_FRAME => {
                    if reply["evt"].as_str() == Some("ERROR") {
                        let msg = reply["data"]["message"]
                            .as_str()
                            .unwrap_or("Discord RPC rejected activity");
                        return Err(msg.to_owned());
                    }
                    return Ok(());
                }
                _ => return Ok(()),
            }
        }
    }
}

fn extract_user_summary(user: &Value) -> Value {
    let id = user["id"].as_str().unwrap_or("");
    let username = user["username"].as_str().unwrap_or("");
    let global_name = user["global_name"]
        .as_str()
        .filter(|s| !s.is_empty())
        .unwrap_or(username);
    let avatar_hash = user["avatar"].as_str().filter(|s| !s.is_empty());
    let avatar_url = if !id.is_empty() {
        avatar_hash.map(|h| format!("https://cdn.discordapp.com/avatars/{id}/{h}.png?size=128"))
    } else {
        None
    };
    json!({
        "id": id,
        "username": username,
        "displayName": global_name,
        "avatarUrl": avatar_url,
    })
}

async fn write_frame(pipe: &mut NamedPipeClient, opcode: u32, payload: &Value) -> Result<(), String> {
    let bytes = encode_frame(opcode, payload)?;
    tokio::time::timeout(Duration::from_secs(3), pipe.write_all(&bytes))
        .await
        .map_err(|_| "Discord IPC write timed out".to_owned())?
        .map_err(|e| e.to_string())
}

async fn read_frame(pipe: &mut NamedPipeClient) -> Result<(u32, Value), String> {
    let mut header = [0u8; 8];
    tokio::time::timeout(Duration::from_secs(3), pipe.read_exact(&mut header))
        .await
        .map_err(|_| "Discord IPC read timed out".to_owned())?
        .map_err(|e| e.to_string())?;
    let (op, len) = decode_frame_header(header);
    if len > MAX_FRAME_BYTES {
        return Err("Discord IPC frame too large".into());
    }
    let mut body = vec![0u8; len];
    if len > 0 {
        tokio::time::timeout(Duration::from_secs(3), pipe.read_exact(&mut body))
            .await
            .map_err(|_| "Discord IPC body timed out".to_owned())?
            .map_err(|e| e.to_string())?;
    }
    let value = if body.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&body).unwrap_or(Value::Null)
    };
    Ok((op, value))
}

async fn resolve_https_cover_for_media(media: &Value) -> Option<String> {
    if let Some(cover) = media["cover"].as_str() {
        if is_https_image_url(cover) {
            return Some(cover.to_owned());
        }
    }
    let key = media["key"].as_str().unwrap_or("");
    if key.is_empty() {
        return None;
    }
    {
        let cache = COVER_URL_CACHE.lock().unwrap_or_else(|e| e.into_inner());
        if let Some((cached_key, url)) = cache.as_ref() {
            if cached_key == key {
                return url.clone();
            }
        }
    }
    let artist = media["artist"].as_str().unwrap_or("").trim();
    let title = media["title"].as_str().unwrap_or("").trim();
    if artist.is_empty() || title.is_empty() {
        return None;
    }
    let dur = media["durationMs"].as_u64().unwrap_or(0);
    let found = crate::media::fetch_online_artwork(artist, title, dur).await;
    *COVER_URL_CACHE.lock().unwrap_or_else(|e| e.into_inner()) =
        Some((key.to_owned(), found.clone()));
    found
}

/// Starts the low-overhead async background loop for Discord Rich Presence.
pub fn start(app: AppHandle, state: Arc<crate::AppState>) {
    tauri::async_runtime::spawn(async move {
        let mut conn: Option<DiscordPipe> = None;
        let mut last_sent: Option<Value> = None;
        let mut last_send_at: Option<Instant> = None;
        let mut last_settings_ver: u64 = 0;
        let mut clear_pending_since: Option<Instant> = None;
        let mut last_connect_try: Option<Instant> = None;
        let mut paused_track: Option<(String, u64)> = None;
        let mut last_error: Option<String> = None;

        loop {
            let settings = state
                .settings
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .clone();
            let enabled = settings["discordRpc"].as_bool().unwrap_or(false);
            let client_id = effective_client_id(&settings);
            let passive_qa = crate::win::WindowManager::passive_qa();

            if !enabled {
                if let Some(mut c) = conn.take() {
                    let _ = c.set_activity(None).await;
                }
                last_sent = None;
                last_error = None;
                paused_track = None;
                set_status(
                    &app,
                    json!({
                        "enabled": false,
                        "state": "off",
                        "connected": false,
                        "hasDefaultClientId": !DEFAULT_CLIENT_ID.is_empty(),
                        "clientIdConfigured": !client_id.is_empty(),
                        "user": Value::Null,
                        "activeMode": Value::Null,
                        "activeSummary": Value::Null,
                        "activity": Value::Null,
                        "testMode": Value::Null,
                        "error": Value::Null,
                        "updatedAt": now_unix_ms(),
                    }),
                );
                // Sleep completely until settings change — 0% CPU when disabled.
                wake_signal().notified().await;
                continue;
            }

            if client_id.is_empty() {
                if let Some(mut c) = conn.take() {
                    let _ = c.set_activity(None).await;
                }
                last_sent = None;
                set_status(
                    &app,
                    json!({
                        "enabled": true,
                        "state": "missing_client_id",
                        "connected": false,
                        "hasDefaultClientId": !DEFAULT_CLIENT_ID.is_empty(),
                        "clientIdConfigured": false,
                        "user": Value::Null,
                        "activeMode": Value::Null,
                        "activeSummary": Value::Null,
                        "activity": Value::Null,
                        "testMode": Value::Null,
                        "error": Value::Null,
                        "updatedAt": now_unix_ms(),
                    }),
                );
                wake_signal().notified().await;
                continue;
            }

            let force = FORCE_RECONNECT.swap(false, Ordering::Relaxed);
            if force || conn.as_ref().is_some_and(|c| c.client_id != client_id) {
                if let Some(mut old) = conn.take() {
                    let _ = old.set_activity(None).await;
                }
                last_sent = None;
                last_connect_try = None;
            }

            let now_ms = now_unix_ms();

            // Check temporary test preview override
            let active_test_mode = {
                let mut guard = TEST_OVERRIDE.lock().unwrap_or_else(|e| e.into_inner());
                if let Some((mode, until)) = guard.as_ref() {
                    if Instant::now() < *until {
                        Some(mode.clone())
                    } else {
                        *guard = None;
                        None
                    }
                } else {
                    None
                }
            };

            let resolved = if let Some(ref test_mode) = active_test_mode {
                build_test_activity(test_mode, &settings, now_ms)
            } else {
                let media = crate::media::cached_media_snapshot();
                if let Some(ref m) = media {
                    let key = m["key"].as_str().unwrap_or("").to_owned();
                    let playing = m["playing"].as_bool().unwrap_or(false);
                    if playing {
                        paused_track = None;
                    } else if paused_track.as_ref().map(|(k, _)| k) != Some(&key) {
                        paused_track = Some((key, now_ms));
                    }
                } else {
                    paused_track = None;
                }
                let cover_url = match media.as_ref() {
                    Some(m) if !passive_qa => resolve_https_cover_for_media(m).await,
                    _ => None,
                };
                let timer_raw = state
                    .timer_data
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                let multi_focus = FOCUS_EXTRA_JSON
                    .lock()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                let focus = resolve_active_focus(&timer_raw, multi_focus.as_ref(), now_ms);
                let obs = crate::obs::latest();
                let agents = crate::agents::current();
                let fullscreen = crate::ISLAND_FULLSCREEN.load(Ordering::Relaxed);

                build_activity(
                    &settings,
                    media.as_ref(),
                    cover_url.as_deref(),
                    paused_track.as_ref().map(|(_, since)| *since),
                    focus.as_ref(),
                    &obs,
                    &agents,
                    fullscreen,
                    now_ms,
                )
            };

            // Connect to local Discord pipe (never touches owner's Discord during passive QA)
            if !passive_qa && conn.is_none() {
                let can_try = last_connect_try
                    .map(|t| t.elapsed() >= Duration::from_secs(RECONNECT_BACKOFF_SECS))
                    .unwrap_or(true);
                if can_try {
                    last_connect_try = Some(Instant::now());
                    match DiscordPipe::connect(&client_id).await {
                        Ok(pipe) => {
                            conn = Some(pipe);
                            last_error = None;
                            last_sent = None;
                        }
                        Err(err) => {
                            last_error = Some(err);
                        }
                    }
                }
            }

            let cur_settings_ver = crate::SETTINGS_VERSION.load(Ordering::Relaxed);
            let settings_changed = cur_settings_ver != last_settings_ver;
            let raw_desired = resolved.as_ref().map(|r| r.activity.clone());

            // Seamless track-switch guard: when an active card briefly drops to None
            // (e.g. 200-800ms gap while switching tracks in Yandex Music / GSMTC),
            // keep the previous activity alive for CLEAR_TRANSITION_GRACE_MS instead of
            // flashing SET_ACTIVITY(null) and causing Discord to close the activity card.
            let desired_payload = if raw_desired.is_some() {
                clear_pending_since = None;
                raw_desired
            } else if last_sent.is_some() && !settings_changed && active_test_mode.is_none() {
                let started = *clear_pending_since.get_or_insert_with(Instant::now);
                if started.elapsed() < Duration::from_millis(CLEAR_TRANSITION_GRACE_MS) {
                    last_sent.clone()
                } else {
                    clear_pending_since = None;
                    None
                }
            } else {
                clear_pending_since = None;
                None
            };

            let mut deferred_update = false;
            if let Some(c) = conn.as_mut() {
                let changed = !activities_equivalent(&last_sent, &desired_payload);
                let identity_changed = activity_identity_changed(&last_sent, &desired_payload);
                let min_gap = if settings_changed || active_test_mode.is_some() {
                    Duration::ZERO
                } else if identity_changed {
                    Duration::from_millis(TRACK_CHANGE_DEBOUNCE_MS)
                } else {
                    Duration::from_millis(MIN_UPDATE_INTERVAL_MS)
                };
                let rate_ok = last_send_at
                    .map(|t| t.elapsed() >= min_gap)
                    .unwrap_or(true);
                if changed {
                    if rate_ok {
                        let send_res = c.set_activity(desired_payload.as_ref()).await;
                        match send_res {
                            Ok(()) => {
                                last_sent = desired_payload.clone();
                                last_send_at = Some(Instant::now());
                                last_settings_ver = cur_settings_ver;
                                last_error = None;
                            }
                            Err(err) => {
                                // Immediate single reconnect + retry so track changes never vanish on a recycled pipe.
                                conn = None;
                                last_sent = None;
                                if !passive_qa {
                                    if let Ok(mut fresh) = DiscordPipe::connect(&client_id).await {
                                        if fresh.set_activity(desired_payload.as_ref()).await.is_ok() {
                                            last_sent = desired_payload.clone();
                                            last_send_at = Some(Instant::now());
                                            last_settings_ver = cur_settings_ver;
                                            last_error = None;
                                            conn = Some(fresh);
                                        } else {
                                            last_error = Some(err);
                                        }
                                    } else {
                                        last_error = Some(err);
                                    }
                                } else {
                                    last_error = Some(err);
                                }
                            }
                        }
                    } else {
                        deferred_update = true;
                    }
                }
            }

            let connected = conn.is_some();
            let state_str = if connected {
                "connected"
            } else if last_error
                .as_deref()
                .is_some_and(|e| e.to_lowercase().contains("client id") || e.contains("rejected"))
            {
                "error"
            } else {
                "searching"
            };

            set_status(
                &app,
                json!({
                    "enabled": true,
                    "state": state_str,
                    "connected": connected,
                    "hasDefaultClientId": !DEFAULT_CLIENT_ID.is_empty(),
                    "clientIdConfigured": true,
                    "user": conn.as_ref().map(|c| c.user.clone()).unwrap_or(Value::Null),
                    "activeMode": resolved.as_ref().map(|r| r.mode.as_str()),
                    "activeSummary": resolved.as_ref().map(|r| r.summary.as_str()),
                    "activity": desired_payload.unwrap_or(Value::Null),
                    "testMode": active_test_mode,
                    "error": if connected { Value::Null } else { json!(last_error) },
                    "updatedAt": now_unix_ms(),
                }),
            );

            // Adaptive sleep: fast retry when a track update or clear grace is pending,
            // 3s during test/pause grace, 5s when connected, 12s when searching for Discord.
            let sleep_dur = if deferred_update {
                Duration::from_millis(TRACK_CHANGE_DEBOUNCE_MS)
            } else if clear_pending_since.is_some() {
                Duration::from_millis(900)
            } else if active_test_mode.is_some() || paused_track.is_some() {
                Duration::from_secs(3)
            } else if connected {
                Duration::from_secs(5)
            } else {
                Duration::from_secs(RECONNECT_BACKOFF_SECS)
            };
            let _ = tokio::time::timeout(sleep_dur, wake_signal().notified()).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base_settings() -> Value {
        json!({
            "language": "ru",
            "character": "iskorka-cat",
            "discordRpc": true,
            "discordRpcClientId": "123456789012345678",
            "discordRpcMusic": true,
            "discordRpcVideoWatching": true,
            "discordRpcPauseMode": "grace",
            "discordRpcMediaFilter": "all",
            "discordRpcDisplayHeader": "artist",
            "discordRpcCardStyle": "classic",
            "discordRpcTimestampMode": "bar",
            "discordRpcFocus": true,
            "discordRpcFocusShowLabel": false,
            "discordRpcObs": true,
            "discordRpcObsUrl": "https://twitch.tv/woods",
            "discordRpcAgents": false,
            "discordRpcIdleMode": "off",
            "discordRpcIdleDetails": "",
            "discordRpcIdleState": "",
            "discordRpcFullscreenMode": "music_only",
            "discordRpcShowWoodsButton": true,
            "discordRpcActionButton": "auto",
            "discordRpcCustomButtonLabel": "",
            "discordRpcCustomButtonUrl": ""
        })
    }

    #[test]
    fn wire_frame_round_trips_header_and_json() {
        let payload = json!({"v": 1, "client_id": "123456789012345678"});
        let bytes = encode_frame(OP_HANDSHAKE, &payload).unwrap();
        let (op, len) = decode_frame_header(bytes[..8].try_into().unwrap());
        assert_eq!(op, OP_HANDSHAKE);
        assert_eq!(len, bytes.len() - 8);
        let decoded: Value = serde_json::from_slice(&bytes[8..]).unwrap();
        assert_eq!(decoded, payload);
    }

    #[test]
    fn music_activity_uses_listening_progress_bar_https_cover_and_buttons() {
        let settings = base_settings();
        let media = json!({
            "key": "ym:1",
            "title": "ток",
            "artist": "zhanulka",
            "album": "Single",
            "app": "ru.yandex.desktop.music.mod.connector",
            "appName": "Яндекс Музыка",
            "playing": true,
            "positionMs": 30_000,
            "durationMs": 180_000,
            "cover": "https://avatars.yandex.net/get-music-content/1/400x400"
        });
        let now_ms = 1_750_000_000_000;
        let res = build_activity(
            &settings,
            Some(&media),
            None,
            None,
            None,
            &Value::Null,
            &[],
            false,
            now_ms,
        )
        .expect("music activity");

        assert_eq!(res.mode, "music");
        assert_eq!(res.activity["type"], 2);
        assert_eq!(res.activity["status_display_type"], 1);
        assert_eq!(res.activity["details"], "ток");
        assert_eq!(res.activity["state"], "zhanulka");
        assert_eq!(
            res.activity["assets"]["large_image"],
            "https://avatars.yandex.net/get-music-content/1/400x400"
        );
        assert_eq!(res.activity["timestamps"]["start"], 1_750_000_000 - 30);
        assert_eq!(res.activity["timestamps"]["end"], 1_750_000_000 + 150);
        let buttons = res.activity["buttons"].as_array().unwrap();
        assert_eq!(buttons.len(), 2);
        assert_eq!(buttons[0]["label"], "Найти трек");
        assert!(buttons[0]["url"]
            .as_str()
            .unwrap()
            .starts_with("https://music.yandex.ru/search?text="));
        assert_eq!(buttons[1]["label"], "Woods Island");
    }

    #[test]
    fn video_switches_to_watching_and_pause_grace_expires() {
        let settings = base_settings();
        let video = json!({
            "key": "yt:1",
            "title": "Rust Async Deep Dive",
            "artist": "YouTube",
            "app": "chrome.exe",
            "appName": "Google Chrome",
            "playing": true,
            "positionMs": 10_000,
            "durationMs": 600_000
        });
        let now_ms = 1_750_000_000_000;
        let res = build_activity(&settings, Some(&video), None, None, None, &Value::Null, &[], false, now_ms).unwrap();
        assert_eq!(res.mode, "video");
        assert_eq!(res.activity["type"], 3);

        let mut paused = video.clone();
        paused["playing"] = json!(false);
        assert!(build_activity(&settings, Some(&paused), None, Some(now_ms - 5_000), None, &Value::Null, &[], false, now_ms).is_some());
        assert!(build_activity(&settings, Some(&paused), None, Some(now_ms - 20_000), None, &Value::Null, &[], false, now_ms).is_none());
    }

    #[test]
    fn focus_privacy_hides_custom_timer_label_unless_enabled() {
        let mut settings = base_settings();
        let now_ms = 1_750_000_000_000;
        let focus = FocusSnapshot {
            kind: "timer".into(),
            label: "Секретный звонок".into(),
            cycle: 0,
            ends_at_ms: now_ms + 600_000,
        };
        let private_res = build_activity(&settings, None, None, None, Some(&focus), &Value::Null, &[], false, now_ms).unwrap();
        assert_eq!(private_res.activity["details"], "Таймер фокуса");
        assert_eq!(private_res.activity["timestamps"]["end"], (now_ms + 600_000) / 1000);

        settings["discordRpcFocusShowLabel"] = json!(true);
        let public_res = build_activity(&settings, None, None, None, Some(&focus), &Value::Null, &[], false, now_ms).unwrap();
        assert_eq!(public_res.activity["details"], "Секретный звонок");
    }

    #[test]
    fn fullscreen_music_only_blocks_pet_and_focus_but_keeps_music() {
        let mut settings = base_settings();
        settings["discordRpcIdleMode"] = json!("pet");
        let now_ms = 1_750_000_000_000;
        assert!(build_activity(&settings, None, None, None, None, &Value::Null, &[], false, now_ms).is_some());
        assert!(build_activity(&settings, None, None, None, None, &Value::Null, &[], true, now_ms).is_none());
    }

    #[test]
    fn timestamp_drift_within_four_seconds_is_equivalent() {
        let a = Some(json!({"details": "Song", "timestamps": {"start": 1000, "end": 1200}}));
        let b = Some(json!({"details": "Song", "timestamps": {"start": 1002, "end": 1202}}));
        let seeked = Some(json!({"details": "Song", "timestamps": {"start": 1030, "end": 1230}}));
        assert!(activities_equivalent(&a, &b));
        assert!(!activities_equivalent(&a, &seeked));
    }

    #[test]
    fn short_single_char_title_is_padded_for_discord_minimum() {
        let padded = clamp_discord_text("X").unwrap();
        assert!(padded.chars().count() >= 2);
        assert!(is_valid_client_id("1234567890123456789"));
        assert!(!is_valid_client_id("abc123"));
    }
}
