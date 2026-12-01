//! Safe declarative local plugin system (%APPDATA%\woods-island\plugins\*\plugin.json).
//! Plugins expose custom Alt+Space commands and optional status badges without arbitrary native code injection.
use crate::storage;
use serde_json::{json, Value};
use std::{fs, io::{ErrorKind, Write}, path::{Path, PathBuf}};

pub fn plugins_dir() -> PathBuf {
    let dir = storage::get_storage_dir().join("plugins");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn list(disabled: &[String]) -> Vec<Value> {
    list_in(&plugins_dir(), disabled)
}

fn list_in(dir: &Path, disabled: &[String]) -> Vec<Value> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut result = Vec::new();
    for entry in entries.flatten().take(64) {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let manifest_path = path.join("plugin.json");
        let Ok(raw) = fs::read_to_string(&manifest_path) else {
            continue;
        };
        let Ok(manifest) = serde_json::from_str::<Value>(&raw) else {
            continue;
        };
        let id = manifest["id"]
            .as_str()
            .filter(|s| !s.trim().is_empty())
            .map(str::to_owned)
            .unwrap_or_else(|| entry.file_name().to_string_lossy().into_owned());
        let name = manifest["name"].as_str().unwrap_or(&id).trim().to_owned();
        let description = manifest["description"].as_str().unwrap_or("").trim().to_owned();
        let version = manifest["version"].as_str().unwrap_or("1.0.0").trim().to_owned();
        let author = manifest["author"].as_str().unwrap_or("").trim().to_owned();
        let enabled = !disabled.iter().any(|d| d.eq_ignore_ascii_case(&id));
        let commands: Vec<Value> = manifest["commands"]
            .as_array()
            .cloned()
            .unwrap_or_default()
            .into_iter()
            .take(32)
            .filter_map(|cmd| {
                let cmd_id = cmd["id"].as_str()?.trim().to_owned();
                let title = cmd["title"].as_str()?.trim().to_owned();
                let action = cmd["action"].as_str().unwrap_or("url").trim().to_lowercase();
                let target = cmd["target"].as_str()?.trim().to_owned();
                if cmd_id.is_empty() || title.is_empty() || target.is_empty() {
                    return None;
                }
                if !matches!(action.as_str(), "url" | "copy" | "shell") {
                    return None;
                }
                Some(json!({
                    "id": cmd_id,
                    "pluginId": id,
                    "title": title,
                    "subtitle": cmd["subtitle"].as_str().unwrap_or(""),
                    "keywords": cmd["keywords"].as_str().unwrap_or(""),
                    "action": action,
                    "target": target,
                }))
            })
            .collect();
        result.push(json!({
            "id": id,
            "name": name,
            "description": description,
            "version": version,
            "author": author,
            "enabled": enabled,
            "path": path.to_string_lossy(),
            "commands": commands,
        }));
    }
    result.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));
    result
}

pub fn run_command(plugin_id: &str, command_id: &str, disabled: &[String]) -> Result<String, String> {
    let plugins = list(disabled);
    let plugin = plugins
        .iter()
        .find(|p| p["id"].as_str() == Some(plugin_id) && p["enabled"].as_bool() == Some(true))
        .ok_or("Plugin not found or disabled")?;
    let cmd = plugin["commands"]
        .as_array()
        .and_then(|arr| arr.iter().find(|c| c["id"].as_str() == Some(command_id)))
        .ok_or("Plugin command not found")?;
    let action = cmd["action"].as_str().unwrap_or("url");
    let target = cmd["target"].as_str().unwrap_or("");
    match action {
        "url" => {
            crate::system::open_path(target, false, false)?;
            Ok("opened".into())
        }
        "copy" => {
            crate::clipboard::set_text(target)?;
            Ok("copied".into())
        }
        "shell" => {
            crate::system::open_path(target, false, false)?;
            Ok("launched".into())
        }
        _ => Err("Unsupported plugin action".into()),
    }
}

pub fn ensure_sample_readme() {
    let readme = plugins_dir().join("README.txt");
    if !readme.exists() {
        let _ = fs::write(
            readme,
            "Woods Island Plugins\r\n====================\r\nCreate a subfolder with plugin.json:\r\n{\r\n  \"id\": \"my-tools\",\r\n  \"name\": \"My Tools\",\r\n  \"version\": \"1.0.0\",\r\n  \"description\": \"Custom Alt+Space commands\",\r\n  \"commands\": [\r\n    {\r\n      \"id\": \"docs\",\r\n      \"title\": \"Open Woods Docs\",\r\n      \"subtitle\": \"Quick web link\",\r\n      \"keywords\": \"woods docs\",\r\n      \"action\": \"url\",\r\n      \"target\": \"https://island.woodslab.top\"\r\n    }\r\n  ]\r\n}\r\nSupported actions: url, copy, shell.\r\n",
        );
    }
}

pub fn create_sample() -> Result<(), String> {
    let dir = plugins_dir().join("woods-example");
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    let manifest = json!({
        "id": "woods-example", "name": "Woods Island Example", "version": "1.0.0",
        "commands": [{
            "id": "copy-example", "title": "Woods Example", "keywords": "пример woods",
            "action": "copy", "target": "Woods Island"
        }]
    });
    let bytes = serde_json::to_vec_pretty(&manifest).map_err(|error| error.to_string())?;
    match fs::OpenOptions::new().write(true).create_new(true).open(dir.join("plugin.json")) {
        Ok(mut file) => file.write_all(&bytes).map_err(|error| error.to_string()),
        Err(error) if error.kind() == ErrorKind::AlreadyExists => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lists_declarative_plugin_commands_and_respects_disabled_list() {
        let root = std::env::temp_dir().join(format!("woods-plugins-test-{}", crate::media::now_ms()));
        let dir = root.join("unit-plugin");
        fs::create_dir_all(&dir).unwrap();
        let id = format!("unit-{}", crate::media::now_ms());
        fs::write(
            dir.join("plugin.json"),
            serde_json::to_string(&json!({
                "id": id,
                "name": "Unit Plugin",
                "commands": [{"id": "ping", "title": "Ping", "action": "copy", "target": "pong"}]
            }))
            .unwrap(),
        )
        .unwrap();
        let active = list_in(&root, &[]);
        assert!(active.iter().any(|p| p["id"] == id && p["enabled"] == true));
        let disabled = list_in(&root, std::slice::from_ref(&id));
        assert!(disabled.iter().any(|p| p["id"] == id && p["enabled"] == false));
        let _ = fs::remove_dir_all(&root);
    }
}
