use crate::config::{detect_flavors_in_base_path, normalize_wow_base_path};
use crate::models::DetectedInstall;
use serde_json::Value;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

/// Scans the machine for World of Warcraft installations using:
/// 1. Windows Registry (`HKLM\SOFTWARE\WOW6432Node\Blizzard Entertainment\World of Warcraft` -> `InstallPath`)
/// 2. `%APPDATA%\Battle.net\Battle.net.config`
/// 3. Common installation paths across all mounted drives
pub fn scan_wow_installations() -> Vec<DetectedInstall> {
    let mut results: Vec<DetectedInstall> = Vec::new();
    let mut seen_keys: HashSet<String> = HashSet::new();

    let mut try_add = |raw_path: PathBuf, source: &str| {
        let normalized = normalize_wow_base_path(&raw_path);
        if !normalized.is_dir() {
            return;
        }
        let flavors = detect_flavors_in_base_path(&normalized);
        if flavors.is_empty() {
            return;
        }

        let canonical_str = normalized.to_string_lossy().to_string();
        let dedupe_key = canonical_str
            .trim_end_matches(['\\', '/'])
            .to_ascii_lowercase();

        if seen_keys.insert(dedupe_key) {
            results.push(DetectedInstall {
                base_path: canonical_str,
                detected_flavors: flavors,
                source: source.to_string(),
            });
        }
    };

    // 1. Windows Registry lookup
    for reg_path in read_windows_registry_paths() {
        try_add(reg_path, "Windows Registry");
    }

    // 2. Battle.net.config lookup (%APPDATA%\Battle.net\Battle.net.config)
    for bnet_path in read_battlenet_config_paths() {
        try_add(bnet_path, "Battle.net Config");
    }

    // 3. Common paths across all mounted drives
    for common_path in enumerate_common_drive_paths() {
        try_add(common_path, "Drive Scan");
    }

    results
}

#[cfg(target_os = "windows")]
fn read_windows_registry_paths() -> Vec<PathBuf> {
    use winreg::enums::{HKEY_LOCAL_MACHINE, KEY_READ};
    use winreg::RegKey;

    let mut found = Vec::new();
    let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
    let subkeys = [
        r"SOFTWARE\WOW6432Node\Blizzard Entertainment\World of Warcraft",
        r"SOFTWARE\Blizzard Entertainment\World of Warcraft",
    ];

    for subkey in subkeys {
        if let Ok(key) = hklm.open_subkey_with_flags(subkey, KEY_READ) {
            if let Ok(install_path) = key.get_value::<String, _>("InstallPath") {
                let trimmed = install_path.trim().trim_matches('"');
                if !trimmed.is_empty() {
                    found.push(PathBuf::from(trimmed));
                }
            }
        }
    }

    found
}

#[cfg(not(target_os = "windows"))]
fn read_windows_registry_paths() -> Vec<PathBuf> {
    Vec::new()
}

fn read_battlenet_config_paths() -> Vec<PathBuf> {
    let mut candidates = Vec::new();

    let Some(config_dir) = dirs::config_dir() else {
        return candidates;
    };

    let bnet_config_path = config_dir.join("Battle.net").join("Battle.net.config");
    let Ok(content) = fs::read_to_string(&bnet_config_path) else {
        return candidates;
    };

    let Ok(json) = serde_json::from_str::<Value>(&content) else {
        return candidates;
    };

    // Check Client.Install.DefaultInstallPath
    if let Some(default_install) = json
        .get("Client")
        .and_then(|c| c.get("Install"))
        .and_then(|i| i.get("DefaultInstallPath"))
        .and_then(|v| v.as_str())
    {
        let base = PathBuf::from(default_install);
        candidates.push(base.clone());
        candidates.push(base.join("World of Warcraft"));
    }

    // Recursively inspect Battle.net.config string fields that look like World of Warcraft paths
    collect_wow_paths_from_json(&json, &mut candidates);

    candidates
}

fn collect_wow_paths_from_json(value: &Value, out: &mut Vec<PathBuf>) {
    match value {
        Value::String(s) => {
            let lower = s.to_ascii_lowercase();
            if lower.contains("world of warcraft") {
                out.push(PathBuf::from(s));
            }
        }
        Value::Array(items) => {
            for item in items {
                collect_wow_paths_from_json(item, out);
            }
        }
        Value::Object(map) => {
            for (k, v) in map {
                if k.eq_ignore_ascii_case("Path") || k.eq_ignore_ascii_case("InstallPath") {
                    if let Some(s) = v.as_str() {
                        let p = PathBuf::from(s);
                        out.push(p.clone());
                        out.push(p.join("World of Warcraft"));
                    }
                } else {
                    collect_wow_paths_from_json(v, out);
                }
            }
        }
        _ => {}
    }
}

#[cfg(target_os = "windows")]
fn enumerate_common_drive_paths() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    let relative_candidates = [
        r"Program Files (x86)\World of Warcraft",
        r"Program Files\World of Warcraft",
        r"Games\World of Warcraft",
        r"Games\Blizzard\World of Warcraft",
        r"Blizzard\World of Warcraft",
        r"World of Warcraft",
    ];

    for letter in b'A'..=b'Z' {
        let drive_root = format!("{}:\\", letter as char);
        let root_path = Path::new(&drive_root);
        if !root_path.exists() {
            continue;
        }

        for rel in relative_candidates {
            let candidate = root_path.join(rel);
            if candidate.is_dir() {
                paths.push(candidate);
            }
        }
    }

    paths
}

#[cfg(not(target_os = "windows"))]
fn enumerate_common_drive_paths() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    let candidates = [
        PathBuf::from("/Applications/World of Warcraft"),
        PathBuf::from("/Games/World of Warcraft"),
    ];

    for c in candidates {
        if c.is_dir() {
            paths.push(c);
        }
    }

    if let Some(home) = dirs::home_dir() {
        for rel in ["Games/World of Warcraft", "World of Warcraft"] {
            let candidate = home.join(rel);
            if candidate.is_dir() {
                paths.push(candidate);
            }
        }
    }

    paths
}
