use crate::models::{
    flavor_key_to_dir, AddonActionResult, InstallAddonRequest, UninstallAddonRequest,
};
use crate::toc::scan_local_addons;
use std::fs::{self, File};
use std::io;
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use zip::ZipArchive;

/// RAII cleanup guard ensuring temporary downloaded `.zip` files are always deleted,
/// even if validation or extraction fails midway.
struct TempFileGuard {
    path: PathBuf,
}

impl TempFileGuard {
    fn new(path: PathBuf) -> Self {
        Self { path }
    }

    fn path(&self) -> &Path {
        &self.path
    }

    fn cleanup_now(&self) {
        if self.path.exists() {
            let _ = fs::remove_file(&self.path);
        }
    }
}

impl Drop for TempFileGuard {
    fn drop(&mut self) {
        self.cleanup_now();
    }
}

/// Validates that a folder name from `folders` is a safe single relative directory name
/// (no path traversal, no slashes, no drive prefixes).
fn validate_addon_folder_name(folder: &str) -> Result<String, String> {
    let trimmed = folder.trim();
    if trimmed.is_empty() {
        return Err("Addon folder name cannot be empty.".to_string());
    }
    if trimmed.contains('/') || trimmed.contains('\\') || trimmed.contains(':') || trimmed.contains('\0') {
        return Err(format!("Unsafe addon folder name rejected: '{}'", trimmed));
    }

    let mut components = Path::new(trimmed).components();
    match (components.next(), components.next()) {
        (Some(Component::Normal(_)), None) => Ok(trimmed.to_string()),
        _ => Err(format!("Invalid addon folder name rejected: '{}'", trimmed)),
    }
}

fn resolve_addons_dir(wow_base_path: &str, flavor_key: &str) -> Result<PathBuf, String> {
    let flavor_dir = flavor_key_to_dir(flavor_key)
        .ok_or_else(|| format!("Unsupported flavor key: {}", flavor_key))?;
    Ok(Path::new(wow_base_path)
        .join(flavor_dir)
        .join("Interface")
        .join("AddOns"))
}

fn sanitize_filename_token(raw: &str) -> String {
    raw.chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect()
}

/// Clean Download, Extraction & Cleanup Pipeline:
/// 1. Download `.zip` from `downloadUrl` to OS temp directory (`std::env::temp_dir()`).
/// 2. Validate `.zip` archive integrity & safe entry paths before mutating AddOns.
/// 3. Delete every existing directory listed in that flavor's `folders` array inside `<wowBasePath>/<flavor>/Interface/AddOns/`.
/// 4. Extract `.zip` contents into `<wowBasePath>/<flavor>/Interface/AddOns/`.
/// 5. Delete the temporary `.zip` file immediately after extraction.
/// 6. Re-scan local `.toc` files and return refreshed local addon state.
pub async fn install_or_update_addon(
    wow_base_path: &str,
    request: InstallAddonRequest,
) -> Result<AddonActionResult, String> {
    if request.folders.is_empty() {
        return Err(format!(
            "Addon '{}' has no target folders defined for flavor '{}'.",
            request.addon_id, request.flavor
        ));
    }

    let validated_folders: Vec<String> = request
        .folders
        .iter()
        .map(|f| validate_addon_folder_name(f))
        .collect::<Result<Vec<_>, _>>()?;

    let addons_dir = resolve_addons_dir(wow_base_path, &request.flavor)?;

    // Build temp .zip path inside std::env::temp_dir()
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    let safe_id = sanitize_filename_token(&request.addon_id);
    let temp_zip_path =
        std::env::temp_dir().join(format!("wowforever_{}_{}.zip", safe_id, timestamp));
    let temp_guard = TempFileGuard::new(temp_zip_path);

    // Step 1: Download .zip to OS temp directory
    download_zip_to_path(&request.download_url, temp_guard.path()).await?;

    // Steps 2-5 run on blocking thread pool (file I/O + zip decompression)
    let zip_path_owned = temp_guard.path().to_path_buf();
    let addons_dir_owned = addons_dir.clone();
    let folders_owned = validated_folders.clone();

    tokio::task::spawn_blocking(move || {
        extract_addon_archive(&zip_path_owned, &addons_dir_owned, &folders_owned)
    })
    .await
    .map_err(|e| format!("Extraction worker panicked: {}", e))??;

    // Step 5: Delete temp .zip immediately after extraction (guard also ensures cleanup on error)
    temp_guard.cleanup_now();

    // Step 6: Re-scan local .toc files
    let local_addons = scan_local_addons(wow_base_path, &request.flavor)?;

    Ok(AddonActionResult {
        addon_id: request.addon_id,
        flavor: request.flavor,
        local_addons,
        message: format!(
            "Successfully installed {} folder(s) cleanly.",
            validated_folders.len()
        ),
    })
}

async fn download_zip_to_path(download_url: &str, dest_path: &Path) -> Result<(), String> {
    let trimmed = download_url.trim();
    if trimmed.is_empty() {
        return Err("Addon downloadUrl is empty.".to_string());
    }

    // Support local file:// URLs for offline/local archive testing
    if let Some(local_raw) = trimmed.strip_prefix("file://") {
        let local_path_str = if cfg!(windows) {
            local_raw.trim_start_matches('/')
        } else {
            local_raw
        };
        tokio::fs::copy(local_path_str, dest_path)
            .await
            .map_err(|e| format!("Failed copying local zip '{}': {}", local_path_str, e))?;
        return Ok(());
    }

    let client = reqwest::Client::builder()
        .user_agent("WoWForeverUpdateClient/1.0")
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!("Failed to construct HTTP client: {}", e))?;

    let response = client
        .get(trimmed)
        .send()
        .await
        .map_err(|e| format!("Failed to download '{}': {}", trimmed, e))?;

    if !response.status().is_success() {
        return Err(format!(
            "Download failed with HTTP {} for '{}'.",
            response.status(),
            trimmed
        ));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed reading download stream: {}", e))?;

    if bytes.is_empty() {
        return Err("Downloaded archive is empty (0 bytes).".to_string());
    }

    tokio::fs::write(dest_path, &bytes)
        .await
        .map_err(|e| format!("Failed writing temp zip '{}': {}", dest_path.display(), e))?;

    Ok(())
}

fn extract_addon_archive(
    zip_path: &Path,
    addons_dir: &Path,
    folders_to_clean: &[String],
) -> Result<(), String> {
    // Open and validate the zip archive BEFORE deleting existing folders
    let zip_file = File::open(zip_path)
        .map_err(|e| format!("Failed to open downloaded zip '{}': {}", zip_path.display(), e))?;
    let mut archive = ZipArchive::new(zip_file)
        .map_err(|e| format!("Downloaded file is not a valid ZIP archive: {}", e))?;

    if archive.is_empty() {
        return Err("ZIP archive contains no files.".to_string());
    }

    // Pre-validate every entry path against Zip Slip traversal
    for i in 0..archive.len() {
        let entry = archive
            .by_index(i)
            .map_err(|e| format!("Corrupted ZIP entry at index {}: {}", i, e))?;
        if entry.enclosed_name().is_none() {
            return Err(format!(
                "Unsafe path detected inside ZIP archive: '{}'",
                entry.name()
            ));
        }
    }

    // Ensure AddOns directory exists
    fs::create_dir_all(addons_dir).map_err(|e| {
        format!(
            "Failed to create AddOns directory '{}': {}",
            addons_dir.display(),
            e
        )
    })?;

    // Delete every existing directory listed in that flavor's `folders` array (if present)
    for folder in folders_to_clean {
        let target_dir = addons_dir.join(folder);
        if target_dir.exists() {
            fs::remove_dir_all(&target_dir).map_err(|e| {
                format!(
                    "Failed to remove existing addon folder '{}': {}",
                    target_dir.display(),
                    e
                )
            })?;
        }
    }

    // Extract archive contents into <wowBasePath>/<flavor>/Interface/AddOns/
    for i in 0..archive.len() {
        let mut entry = archive
            .by_index(i)
            .map_err(|e| format!("Failed to read ZIP entry {}: {}", i, e))?;

        let Some(relative_path) = entry.enclosed_name().map(|p| p.to_path_buf()) else {
            continue;
        };

        let out_path = addons_dir.join(&relative_path);

        if entry.is_dir() || entry.name().ends_with('/') {
            fs::create_dir_all(&out_path).map_err(|e| {
                format!(
                    "Failed to create directory '{}' during extraction: {}",
                    out_path.display(),
                    e
                )
            })?;
        } else {
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent).map_err(|e| {
                    format!(
                        "Failed to create parent directory '{}': {}",
                        parent.display(),
                        e
                    )
                })?;
            }
            let mut out_file = File::create(&out_path).map_err(|e| {
                format!(
                    "Failed to create extracted file '{}': {}",
                    out_path.display(),
                    e
                )
            })?;
            io::copy(&mut entry, &mut out_file).map_err(|e| {
                format!(
                    "Failed to write extracted file '{}': {}",
                    out_path.display(),
                    e
                )
            })?;
        }
    }

    Ok(())
}

/// Uninstalls an addon by deleting all directories listed in `folders` inside
/// `<wowBasePath>/<flavor>/Interface/AddOns/` and re-scanning local `.toc` files.
pub fn uninstall_addon(
    wow_base_path: &str,
    request: UninstallAddonRequest,
) -> Result<AddonActionResult, String> {
    if request.folders.is_empty() {
        return Err(format!(
            "Addon '{}' has no folders specified for uninstall.",
            request.addon_id
        ));
    }

    let validated_folders: Vec<String> = request
        .folders
        .iter()
        .map(|f| validate_addon_folder_name(f))
        .collect::<Result<Vec<_>, _>>()?;

    let addons_dir = resolve_addons_dir(wow_base_path, &request.flavor)?;
    let mut removed_count = 0usize;

    for folder in &validated_folders {
        let target_dir = addons_dir.join(folder);
        if target_dir.exists() {
            fs::remove_dir_all(&target_dir).map_err(|e| {
                format!(
                    "Failed to remove addon directory '{}': {}",
                    target_dir.display(),
                    e
                )
            })?;
            removed_count += 1;
        }
    }

    let local_addons = scan_local_addons(wow_base_path, &request.flavor)?;

    Ok(AddonActionResult {
        addon_id: request.addon_id,
        flavor: request.flavor,
        local_addons,
        message: format!("Removed {} addon folder(s).", removed_count),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    #[test]
    fn rejects_unsafe_folder_names() {
        assert!(validate_addon_folder_name("MyCombatTracker").is_ok());
        assert!(validate_addon_folder_name("BestFriends").is_ok());
        assert!(validate_addon_folder_name("..").is_err());
        assert!(validate_addon_folder_name("../Interface").is_err());
        assert!(validate_addon_folder_name(r"Foo\Bar").is_err());
        assert!(validate_addon_folder_name("").is_err());
        assert!(validate_addon_folder_name("C:").is_err());
    }

    #[test]
    fn extracts_addon_zip_cleanly_and_replaces_existing_folders() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let test_root = std::env::temp_dir().join(format!("wowforever_test_{}", unique));
        let addons_dir = test_root
            .join("_forever_")
            .join("Interface")
            .join("AddOns");
        let existing_dir = addons_dir.join("BestFriends");
        fs::create_dir_all(&existing_dir).unwrap();
        let stale_file = existing_dir.join("OldRemovedFile.lua");
        fs::write(&stale_file, "-- stale").unwrap();

        // Build a valid test zip containing BestFriends/BestFriends.toc
        let zip_path = test_root.join("BestFriends-forever-1.2.0.zip");
        {
            let file = File::create(&zip_path).unwrap();
            let mut zip = ZipWriter::new(file);
            let options = SimpleFileOptions::default();
            zip.start_file("BestFriends/BestFriends.toc", options).unwrap();
            zip.write_all(
                b"## Interface: 16001\n## Title: BestFriends\n## Version: 1.2.0\n## X-MyClient-ID: best-friends\n",
            )
            .unwrap();
            zip.finish().unwrap();
        }

        extract_addon_archive(&zip_path, &addons_dir, &["BestFriends".to_string()]).unwrap();

        // Stale file must be gone, fresh .toc must exist and scan cleanly
        assert!(!stale_file.exists());
        assert!(addons_dir.join("BestFriends").join("BestFriends.toc").is_file());

        let scanned = scan_local_addons(test_root.to_str().unwrap(), "forever").unwrap();
        assert_eq!(scanned.len(), 1);
        assert_eq!(scanned[0].id.as_deref(), Some("best-friends"));
        assert_eq!(scanned[0].version, "1.2.0");

        let _ = fs::remove_dir_all(&test_root);
    }
}
