use serde::{Deserialize, Serialize};
use std::collections::HashMap;

pub const DEFAULT_CATALOG_URL: &str =
    "https://raw.githubusercontent.com/Kileak/wowforever-addons/main/catalog.json";

pub const LEGACY_PLACEHOLDER_CATALOG_URL: &str =
    "https://raw.githubusercontent.com/wowforever/addon-catalog/main/catalog.json";

/// Supported WoW flavor keys mapped to their directory names on disk.
pub const FLAVOR_MAPPINGS: [(&str, &str); 5] = [
    ("forever", "_forever_"),
    ("retail", "_retail_"),
    ("classic_era", "_classic_era_"),
    ("classic", "_classic_"),
    ("anniversary", "_anniversary_"),
];

pub fn flavor_key_to_dir(flavor_key: &str) -> Option<&'static str> {
    FLAVOR_MAPPINGS
        .iter()
        .find(|(key, _)| *key == flavor_key)
        .map(|(_, dir)| *dir)
}

pub fn is_flavor_dir_name(name: &str) -> bool {
    let lower = name.to_ascii_lowercase();
    FLAVOR_MAPPINGS
        .iter()
        .any(|(_, dir)| dir.eq_ignore_ascii_case(&lower))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub wow_base_path: Option<String>,
    pub last_selected_flavor: Option<String>,
    pub detected_flavors: Vec<String>,
    #[serde(default)]
    pub catalog_url: Option<String>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            wow_base_path: None,
            last_selected_flavor: None,
            detected_flavors: Vec::new(),
            catalog_url: Some(DEFAULT_CATALOG_URL.to_string()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartupState {
    pub config: AppConfig,
    pub config_path: String,
    pub needs_onboarding: bool,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedInstall {
    pub base_path: String,
    pub detected_flavors: Vec<String>,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddonVersionInfo {
    pub latest_version: String,
    pub folders: Vec<String>,
    pub download_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogAddon {
    pub id: String,
    pub name: String,
    pub description: String,
    #[serde(default)]
    pub icon_url: String,
    pub versions: HashMap<String, AddonVersionInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogV2 {
    #[serde(default = "default_schema_version")]
    pub schema_version: u32,
    pub addons: Vec<CatalogAddon>,
}

fn default_schema_version() -> u32 {
    2
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogFetchResult {
    pub catalog: CatalogV2,
    pub source_url: String,
    pub is_mock_fallback: bool,
    pub warning: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalAddonInfo {
    pub id: Option<String>,
    pub title: Option<String>,
    pub version: String,
    pub folder_name: String,
    pub toc_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallAddonRequest {
    pub addon_id: String,
    pub flavor: String,
    pub download_url: String,
    pub folders: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UninstallAddonRequest {
    pub addon_id: String,
    pub flavor: String,
    pub folders: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddonActionResult {
    pub addon_id: String,
    pub flavor: String,
    pub local_addons: Vec<LocalAddonInfo>,
    pub message: String,
}
