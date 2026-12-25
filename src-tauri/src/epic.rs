//! Epic Games Launcher download progress from local manifest `.item` files.
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    time::{Duration, Instant},
};

const ACTIVITY_GRACE: Duration = Duration::from_secs(20);
const MAX_STAGING_FILES: usize = 4000;

struct Progress {
    bytes: u64,
    moved_at: Option<Instant>,
    was_active: bool,
}

#[derive(Default)]
pub struct Downloads {
    previous: HashMap<String, Progress>,
    last: Option<Instant>,
    icon_cache: HashMap<String, Option<String>>,
}

fn manifests_dir() -> PathBuf {
    if let Some(path) = std::env::var_os("WOODS_ISLAND_EPIC_PATH") {
        return PathBuf::from(path);
    }
    PathBuf::from(r"C:\ProgramData\Epic\EpicGamesLauncher\Data\Manifests")
}

fn dir_size_bounded(root: &Path, max_files: usize) -> u64 {
    if !root.exists() {
        return 0;
    }
    let mut stack = vec![root.to_path_buf()];
    let mut total = 0u64;
    let mut seen = 0usize;
    while let Some(dir) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            seen += 1;
            if seen > max_files {
                return total;
            }
            let Ok(ft) = entry.file_type() else {
                continue;
            };
            if ft.is_dir() {
                stack.push(entry.path());
            } else if ft.is_file() {
                if let Ok(meta) = entry.metadata() {
                    total = total.saturating_add(meta.len());
                }
            }
        }
    }
    total
}

impl Downloads {
    pub fn poll(&mut self, enabled: bool) -> (Vec<Value>, Vec<Value>) {
        let isolated = crate::win::WindowManager::passive_qa()
            && std::env::var_os("WOODS_ISLAND_EPIC_PATH").is_some();
        let running = isolated
            || crate::telemetry::running_processes()
                .iter()
                .any(|p| p.eq_ignore_ascii_case("epicgameslauncher.exe"));
        if !enabled || !running {
            self.previous.clear();
            self.last = None;
            return (vec![], vec![]);
        }
        let dir = manifests_dir();
        if !dir.is_dir() {
            self.previous.clear();
            self.last = None;
            return (vec![], vec![]);
        }
        self.poll_dir(&dir, Instant::now())
    }

    fn game_icon(&mut self, app_name: &str, install_location: &str, launch_exe: &str) -> Option<String> {
        if let Some(cached) = self.icon_cache.get(app_name) {
            return cached.clone();
        }
        let icon = if !install_location.is_empty() && !launch_exe.is_empty() {
            let exe_path = Path::new(install_location).join(launch_exe);
            if exe_path.is_file() {
                crate::system::icon(&exe_path.to_string_lossy())
            } else {
                None
            }
        } else {
            None
        };
        self.icon_cache.insert(app_name.to_owned(), icon.clone());
        icon
    }

    fn poll_dir(&mut self, dir: &Path, now: Instant) -> (Vec<Value>, Vec<Value>) {
        let elapsed = self
            .last
            .replace(now)
            .map(|t| now.saturating_duration_since(t).as_secs_f64().max(0.01))
            .unwrap_or(1.0);
        let mut active = Vec::new();
        let mut done = Vec::new();
        let mut observed = HashMap::new();

        let Ok(entries) = std::fs::read_dir(dir) else {
            return (active, done);
        };

        for entry in entries.flatten().take(500) {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()).map(|e| !e.eq_ignore_ascii_case("item")).unwrap_or(true) {
                continue;
            }
            let Ok(raw) = std::fs::read_to_string(&path) else {
                continue;
            };
            let Ok(manifest) = serde_json::from_str::<Value>(&raw) else {
                continue;
            };
            let app_name = manifest["AppName"].as_str().unwrap_or_default().trim();
            if app_name.is_empty() {
                continue;
            }
            let display_name = manifest["DisplayName"]
                .as_str()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or(app_name);
            let install_location = manifest["InstallLocation"].as_str().unwrap_or_default();
            let launch_exe = manifest["LaunchExecutable"].as_str().unwrap_or_default();
            let staging_dir = manifest["StagingDir"]
                .as_str()
                .filter(|s| !s.trim().is_empty())
                .map(PathBuf::from)
                .unwrap_or_else(|| PathBuf::from(install_location).join(".egstore").join("bps").join("Install"));
            let total = manifest["InstallSize"].as_u64().unwrap_or(0);
            let incomplete = manifest["bIsIncompleteInstall"].as_bool().unwrap_or(false);
            let id = format!("epic:{app_name}");
            let launch_url = format!("com.epicgames.launcher://apps/{app_name}?action=launch&silent=true");
            let prev = self.previous.get(&id);

            if incomplete {
                let bytes = dir_size_bounded(&staging_dir, MAX_STAGING_FILES);
                let moved = prev.is_some_and(|p| bytes > p.bytes);
                let moved_at = if moved {
                    Some(now)
                } else {
                    prev.filter(|p| bytes >= p.bytes).and_then(|p| p.moved_at)
                };
                let recent = moved_at.is_some_and(|at| now.saturating_duration_since(at) < ACTIVITY_GRACE);
                let speed = if moved {
                    bytes.saturating_sub(prev.map(|p| p.bytes).unwrap_or(0)) as f64 / elapsed
                } else {
                    0.0
                };
                let is_active = recent;
                if is_active {
                    let icon = self.game_icon(app_name, install_location, launch_exe);
                    active.push(json!({
                        "id": id,
                        "appid": app_name,
                        "name": display_name,
                        "path": install_location,
                        "size": bytes,
                        "total": (total > 0).then_some(total),
                        "speed": speed,
                        "phase": "download",
                        "source": "epic",
                        "launchUrl": launch_url,
                        "icon": icon,
                    }));
                }
                observed.insert(
                    id,
                    Progress {
                        bytes,
                        moved_at,
                        was_active: is_active,
                    },
                );
            } else if prev.is_some_and(|p| p.was_active) {
                let icon = self.game_icon(app_name, install_location, launch_exe);
                done.push(json!({
                    "id": id,
                    "appid": app_name,
                    "name": display_name,
                    "path": install_location,
                    "size": total,
                    "total": (total > 0).then_some(total),
                    "speed": 0.0,
                    "phase": "download",
                    "source": "epic",
                    "launchUrl": launch_url,
                    "icon": icon,
                }));
                observed.insert(
                    id,
                    Progress {
                        bytes: total,
                        moved_at: None,
                        was_active: false,
                    },
                );
            }
        }
        self.previous = observed;
        (active, done)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> PathBuf {
        static SEQ: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
        let dir = std::env::temp_dir()
            .join("woodscorp_obs/fixtures")
            .join(format!(
                "epic-{}-{}-{}",
                std::process::id(),
                crate::media::now_ms(),
                SEQ.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
            ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn epic_tracks_active_download_and_emits_done_on_completion() {
        let root = fixture();
        let manifests = root.join("manifests");
        let staging = root.join("staging");
        let install = root.join("game");
        std::fs::create_dir_all(&manifests).unwrap();
        std::fs::create_dir_all(&staging).unwrap();
        std::fs::create_dir_all(&install).unwrap();
        let manifest_path = manifests.join("TestGame.item");
        let write_item = |incomplete: bool| {
            std::fs::write(
                &manifest_path,
                json!({
                    "AppName": "TestGame",
                    "DisplayName": "Test Epic Game",
                    "InstallLocation": install.to_string_lossy(),
                    "StagingDir": staging.to_string_lossy(),
                    "LaunchExecutable": "game.exe",
                    "InstallSize": 1000,
                    "bIsIncompleteInstall": incomplete
                })
                .to_string(),
            )
            .unwrap();
        };

        let mut d = Downloads::default();
        let now = Instant::now();
        write_item(true);
        std::fs::write(staging.join("chunk1.bin"), vec![0u8; 100]).unwrap();
        assert!(d.poll_dir(&manifests, now).0.is_empty());

        std::fs::write(staging.join("chunk2.bin"), vec![0u8; 250]).unwrap();
        let (active, done) = d.poll_dir(&manifests, now + Duration::from_secs(1));
        assert_eq!(active.len(), 1);
        assert!(done.is_empty());
        assert_eq!(active[0]["source"], "epic");
        assert_eq!(active[0]["name"], "Test Epic Game");
        assert_eq!(active[0]["size"], 350);

        write_item(false);
        let (active2, done2) = d.poll_dir(&manifests, now + Duration::from_secs(2));
        assert!(active2.is_empty());
        assert_eq!(done2.len(), 1);
        assert_eq!(done2[0]["launchUrl"], "com.epicgames.launcher://apps/TestGame?action=launch&silent=true");
        // Does not repeat done notification
        assert!(d.poll_dir(&manifests, now + Duration::from_secs(3)).1.is_empty());
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn epic_stalled_incomplete_install_expires_cleanly() {
        let root = fixture();
        let manifests = root.join("manifests");
        let staging = root.join("staging");
        std::fs::create_dir_all(&manifests).unwrap();
        std::fs::create_dir_all(&staging).unwrap();
        std::fs::write(
            manifests.join("Stalled.item"),
            json!({
                "AppName": "Stalled",
                "DisplayName": "Stalled Game",
                "InstallLocation": root.join("game").to_string_lossy(),
                "StagingDir": staging.to_string_lossy(),
                "InstallSize": 5000,
                "bIsIncompleteInstall": true
            })
            .to_string(),
        )
        .unwrap();

        let mut d = Downloads::default();
        let now = Instant::now();
        std::fs::write(staging.join("a.bin"), vec![0u8; 100]).unwrap();
        d.poll_dir(&manifests, now);
        std::fs::write(staging.join("b.bin"), vec![0u8; 100]).unwrap();
        assert_eq!(d.poll_dir(&manifests, now + Duration::from_secs(1)).0.len(), 1);
        assert!(d.poll_dir(&manifests, now + Duration::from_secs(25)).0.is_empty());
        let _ = std::fs::remove_dir_all(root);
    }
}
