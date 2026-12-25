//! Opt-in loopback-only HTTP API (127.0.0.1) so third-party apps and scripts
//! (e.g. DeskBuds, Home Assistant scripts, stream tools) can display custom cards
//! or compact status pills on Woods Island. Disabled by default.

use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Notify;

pub const DEFAULT_PORT: u16 = 47821;
const MAX_REQUEST_BYTES: usize = 16 * 1024;
const MAX_PILLS: usize = 8;
const MAX_TTL_SECS: u64 = 3600;
const DEFAULT_TTL_SECS: u64 = 120;
const SECRET_NAME: &str = "local-api-token";

#[derive(Clone, Debug)]
struct PillEntry {
    id: String,
    text: String,
    tooltip: String,
    expires_at: Instant,
}

#[derive(Default)]
struct State {
    enabled: bool,
    running: bool,
    port: u16,
    token: String,
    error: Option<String>,
    generation: u64,
    pills: BTreeMap<String, PillEntry>,
}

static STATE: OnceLock<Mutex<State>> = OnceLock::new();
static WAKE: OnceLock<Notify> = OnceLock::new();
static STARTED: OnceLock<()> = OnceLock::new();

fn state() -> &'static Mutex<State> {
    STATE.get_or_init(|| Mutex::new(State { port: DEFAULT_PORT, ..Default::default() }))
}

fn wake() -> &'static Notify {
    WAKE.get_or_init(Notify::new)
}

fn generate_token() -> String {
    use sha2::{Digest, Sha256};
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let pid = std::process::id();
    let mut hasher = Sha256::new();
    hasher.update(nanos.to_le_bytes());
    hasher.update(pid.to_le_bytes());
    hasher.update(format!("{:p}", &nanos).as_bytes());
    let digest = hasher.finalize();
    digest.iter().take(16).map(|b| format!("{b:02x}")).collect()
}

fn ensure_token() -> String {
    if let Some(existing) = crate::storage::load_secret(SECRET_NAME) {
        let trimmed = existing.trim();
        if trimmed.len() >= 16 {
            return trimmed.to_owned();
        }
    }
    let token = generate_token();
    let _ = crate::storage::save_secret(SECRET_NAME, &token);
    token
}

pub fn clamp_port(raw: Option<u64>) -> u16 {
    raw.map(|p| p.clamp(1024, 65535) as u16).unwrap_or(DEFAULT_PORT)
}

pub fn status() -> Value {
    let guard = state().lock().unwrap_or_else(|e| e.into_inner());
    let port = if guard.port == 0 { DEFAULT_PORT } else { guard.port };
    json!({
        "enabled": guard.enabled,
        "running": guard.running,
        "port": port,
        "url": format!("http://127.0.0.1:{port}"),
        "token": guard.token,
        "error": guard.error,
    })
}

pub fn regenerate_token() -> Value {
    let token = generate_token();
    let _ = crate::storage::save_secret(SECRET_NAME, &token);
    {
        let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
        guard.token = token;
    }
    status()
}

pub fn configure(settings: &Value) {
    let enabled = settings["localApiEnabled"].as_bool().unwrap_or(false);
    let port = clamp_port(settings["localApiPort"].as_u64());
    let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
    if guard.token.is_empty() {
        guard.token = ensure_token();
    }
    if guard.enabled != enabled || guard.port != port {
        guard.enabled = enabled;
        guard.port = port;
        guard.error = None;
        guard.generation = guard.generation.wrapping_add(1);
        drop(guard);
        wake().notify_one();
    }
}

pub fn start(app: AppHandle, settings: &Value) {
    configure(settings);
    if STARTED.set(()).is_err() {
        return;
    }
    tauri::async_runtime::spawn(async move {
        run_loop(app).await;
    });
}

fn pills_snapshot(map: &mut BTreeMap<String, PillEntry>, now: Instant) -> Vec<Value> {
    map.retain(|_, entry| entry.expires_at > now);
    map.values()
        .map(|entry| {
            json!({
                "id": entry.id,
                "text": entry.text,
                "tooltip": entry.tooltip,
            })
        })
        .collect()
}

fn sanitize_text(value: Option<&Value>, max_chars: usize) -> String {
    value
        .and_then(Value::as_str)
        .unwrap_or("")
        .replace(['\r', '\n'], " ")
        .trim()
        .chars()
        .take(max_chars)
        .collect()
}

fn sanitize_id(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 48 {
        return None;
    }
    if trimmed.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.')) {
        Some(trimmed.to_owned())
    } else {
        None
    }
}

fn authorize(headers: &[(String, String)], expected: &str) -> bool {
    if expected.is_empty() {
        return false;
    }
    headers
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case("authorization"))
        .and_then(|(_, v)| v.strip_prefix("Bearer "))
        .is_some_and(|got| {
            let a = got.trim().as_bytes();
            let b = expected.as_bytes();
            a.len() == b.len() && a.iter().zip(b.iter()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
        })
}

fn parse_http(raw: &[u8]) -> Result<(String, String, Vec<(String, String)>, Vec<u8>), (u16, &'static str)> {
    let header_end = raw
        .windows(4)
        .position(|w| w == b"\r\n\r\n")
        .ok_or((400, "Malformed HTTP request"))?;
    let head = std::str::from_utf8(&raw[..header_end]).map_err(|_| (400, "Invalid UTF-8 headers"))?;
    let body = raw[header_end + 4..].to_vec();
    let mut lines = head.split("\r\n");
    let first = lines.next().ok_or((400, "Empty request"))?;
    let mut parts = first.split_whitespace();
    let method = parts.next().ok_or((400, "Missing method"))?.to_ascii_uppercase();
    let path = parts.next().ok_or((400, "Missing path"))?.split('?').next().unwrap_or("/").to_owned();
    let mut headers = Vec::new();
    for line in lines {
        if let Some((k, v)) = line.split_once(':') {
            headers.push((k.trim().to_owned(), v.trim().to_owned()));
        }
    }
    Ok((method, path, headers, body))
}

async fn write_json(stream: &mut TcpStream, code: u16, reason: &str, body: Value) {
    let payload = body.to_string();
    let response = format!(
        "HTTP/1.1 {code} {reason}\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{payload}",
        payload.len()
    );
    let _ = stream.write_all(response.as_bytes()).await;
    let _ = stream.flush().await;
}

async fn read_request(stream: &mut TcpStream) -> Result<Vec<u8>, (u16, &'static str)> {
    let mut buf = Vec::with_capacity(2048);
    let mut chunk = [0u8; 2048];
    let mut expected_total: Option<usize> = None;
    loop {
        let n = tokio::time::timeout(Duration::from_secs(3), stream.read(&mut chunk))
            .await
            .map_err(|_| (408, "Request timeout"))?
            .map_err(|_| (400, "Read failed"))?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);
        if buf.len() > MAX_REQUEST_BYTES {
            return Err((413, "Request too large"));
        }
        if expected_total.is_none() {
            if let Some(end) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
                let head = std::str::from_utf8(&buf[..end]).unwrap_or("");
                let content_len = head
                    .lines()
                    .find_map(|line| {
                        let (k, v) = line.split_once(':')?;
                        k.trim().eq_ignore_ascii_case("content-length").then(|| v.trim().parse::<usize>().ok()).flatten()
                    })
                    .unwrap_or(0);
                if end + 4 + content_len > MAX_REQUEST_BYTES {
                    return Err((413, "Payload too large"));
                }
                expected_total = Some(end + 4 + content_len);
            }
        }
        if let Some(total) = expected_total {
            if buf.len() >= total {
                break;
            }
        }
    }
    Ok(buf)
}

async fn handle_request(
    method: &str,
    path: &str,
    headers: &[(String, String)],
    body: &[u8],
    token: &str,
    on_card: impl FnOnce(Value),
    on_pills: impl FnOnce(Vec<Value>),
) -> (u16, &'static str, Value) {
    if method == "GET" && path == "/v1/health" {
        return (200, "OK", json!({ "ok": true, "version": env!("CARGO_PKG_VERSION") }));
    }
    if !authorize(headers, token) {
        return (401, "Unauthorized", json!({ "error": "Invalid or missing Bearer token" }));
    }
    if method == "POST" && path == "/v1/card" {
        let Ok(payload) = serde_json::from_slice::<Value>(body) else {
            return (400, "Bad Request", json!({ "error": "Invalid JSON body" }));
        };
        let title = sanitize_text(payload.get("title"), 80);
        if title.is_empty() {
            return (400, "Bad Request", json!({ "error": "title is required" }));
        }
        let subtitle = sanitize_text(payload.get("subtitle"), 140);
        let badge = sanitize_text(payload.get("badge"), 20);
        let tone = match payload["tone"].as_str().unwrap_or("info") {
            "ok" | "warn" | "danger" => payload["tone"].as_str().unwrap_or("info"),
            _ => "info",
        };
        let duration_ms = payload["durationMs"].as_u64().unwrap_or(4000).clamp(1500, 15000);
        on_card(json!({
            "title": title,
            "subtitle": subtitle,
            "badge": badge,
            "tone": tone,
            "durationMs": duration_ms,
        }));
        return (200, "OK", json!({ "ok": true }));
    }
    if method == "POST" && path == "/v1/pill" {
        let Ok(payload) = serde_json::from_slice::<Value>(body) else {
            return (400, "Bad Request", json!({ "error": "Invalid JSON body" }));
        };
        let Some(id) = payload["id"].as_str().and_then(sanitize_id) else {
            return (400, "Bad Request", json!({ "error": "valid id is required" }));
        };
        let text = sanitize_text(payload.get("text"), 40);
        if text.is_empty() {
            return (400, "Bad Request", json!({ "error": "text is required" }));
        }
        let tooltip = sanitize_text(payload.get("tooltip"), 160);
        let ttl = payload["ttlSec"].as_u64().unwrap_or(DEFAULT_TTL_SECS).clamp(5, MAX_TTL_SECS);
        let snapshot = {
            let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
            let now = Instant::now();
            guard.pills.retain(|_, e| e.expires_at > now);
            if !guard.pills.contains_key(&id) && guard.pills.len() >= MAX_PILLS {
                return (429, "Too Many Requests", json!({ "error": "Too many active custom pills" }));
            }
            guard.pills.insert(
                id.clone(),
                PillEntry { id, text, tooltip, expires_at: now + Duration::from_secs(ttl) },
            );
            pills_snapshot(&mut guard.pills, now)
        };
        on_pills(snapshot);
        return (200, "OK", json!({ "ok": true }));
    }
    if method == "DELETE" {
        if let Some(raw_id) = path.strip_prefix("/v1/pill/") {
            let Some(id) = sanitize_id(raw_id) else {
                return (400, "Bad Request", json!({ "error": "invalid pill id" }));
            };
            let snapshot = {
                let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
                guard.pills.remove(&id);
                pills_snapshot(&mut guard.pills, Instant::now())
            };
            on_pills(snapshot);
            return (200, "OK", json!({ "ok": true }));
        }
    }
    (404, "Not Found", json!({ "error": "Unknown endpoint" }))
}

async fn run_loop(app: AppHandle) {
    loop {
        let (enabled, port, gen) = {
            let guard = state().lock().unwrap_or_else(|e| e.into_inner());
            (guard.enabled, guard.port, guard.generation)
        };
        if !enabled {
            let cleared = {
                let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
                guard.running = false;
                let had = !guard.pills.is_empty();
                guard.pills.clear();
                had
            };
            if cleared {
                let _ = app.emit("api:pills", json!([]));
            }
            wake().notified().await;
            continue;
        }
        let listener = match TcpListener::bind(("127.0.0.1", port)).await {
            Ok(l) => {
                let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
                guard.running = true;
                guard.error = None;
                l
            }
            Err(err) => {
                {
                    let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
                    guard.running = false;
                    guard.error = Some(err.to_string());
                }
                tokio::select! {
                    _ = wake().notified() => {}
                    _ = tokio::time::sleep(Duration::from_secs(5)) => {}
                }
                continue;
            }
        };
        let app_arc = Arc::new(app.clone());
        let mut expiry = tokio::time::interval(Duration::from_secs(5));
        loop {
            let current_gen = state().lock().unwrap_or_else(|e| e.into_inner()).generation;
            if current_gen != gen {
                break;
            }
            tokio::select! {
                _ = wake().notified() => {
                    break;
                }
                _ = expiry.tick() => {
                    let expired_change = {
                        let mut guard = state().lock().unwrap_or_else(|e| e.into_inner());
                        let before = guard.pills.len();
                        let snap = pills_snapshot(&mut guard.pills, Instant::now());
                        (before != guard.pills.len()).then_some(snap)
                    };
                    if let Some(snap) = expired_change {
                        let _ = app_arc.emit("api:pills", snap);
                    }
                }
                accepted = listener.accept() => {
                    let Ok((mut stream, _addr)) = accepted else { continue; };
                    let app_conn = app_arc.clone();
                    tauri::async_runtime::spawn(async move {
                        let raw = match read_request(&mut stream).await {
                            Ok(r) => r,
                            Err((code, msg)) => {
                                write_json(&mut stream, code, msg, json!({ "error": msg })).await;
                                return;
                            }
                        };
                        let (method, path, headers, body) = match parse_http(&raw) {
                            Ok(v) => v,
                            Err((code, msg)) => {
                                write_json(&mut stream, code, msg, json!({ "error": msg })).await;
                                return;
                            }
                        };
                        let token = state().lock().unwrap_or_else(|e| e.into_inner()).token.clone();
                        let (code, reason, reply) = handle_request(
                            &method,
                            &path,
                            &headers,
                            &body,
                            &token,
                            |card| { let _ = app_conn.emit("api:card", card); },
                            |pills| { let _ = app_conn.emit("api:pills", pills); },
                        ).await;
                        write_json(&mut stream, code, reason, reply).await;
                    });
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn api_enforces_bearer_auth_sanitizes_cards_and_expires_pills() {
        let token = "test-secret-token-1234";
        let (code, _, body) = handle_request("GET", "/v1/health", &[], b"", token, |_| {}, |_| {}).await;
        assert_eq!(code, 200);
        assert_eq!(body["ok"], true);

        let (code, _, _) = handle_request(
            "POST",
            "/v1/card",
            &[],
            br#"{"title":"Hi"}"#,
            token,
            |_| panic!("unauthorized request must not emit"),
            |_| {},
        ).await;
        assert_eq!(code, 401);

        let auth = vec![("Authorization".to_owned(), format!("Bearer {token}"))];
        let captured_card = Arc::new(Mutex::new(None));
        let cap_clone = captured_card.clone();
        let (code, _, _) = handle_request(
            "POST",
            "/v1/card",
            &auth,
            br#"{"title":"DeskBuds\nLow","subtitle":"Left 15%","tone":"warn","durationMs":999999}"#,
            token,
            move |card| { *cap_clone.lock().unwrap() = Some(card); },
            |_| {},
        ).await;
        assert_eq!(code, 200);
        let card = captured_card.lock().unwrap().clone().unwrap();
        assert_eq!(card["title"], "DeskBuds Low");
        assert_eq!(card["tone"], "warn");
        assert_eq!(card["durationMs"], 15000);

        let pills_seen = Arc::new(Mutex::new(Vec::<Value>::new()));
        let p_clone = pills_seen.clone();
        let (code, _, _) = handle_request(
            "POST",
            "/v1/pill",
            &auth,
            r#"{"id":"deskbuds","text":"80% · 75%","ttlSec":60}"#.as_bytes(),
            token,
            |_| {},
            move |pills| { *p_clone.lock().unwrap() = pills; },
        ).await;
        assert_eq!(code, 200);
        assert_eq!(pills_seen.lock().unwrap().len(), 1);

        let p_clone2 = pills_seen.clone();
        let (code, _, _) = handle_request(
            "DELETE",
            "/v1/pill/deskbuds",
            &auth,
            b"",
            token,
            |_| {},
            move |pills| { *p_clone2.lock().unwrap() = pills; },
        ).await;
        assert_eq!(code, 200);
        assert!(pills_seen.lock().unwrap().is_empty());

        // Test TTL expiry filtering
        let mut map = BTreeMap::new();
        let now = Instant::now();
        map.insert("old".into(), PillEntry { id: "old".into(), text: "x".into(), tooltip: "".into(), expires_at: now - Duration::from_secs(1) });
        map.insert("fresh".into(), PillEntry { id: "fresh".into(), text: "y".into(), tooltip: "".into(), expires_at: now + Duration::from_secs(60) });
        let snap = pills_snapshot(&mut map, now);
        assert_eq!(snap.len(), 1);
        assert_eq!(snap[0]["id"], "fresh");
    }

    #[test]
    fn http_parser_and_id_sanitizer_reject_invalid_inputs() {
        assert!(sanitize_id("../bad").is_none());
        assert!(sanitize_id("").is_none());
        assert_eq!(sanitize_id("deskbuds_1.0").as_deref(), Some("deskbuds_1.0"));
        assert!(parse_http(b"incomplete").is_err());
        let (m, p, h, b) = parse_http(b"POST /v1/card?x=1 HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n{}").unwrap();
        assert_eq!(m, "POST");
        assert_eq!(p, "/v1/card");
        assert_eq!(h.len(), 1);
        assert_eq!(b, b"{}");
    }
}
