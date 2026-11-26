use crate::models::{
    is_flavor_dir_name, AppConfig, StartupState, DEFAULT_CATALOG_URL, FLAVOR_MAPPINGS,
    LEGACY_PLACEHOLDER_CATALOG_URL,
};
use std::fs;
use std::path::{Path, PathBuf};

/// Returns `<OS AppData / Config Dir>/WoWForeverUpdater/config.json`.
pub fn get_config_file_path() -> Result<PathBuf, String> {
    let base_dir = dirs::config_dir()
        .ok_or_else(|| "Unable to resolve OS config/AppData directory.".to_string())?;
    Ok(base_dir.join("WoWForeverUpdater").join("config.json"))
}

/// Normalizes a user-selected or discovered World of Warcraft path.
/// If the path points directly inside a flavor folder (`_retail_`, `_classic_era_`, `_classic_`,
/// `_anniversary_`), or even inside `<flavor>/Interface/AddOns`, normalize up to the WoW base folder.
pub fn normalize_wow_base_path(raw: &Path) -> PathBuf {
    // Strip trailing slashes cleanly by collecting components via PathBuf
    let mut current = raw.to_path_buf();

    // If user selected Interface/AddOns or Interface inside a flavor folder, walk up
    if let Some(name) = current.file_name().and_then(|n| n.to_str()) {
        if name.eq_ignore_ascii_case("AddOns") {
            if let Some(parent) = current.parent() {
                current = parent.to_path_buf();
            }
        }
    }
    if let Some(name) = current.file_name().and_then(|n| n.to_str()) {
        if name.eq_ignore_ascii_case("Interface") {
            if let Some(parent) = current.parent() {
                current = parent.to_path_buf();
            }
        }
    }

    // If pointing directly at a flavor subfolder, normalize up one level
    if let Some(name) = current.file_name().and_then(|n| n.to_str()) {
        if is_flavor_dir_name(name) {
            if let Some(parent) = current.parent() {
                return parent.to_path_buf();
            }
        }
    }

    current
}

/// Detects existing flavor directories inside `wow_base_path` and returns their canonical keys.
pub fn detect_flavors_in_base_path(base_path: &Path) -> Vec<String> {
    if !base_path.is_dir() {
        return Vec::new();
    }

    let mut found = Vec::new();
    for (flavor_key, dir_name) in FLAVOR_MAPPINGS {
        if base_path.join(dir_name).is_dir() {
            found.push(flavor_key.to_string());
        }
    }
    found
}

/// Reads `config.json` from disk if present.
pub fn load_config_from_disk() -> Result<Option<AppConfig>, String> {
    let config_path = get_config_file_path()?;
    if !config_path.exists() {
        return Ok(None);
    }

    let raw = fs::read_to_string(&config_path)
        .map_err(|e| format!("Failed to read config.json: {}", e))?;
    let mut config: AppConfig = serde_json::from_str(&raw)
        .map_err(|e| format!("Failed to parse config.json: {}", e))?;

    let current_url = config.catalog_url.as_deref().unwrap_or("").trim();
    if current_url.is_empty() || current_url == LEGACY_PLACEHOLDER_CATALOG_URL {
        config.catalog_url = Some(DEFAULT_CATALOG_URL.to_string());
    }

    Ok(Some(config))
}

/// Persists `config.json` to `<OS AppData>/WoWForeverUpdater/config.json`.
pub fn save_config_to_disk(config: &AppConfig) -> Result<(), String> {
    let config_path = get_config_file_path()?;
    if let Some(parent) = config_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create config directory: {}", e))?;
    }

    let payload = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {}", e))?;
    fs::write(&config_path, payload)
        .map_err(|e| format!("Failed to write config.json: {}", e))?;

    Ok(())
}

/// Loads `config.json` immediately on startup WITHOUT scanning drives.
/// Validates whether `wowBasePath` exists on disk and contains at least one flavor folder.
pub fn load_startup_state() -> Result<StartupState, String> {
    let config_path = get_config_file_path()?;
    let config_path_str = config_path.to_string_lossy().to_string();

    let maybe_config = match load_config_from_disk() {
        Ok(cfg) => cfg,
        Err(err) => {
            return Ok(StartupState {
                config: AppConfig::default(),
                config_path: config_path_str,
                needs_onboarding: true,
                reason: Some(err),
            });
        }
    };

    let Some(mut config) = maybe_config else {
        return Ok(StartupState {
            config: AppConfig::default(),
            config_path: config_path_str,
            needs_onboarding: true,
            reason: Some("No saved configuration found.".to_string()),
        });
    };

    let Some(raw_base) = config.wow_base_path.clone() else {
        return Ok(StartupState {
            config,
            config_path: config_path_str,
            needs_onboarding: true,
            reason: Some("World of Warcraft base path is not configured.".to_string()),
        });
    };

    let normalized = normalize_wow_base_path(Path::new(&raw_base));
    if !normalized.is_dir() {
        return Ok(StartupState {
            config,
            config_path: config_path_str,
            needs_onboarding: true,
            reason: Some(format!(
                "Configured World of Warcraft path does not exist: {}",
                raw_base
            )),
        });
    }

    let detected = detect_flavors_in_base_path(&normalized);
    if detected.is_empty() {
        return Ok(StartupState {
            config,
            config_path: config_path_str,
            needs_onboarding: true,
            reason: Some(format!(
                "No World of Warcraft flavor directories (_forever_, _retail_, _classic_era_, _classic_, _anniversary_) found inside {}.",
                normalized.display()
            )),
        });
    }

    let normalized_str = normalized.to_string_lossy().to_string();
    let mut dirty = false;

    if config.wow_base_path.as_deref() != Some(normalized_str.as_str()) {
        config.wow_base_path = Some(normalized_str);
        dirty = true;
    }

    if config.detected_flavors != detected {
        config.detected_flavors = detected.clone();
        dirty = true;
    }

    // Ensure lastSelectedFlavor is one of the detected flavors
    let valid_last = config
        .last_selected_flavor
        .as_ref()
        .map(|f| detected.contains(f))
        .unwrap_or(false);

    if !valid_last {
        // Prefer forever if present, then classic_era, otherwise first detected flavor
        config.last_selected_flavor = if detected.iter().any(|f| f == "forever") {
            Some("forever".to_string())
        } else if detected.iter().any(|f| f == "classic_era") {
            Some("classic_era".to_string())
        } else {
            detected.first().cloned()
        };
        dirty = true;
    }

    if dirty {
        let _ = save_config_to_disk(&config);
    }

    Ok(StartupState {
        config,
        config_path: config_path_str,
        needs_onboarding: false,
        reason: None,
    })
}

/// Updates and saves `wowBasePath` (normalizing flavor subfolders up one level) and re-detects flavors.
pub fn apply_wow_base_path(raw_path: &str) -> Result<AppConfig, String> {
    let trimmed = raw_path.trim();
    if trimmed.is_empty() {
        return Err("Selected path cannot be empty.".to_string());
    }

    let normalized = normalize_wow_base_path(Path::new(trimmed));
    if !normalized.is_dir() {
        return Err(format!(
            "Directory does not exist: {}",
            normalized.display()
        ));
    }

    let detected = detect_flavors_in_base_path(&normalized);
    if detected.is_empty() {
        return Err(format!(
            "No WoW flavor folders (_forever_, _retail_, _classic_era_, _classic_, _anniversary_) were found inside {}. Please select your main World of Warcraft folder.",
            normalized.display()
        ));
    }

    let mut config = load_config_from_disk()?.unwrap_or_default();
    config.wow_base_path = Some(normalized.to_string_lossy().to_string());
    config.detected_flavors = detected.clone();

    let keep_selected = config
        .last_selected_flavor
        .as_ref()
        .map(|f| detected.contains(f))
        .unwrap_or(false);

    if !keep_selected {
        config.last_selected_flavor = if detected.iter().any(|f| f == "forever") {
            Some("forever".to_string())
        } else if detected.iter().any(|f| f == "classic_era") {
            Some("classic_era".to_string())
        } else {
            detected.first().cloned()
        };
    }

    save_config_to_disk(&config)?;
    Ok(config)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_flavor_subfolders_up_one_level() {
        let p_forever = Path::new(r"C:\Program Files (x86)\World of Warcraft\_forever_");
        assert_eq!(
            normalize_wow_base_path(p_forever),
            PathBuf::from(r"C:\Program Files (x86)\World of Warcraft")
        );

        let p = Path::new(r"C:\Program Files (x86)\World of Warcraft\_classic_era_");
        let norm = normalize_wow_base_path(p);
        assert_eq!(
            norm,
            PathBuf::from(r"C:\Program Files (x86)\World of Warcraft")
        );

        let p2 = Path::new(r"D:\Games\World of Warcraft\_retail_\Interface\AddOns");
        let norm2 = normalize_wow_base_path(p2);
        assert_eq!(norm2, PathBuf::from(r"D:\Games\World of Warcraft"));

        let p3 = Path::new(r"D:\Games\World of Warcraft");
        assert_eq!(
            normalize_wow_base_path(p3),
            PathBuf::from(r"D:\Games\World of Warcraft")
        );
    }
}
