//! Local calendar events and RFC 5545 ICS/iCal feed sync (Google Calendar, Apple iCloud, TickTick, Structured).
use crate::storage;
use chrono::{DateTime, NaiveDate, NaiveDateTime, TimeZone, Utc};
use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    sync::atomic::{AtomicU64, Ordering},
    sync::{Arc, Mutex},
    time::Duration,
};
use tauri::{AppHandle, Emitter};

const FILE_NAME: &str = "calendar.json";

static FEED_EVENTS: std::sync::LazyLock<Mutex<HashMap<String, Vec<Value>>>> =
    std::sync::LazyLock::new(|| Mutex::new(HashMap::new()));
static SYNC_REVISION: AtomicU64 = AtomicU64::new(0);
static LOCAL_WRITE: Mutex<()> = Mutex::new(());

pub fn load_local() -> Vec<Value> {
    storage::load_json_file(FILE_NAME)
        .and_then(|v| v.as_array().cloned())
        .unwrap_or_default()
}

pub fn save_local(events: &[Value]) -> Result<(), String> {
    storage::save_json_file(FILE_NAME, &Value::Array(events.to_vec()))
}

pub fn list_all() -> Vec<Value> {
    let mut all = load_local();
    for item in &mut all {
        if let Some(obj) = item.as_object_mut() {
            obj.entry("source").or_insert_with(|| json!("local"));
        }
    }
    if let Ok(feed) = FEED_EVENTS.lock() {
        all.extend(feed.values().flatten().cloned());
    }
    all.sort_by_key(|ev| ev["startMs"].as_i64().unwrap_or(i64::MAX));
    all
}

pub fn upsert_local(mut event: Value) -> Result<Vec<Value>, String> {
    let Some(obj) = event.as_object_mut() else {
        return Err("Calendar event must be an object".into());
    };
    let title = obj
        .get("title")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_owned())
        .unwrap_or_default();
    if title.is_empty() {
        return Err("Event title is required".into());
    }
    let id = obj
        .get("id")
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| crate::new_item_id("ev"));
    let start = obj.get("startMs").and_then(Value::as_i64).ok_or("Start time is required")?;
    let end = obj.get("endMs").and_then(Value::as_i64).ok_or("End time is required")?;
    if DateTime::from_timestamp_millis(start).is_none() || DateTime::from_timestamp_millis(end).is_none() || end <= start {
        return Err("Invalid event time".into());
    }
    obj.insert("id".into(), json!(id));
    obj.insert("title".into(), json!(title));
    obj.insert("source".into(), json!("local"));

    let _write = LOCAL_WRITE.lock().map_err(|_| "Calendar storage is busy")?;
    let mut list = load_local();
    if let Some(existing) = list.iter_mut().find(|e| e["id"].as_str() == Some(id.as_str())) {
        *existing = event;
    } else {
        list.push(event);
    }
    save_local(&list)?;
    Ok(list_all())
}

pub fn remove_local(id: &str) -> Result<Vec<Value>, String> {
    let _write = LOCAL_WRITE.lock().map_err(|_| "Calendar storage is busy")?;
    let mut list = load_local();
    list.retain(|e| e["id"].as_str() != Some(id));
    save_local(&list)?;
    Ok(list_all())
}

fn unfold_ics(text: &str) -> Vec<String> {
    let mut lines: Vec<String> = Vec::new();
    for raw in text.replace("\r\n", "\n").lines() {
        if (raw.starts_with(' ') || raw.starts_with('\t')) && !lines.is_empty() {
            if let Some(last) = lines.last_mut() {
                last.push_str(&raw[1..]);
            }
        } else {
            lines.push(raw.to_owned());
        }
    }
    lines
}

fn unescape_ics(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut chars = value.chars();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            match chars.next() {
                Some('n' | 'N') => out.push('\n'),
                Some(',') => out.push(','),
                Some(';') => out.push(';'),
                Some('\\') => out.push('\\'),
                Some(other) => {
                    out.push('\\');
                    out.push(other);
                }
                None => out.push('\\'),
            }
        } else {
            out.push(ch);
        }
    }
    out
}

fn parse_ics_time(value: &str, tzid: Option<&str>) -> Option<(i64, bool)> {
    let trimmed = value.trim();
    if trimmed.len() == 8 && trimmed.chars().all(|c| c.is_ascii_digit()) {
        let date = NaiveDate::parse_from_str(trimmed, "%Y%m%d").ok()?;
        let dt = date.and_hms_opt(0, 0, 0)?;
        let local = chrono::Local.from_local_datetime(&dt).single()?;
        return Some((local.timestamp_millis(), true));
    }
    if let Some(utc_str) = trimmed.strip_suffix('Z') {
        let dt = NaiveDateTime::parse_from_str(utc_str, "%Y%m%dT%H%M%S").ok()?;
        let utc: DateTime<Utc> = Utc.from_utc_datetime(&dt);
        return Some((utc.timestamp_millis(), false));
    }
    if let Ok(dt) = NaiveDateTime::parse_from_str(trimmed, "%Y%m%dT%H%M%S") {
        if let Some(tzid) = tzid {
            let tz: chrono_tz::Tz = tzid.trim_matches('"').parse().ok()?;
            return Some((tz.from_local_datetime(&dt).earliest()?.timestamp_millis(), false));
        }
        let local = chrono::Local
            .from_local_datetime(&dt)
            .earliest()
            .unwrap_or_else(|| DateTime::from(Utc.from_utc_datetime(&dt)));
        return Some((local.timestamp_millis(), false));
    }
    None
}

fn parse_ics(text: &str, feed_label: &str, feed_id: &str, range: (i64, i64)) -> Vec<Value> {
    let mut events = Vec::new();
    let mut in_event = false;
    let mut uid = String::new();
    let mut title = String::new();
    let mut location = String::new();
    let mut start: Option<(i64, bool)> = None;
    let mut end: Option<(i64, bool)> = None;
    let mut cancelled = false;
    let mut nested = 0usize;
    let mut recurrence = Vec::new();
    let mut exception = None;
    let mut overrides = HashSet::new();

    for line in unfold_ics(text) {
        if line.eq_ignore_ascii_case("BEGIN:VEVENT") {
            in_event = true;
            uid.clear();
            title.clear();
            location.clear();
            start = None;
            end = None;
            cancelled = false;
            nested = 0;
            recurrence.clear();
            exception = None;
            continue;
        }
        if line.eq_ignore_ascii_case("END:VEVENT") {
            if let Some(original) = exception {
                overrides.insert((uid.clone(), original));
            }
            if in_event && !cancelled {
                if let Some((start_ms, all_day)) = start {
                    if !title.is_empty() {
                        let end_ms = end.map(|(ms, _)| ms).filter(|ms| *ms > start_ms).unwrap_or_else(|| {
                            let fallback = start_ms + if all_day { 86_400_000 } else { 3_600_000 };
                            if !all_day { return fallback; }
                            DateTime::from_timestamp_millis(start_ms)
                                .and_then(|at| at.with_timezone(&chrono::Local).checked_add_days(chrono::Days::new(1)))
                                .map_or(fallback, |at| at.timestamp_millis())
                        });
                        let duration = end_ms - start_ms;
                        let mut starts = vec![start_ms];
                        if recurrence.len() > 1 {
                            if let (Ok(rule), Some(after), Some(before)) = (
                                recurrence.join("\n").parse::<rrule::RRuleSet>(),
                                DateTime::from_timestamp_millis(range.0.saturating_sub(duration)),
                                DateTime::from_timestamp_millis(range.1),
                            ) {
                                starts = rule.after(after.with_timezone(&rrule::Tz::UTC))
                                    .before(before.with_timezone(&rrule::Tz::UTC))
                                    .all(512).dates.into_iter().map(|at| at.timestamp_millis()).collect();
                            }
                        }
                        for at in starts {
                            if at > range.1 || at.saturating_add(duration) < range.0 { continue; }
                            let id = if uid.is_empty() {
                                format!("ics-{feed_id}-{at}-{}", events.len())
                            } else {
                                format!("ics-{feed_id}-{uid}-{}", exception.unwrap_or(at))
                            };
                            events.push((uid.clone(), exception.is_some(), at, json!({
                                "id": id, "title": title, "location": location,
                                "startMs": at, "endMs": at + duration, "allDay": all_day,
                                "source": feed_label, "color": "#8ea2ff",
                            })));
                            if events.len() >= 5_000 { break; }
                        }
                    }
                }
            }
            in_event = false;
            if events.len() >= 5_000 { break; }
            continue;
        }
        if !in_event {
            continue;
        }
        let Some((key_raw, val)) = line.split_once(':') else {
            continue;
        };
        let mut parts = key_raw.split(';');
        let key = parts.next().unwrap_or_default().to_ascii_uppercase();
        if key == "BEGIN" { nested += 1; continue; }
        if key == "END" { nested = nested.saturating_sub(1); continue; }
        if nested > 0 { continue; }
        let tzid = parts.filter_map(|part| part.split_once('='))
            .find_map(|(name, value)| name.eq_ignore_ascii_case("TZID").then_some(value));
        match key.as_str() {
            "UID" => uid = val.trim().to_owned(),
            "SUMMARY" => title = unescape_ics(val.trim()),
            "LOCATION" => location = unescape_ics(val.trim()),
            "DTSTART" => {
                start = parse_ics_time(val, tzid);
                recurrence.insert(0, line);
            }
            "DTEND" => end = parse_ics_time(val, tzid),
            "STATUS" => cancelled = val.trim().eq_ignore_ascii_case("CANCELLED"),
            "RECURRENCE-ID" => exception = parse_ics_time(val, tzid).map(|(at, _)| at),
            "RRULE" | "RDATE" | "EXDATE" if recurrence.len() < 100 => recurrence.push(line),
            _ => {}
        }
    }
    let mut ids = HashSet::new();
    events.into_iter().filter_map(|(uid, exception, at, event)| {
        if (!exception && overrides.contains(&(uid, at))) || !ids.insert(event["id"].as_str()?.to_owned()) {
            return None;
        }
        Some(event)
    }).collect()
}

fn feed_label(url: &str) -> String {
    let lower = url.to_lowercase();
    if lower.contains("google.com") {
        "Google Calendar".into()
    } else if lower.contains("icloud.com") || lower.contains("apple.com") {
        "Apple Calendar".into()
    } else if lower.contains("ticktick.com") {
        "TickTick".into()
    } else if lower.contains("structured") {
        "Structured".into()
    } else {
        "iCal".into()
    }
}

pub async fn sync_feeds(urls: &[String]) -> Result<Vec<Value>, String> {
    let revision = SYNC_REVISION.fetch_add(1, Ordering::SeqCst) + 1;
    let valid_urls: HashSet<String> = urls
        .iter()
        .filter_map(|raw| {
            let raw = raw.trim();
            let url = raw.strip_prefix("webcal://").map_or_else(|| raw.to_owned(), |tail| format!("https://{tail}"));
            let parsed = reqwest::Url::parse(&url).ok()?;
            (matches!(parsed.scheme(), "http" | "https") && parsed.host_str().is_some() &&
                parsed.username().is_empty() && parsed.password().is_none()).then(|| parsed.to_string())
        })
        .take(6)
        .collect();
    if urls.iter().any(|url| !url.trim().is_empty()) && valid_urls.is_empty() {
        return Err("No valid .ics or webcal:// links".into());
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent(concat!("WoodsIsland/", env!("CARGO_PKG_VERSION")))
        .build().map_err(|_| "Calendar network unavailable")?;
    let now_ms = chrono::Utc::now().timestamp_millis();
    let min_ms = now_ms - 7 * 86_400_000;
    let max_ms = now_ms + 90 * 86_400_000;
    let mut tasks = tokio::task::JoinSet::new();
    for url in valid_urls.iter().cloned() {
        let client = client.clone();
        tasks.spawn(async move {
            let mut response = client.get(&url).send().await.ok()?.error_for_status().ok()?;
            let mut data = Vec::new();
            while let Some(chunk) = response.chunk().await.ok()? {
                if data.len() + chunk.len() > 4 * 1024 * 1024 {
                    return None;
                }
                data.extend_from_slice(&chunk);
            }
            let text = std::str::from_utf8(&data).ok()?;
            if !text.trim_start_matches('\u{feff}').lines().next()?.eq_ignore_ascii_case("BEGIN:VCALENDAR") {
                return None;
            }
            use sha2::{Digest, Sha256};
            let digest = format!("{:x}", Sha256::digest(url.as_bytes()));
            let events = parse_ics(text, &feed_label(&url), &digest[..16], (min_ms, max_ms));
            Some((url, events))
        });
    }
    let mut synced = HashMap::new();
    while let Some(result) = tasks.join_next().await {
        if let Ok(Some((url, events))) = result { synced.insert(url, events); }
    }
    let failed = !valid_urls.is_empty() && synced.is_empty();
    if let Ok(mut guard) = FEED_EVENTS.lock() {
        if SYNC_REVISION.load(Ordering::SeqCst) == revision {
            guard.retain(|url, _| valid_urls.contains(url));
            guard.extend(synced);
        }
    }
    if failed {
        return Err("Calendar feeds could not be read. Check the URLs and try again.".into());
    }
    Ok(list_all())
}

pub fn start(app: AppHandle, state: Arc<crate::AppState>) {
    tauri::async_runtime::spawn(async move {
        let mut last_sync: Option<std::time::Instant> = None;
        let mut last_feeds = Vec::new();
        let mut announced = HashSet::new();
        loop {
            let feeds: Vec<String> = state
                .settings
                .lock()
                .ok()
                .and_then(|s| s["calendarFeeds"].as_array().cloned())
                .unwrap_or_default()
                .into_iter()
                .filter_map(|v| v.as_str().map(str::to_owned))
                .collect();
            if feeds != last_feeds
                || (!feeds.is_empty()
                    && last_sync.is_none_or(|at| at.elapsed() >= Duration::from_secs(600)))
            {
                if let Ok(all) = sync_feeds(&feeds).await {
                    let _ = app.emit("calendar:update", &all);
                }
                last_feeds = feeds;
                last_sync = Some(std::time::Instant::now());
            }
            let now_ms = chrono::Utc::now().timestamp_millis();
            announced.retain(|(_, start): &(String, i64)| *start >= now_ms);
            for ev in list_all() {
                let start_ms = ev["startMs"].as_i64().unwrap_or(0);
                let all_day = ev["allDay"].as_bool().unwrap_or(false);
                if all_day {
                    continue;
                }
                let delta = start_ms - now_ms;
                if (0..=600_000).contains(&delta) {
                    let fresh = announced.insert((ev["id"].as_str().unwrap_or("").to_owned(), start_ms));
                    if fresh {
                        let _ = app.emit("calendar:upcoming", &ev);
                    }
                }
            }
            tokio::time::sleep(Duration::from_secs(30)).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_rfc5545_folded_vevents() {
        let ics = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:abc-1\r\nSUMMARY:Woods Island \r\n Release Sync\\, Team\r\nDTSTART:20261201T090000Z\r\nDTEND:20261201T100000Z\r\nLOCATION:Zoom\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
        let events = parse_ics(ics, "Google Calendar", "test", (0, i64::MAX));
        assert_eq!(events.len(), 1);
        assert_eq!(events[0]["title"], "Woods Island Release Sync, Team");
        assert_eq!(events[0]["location"], "Zoom");
        assert_eq!(events[0]["source"], "Google Calendar");
        assert_eq!(events[0]["allDay"], false);
        assert!(events[0]["endMs"].as_i64().unwrap() > events[0]["startMs"].as_i64().unwrap());
    }

    #[test]
    fn unescape_ics_preserves_escaped_backslash_before_n() {
        assert_eq!(unescape_ics(r"line1\nline2\Nline3\,a\;b\\n\\"), "line1\nline2\nline3,a;b\\n\\");
    }

    #[test]
    fn ny_calendar_respects_wall_time_exclusions_and_moved_events() {
        let ics = "BEGIN:VEVENT\nUID:one\nSUMMARY:Weekly\nDTSTART;TZID=America/New_York:20261025T090000\nRRULE:FREQ=WEEKLY;COUNT=4\nEXDATE;TZID=America/New_York:20261108T090000\nEND:VEVENT\nBEGIN:VEVENT\nUID:one\nSUMMARY:Moved\nRECURRENCE-ID;TZID=America/New_York:20261115T090000\nDTSTART;TZID=America/New_York:20261115T120000\nEND:VEVENT";
        let ts = |text: &str| DateTime::parse_from_rfc3339(text).unwrap().timestamp_millis();
        let events = parse_ics(ics, "iCal", "one", (ts("2026-10-24T00:00:00Z"), ts("2026-11-30T00:00:00Z")));
        assert_eq!(events.iter().map(|ev| ev["startMs"].as_i64().unwrap()).collect::<Vec<_>>(),
            [ts("2026-10-25T13:00:00Z"), ts("2026-11-01T14:00:00Z"), ts("2026-11-15T17:00:00Z")]);
    }
}
