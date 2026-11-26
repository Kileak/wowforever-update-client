use crate::models::{flavor_key_to_dir, LocalAddonInfo};
use semver::Version;
use std::cmp::Ordering;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedToc {
    pub id: Option<String>,
    pub title: Option<String>,
    pub version: String,
}

/// Scans `<wowBasePath>/<flavorDir>/Interface/AddOns/*/*.toc` and extracts
/// `## X-MyClient-ID:`, `## Title:`, and `## Version:` headers.
///
/// Includes addons without `## X-MyClient-ID:` (with `id: None`) so the client
/// can match pre-existing local installs by folder name as a fallback.
pub fn scan_local_addons(wow_base_path: &str, flavor_key: &str) -> Result<Vec<LocalAddonInfo>, String> {
    let flavor_dir = flavor_key_to_dir(flavor_key)
        .ok_or_else(|| format!("Unsupported WoW flavor key: {}", flavor_key))?;

    let addons_dir = Path::new(wow_base_path)
        .join(flavor_dir)
        .join("Interface")
        .join("AddOns");

    if !addons_dir.is_dir() {
        return Ok(Vec::new());
    }

    let entries = fs::read_dir(&addons_dir)
        .map_err(|e| format!("Failed to read AddOns directory {}: {}", addons_dir.display(), e))?;

    let mut by_key: HashMap<String, LocalAddonInfo> = HashMap::new();

    for entry in entries.flatten() {
        let folder_path = entry.path();
        if !folder_path.is_dir() {
            continue;
        }

        let folder_name = match folder_path.file_name().and_then(|n| n.to_str()) {
            Some(name) => name.to_string(),
            None => continue,
        };

        let Ok(folder_files) = fs::read_dir(&folder_path) else {
            continue;
        };

        let mut best_for_folder: Option<(bool, LocalAddonInfo)> = None;

        for file_entry in folder_files.flatten() {
            let file_path = file_entry.path();
            if !file_path.is_file() {
                continue;
            }
            let is_toc = file_path
                .extension()
                .and_then(|e| e.to_str())
                .map(|ext| ext.eq_ignore_ascii_case("toc"))
                .unwrap_or(false);

            if !is_toc {
                continue;
            }

            if let Some(parsed) = parse_toc_file(&file_path) {
                let stem_matches = file_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .map(|stem| stem.eq_ignore_ascii_case(&folder_name))
                    .unwrap_or(false);

                let info = LocalAddonInfo {
                    id: parsed.id,
                    title: parsed.title,
                    version: parsed.version,
                    folder_name: folder_name.clone(),
                    toc_path: file_path.to_string_lossy().to_string(),
                };

                let should_replace = match &best_for_folder {
                    None => true,
                    Some((prev_match, prev_info)) => {
                        (info.id.is_some() && prev_info.id.is_none())
                            || (stem_matches && !prev_match)
                    }
                };

                if should_replace {
                    best_for_folder = Some((stem_matches, info));
                }
            }
        }

        if let Some((stem_matches, info)) = best_for_folder {
            // Deduplicate multi-folder addons sharing the same X-MyClient-ID,
            // while keeping untagged addons keyed by folder name.
            let dedupe_key = match &info.id {
                Some(client_id) => format!("id:{}", client_id.to_ascii_lowercase()),
                None => format!("folder:{}", info.folder_name.to_ascii_lowercase()),
            };

            if !by_key.contains_key(&dedupe_key) || stem_matches {
                by_key.insert(dedupe_key, info);
            }
        }
    }

    let mut result: Vec<LocalAddonInfo> = by_key.into_values().collect();
    result.sort_by(|a, b| a.folder_name.to_ascii_lowercase().cmp(&b.folder_name.to_ascii_lowercase()));
    Ok(result)
}

/// Reads a `.toc` file and extracts `## X-MyClient-ID:`, `## Title:`, and `## Version:`.
pub fn parse_toc_file(path: &Path) -> Option<ParsedToc> {
    let bytes = fs::read(path).ok()?;
    let content = String::from_utf8_lossy(&bytes);
    parse_toc_content(&content)
}

pub fn parse_toc_content(content: &str) -> Option<ParsedToc> {
    let mut client_id: Option<String> = None;
    let mut title: Option<String> = None;
    let mut version: Option<String> = None;
    let mut saw_any_header = false;

    for raw_line in content.lines() {
        // Strip UTF-8 BOM if present on the first line
        let line = raw_line.trim_start_matches('\u{feff}').trim();
        if !line.starts_with("##") {
            continue;
        }

        let header = line.trim_start_matches('#').trim();
        let Some((key, value)) = header.split_once(':') else {
            continue;
        };

        let key_trimmed = key.trim();
        let val_trimmed = value.trim();
        if val_trimmed.is_empty() {
            continue;
        }

        saw_any_header = true;

        if key_trimmed.eq_ignore_ascii_case("X-MyClient-ID") {
            client_id = Some(val_trimmed.to_string());
        } else if key_trimmed.eq_ignore_ascii_case("Version") {
            version = Some(val_trimmed.to_string());
        } else if key_trimmed.eq_ignore_ascii_case("Title") {
            title = Some(val_trimmed.to_string());
        }
    }

    if !saw_any_header {
        return None;
    }

    Some(ParsedToc {
        id: client_id,
        title,
        version: version.unwrap_or_else(|| "0.0.0".to_string()),
    })
}

/// Parses a version string leniently into a `semver::Version` (e.g., `v1.2` -> `1.2.0`).
pub fn parse_semver_lenient(raw: &str) -> Option<Version> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    if trimmed.is_empty() {
        return None;
    }

    if let Ok(v) = Version::parse(trimmed) {
        return Some(v);
    }

    // Separate optional pre-release/build suffix
    let (core, suffix) = match trimmed.find(['-', '+']) {
        Some(idx) => (&trimmed[..idx], &trimmed[idx..]),
        None => (trimmed, ""),
    };

    let parts: Vec<&str> = core.split('.').collect();
    let normalized = match parts.len() {
        1 => format!("{}.0.0{}", parts[0], suffix),
        2 => format!("{}.{}.0{}", parts[0], parts[1], suffix),
        n if n > 3 => format!("{}.{}.{}{}", parts[0], parts[1], parts[2], suffix),
        _ => format!("{}{}", core, suffix),
    };

    Version::parse(&normalized).ok()
}

/// Compares `local` vs `remote` using semver comparison.
/// Returns `"update_available"` if remote > local, `"up_to_date"` if local >= remote.
pub fn compare_addon_versions(local: Option<&str>, remote: &str) -> &'static str {
    let Some(local_str) = local else {
        return "not_installed";
    };

    match (parse_semver_lenient(local_str), parse_semver_lenient(remote)) {
        (Some(local_v), Some(remote_v)) => match remote_v.cmp(&local_v) {
            Ordering::Greater => "update_available",
            Ordering::Equal | Ordering::Less => "up_to_date",
        },
        _ => {
            if local_str.trim() == remote.trim() {
                "up_to_date"
            } else {
                "update_available"
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_toc_headers_with_client_id() {
        let sample = "\u{feff}## Interface: 16001\n## Title: BestFriends\n## X-MyClient-ID: best-friends\n## Version: 1.2.0\nCore.lua\n";
        let parsed = parse_toc_content(sample);
        assert_eq!(
            parsed,
            Some(ParsedToc {
                id: Some("best-friends".to_string()),
                title: Some("BestFriends".to_string()),
                version: "1.2.0".to_string(),
            })
        );
    }

    #[test]
    fn parses_toc_headers_without_client_id_for_fallback_matching() {
        let sample = "## Interface: 16001\n## Title: BestFriends\n## Version: 1.1.0\nCore.lua\n";
        let parsed = parse_toc_content(sample);
        assert_eq!(
            parsed,
            Some(ParsedToc {
                id: None,
                title: Some("BestFriends".to_string()),
                version: "1.1.0".to_string(),
            })
        );
    }

    #[test]
    fn compares_semver_versions_correctly() {
        assert_eq!(compare_addon_versions(None, "1.2.0"), "not_installed");
        assert_eq!(compare_addon_versions(Some("1.1.0"), "1.2.0"), "update_available");
        assert_eq!(compare_addon_versions(Some("v1.2"), "1.2.0"), "up_to_date");
        assert_eq!(compare_addon_versions(Some("2.0.0"), "1.9.9"), "up_to_date");
        assert_eq!(compare_addon_versions(Some("1.2.0-beta.1"), "1.2.0"), "update_available");
    }
}
