mod catalog;
mod config;
mod installer;
mod models;
mod scanner;
mod toc;

use models::{
    AddonActionResult, AppConfig, CatalogFetchResult, DetectedInstall, InstallAddonRequest,
    LocalAddonInfo, StartupState, UninstallAddonRequest, DEFAULT_CATALOG_URL,
};

#[tauri::command]
fn get_startup_state() -> Result<StartupState, String> {
    config::load_startup_state()
}

#[tauri::command]
fn scan_wow_drives() -> Vec<DetectedInstall> {
    scanner::scan_wow_installations()
}

#[tauri::command]
fn set_wow_base_path(path: String) -> Result<AppConfig, String> {
    config::apply_wow_base_path(&path)
}

#[tauri::command]
fn set_selected_flavor(flavor: String) -> Result<AppConfig, String> {
    let mut cfg = config::load_config_from_disk()?.unwrap_or_default();
    if models::flavor_key_to_dir(&flavor).is_none() {
        return Err(format!("Unknown WoW flavor key: {}", flavor));
    }
    cfg.last_selected_flavor = Some(flavor);
    config::save_config_to_disk(&cfg)?;
    Ok(cfg)
}

#[tauri::command]
fn set_catalog_url(url: String) -> Result<AppConfig, String> {
    let mut cfg = config::load_config_from_disk()?.unwrap_or_default();
    let trimmed = url.trim();
    cfg.catalog_url = if trimmed.is_empty() {
        Some(DEFAULT_CATALOG_URL.to_string())
    } else {
        Some(trimmed.to_string())
    };
    config::save_config_to_disk(&cfg)?;
    Ok(cfg)
}

#[tauri::command]
async fn fetch_catalog(url_override: Option<String>) -> CatalogFetchResult {
    let target_url = if let Some(u) = url_override {
        u
    } else {
        config::load_config_from_disk()
            .ok()
            .flatten()
            .and_then(|c| c.catalog_url)
            .unwrap_or_else(|| DEFAULT_CATALOG_URL.to_string())
    };

    catalog::fetch_remote_catalog(&target_url).await
}

#[tauri::command]
fn scan_local_addons_cmd(flavor: String) -> Result<Vec<LocalAddonInfo>, String> {
    let cfg = config::load_config_from_disk()?
        .ok_or_else(|| "World of Warcraft path is not configured yet.".to_string())?;
    let base_path = cfg
        .wow_base_path
        .ok_or_else(|| "World of Warcraft base path is missing.".to_string())?;
    toc::scan_local_addons(&base_path, &flavor)
}

#[tauri::command]
fn compare_versions_cmd(local_version: Option<String>, latest_version: String) -> String {
    toc::compare_addon_versions(local_version.as_deref(), &latest_version).to_string()
}

#[tauri::command]
async fn install_or_update_addon(
    request: InstallAddonRequest,
) -> Result<AddonActionResult, String> {
    let cfg = config::load_config_from_disk()?
        .ok_or_else(|| "World of Warcraft path is not configured yet.".to_string())?;
    let base_path = cfg
        .wow_base_path
        .ok_or_else(|| "World of Warcraft base path is missing.".to_string())?;
    installer::install_or_update_addon(&base_path, request).await
}

#[tauri::command]
fn uninstall_addon(request: UninstallAddonRequest) -> Result<AddonActionResult, String> {
    let cfg = config::load_config_from_disk()?
        .ok_or_else(|| "World of Warcraft path is not configured yet.".to_string())?;
    let base_path = cfg
        .wow_base_path
        .ok_or_else(|| "World of Warcraft base path is missing.".to_string())?;
    installer::uninstall_addon(&base_path, request)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            get_startup_state,
            scan_wow_drives,
            set_wow_base_path,
            set_selected_flavor,
            set_catalog_url,
            fetch_catalog,
            scan_local_addons_cmd,
            compare_versions_cmd,
            install_or_update_addon,
            uninstall_addon,
        ])
        .run(tauri::generate_context!())
        .expect("error while running WoWForever Update Client");
}
