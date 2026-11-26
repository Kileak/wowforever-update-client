use crate::models::{
    AddonVersionInfo, CatalogAddon, CatalogFetchResult, CatalogV2, DEFAULT_CATALOG_URL,
};
use std::collections::HashMap;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Fetches the v2 remote addon catalog from the configured URL.
/// Uses `Cache-Control: no-cache` and cache-busting for raw.githubusercontent.com so
/// newly pushed updates are visible immediately.
/// Falls back to built-in mock v2 catalog data if the URL is unreachable or returns invalid data.
pub async fn fetch_remote_catalog(url: &str) -> CatalogFetchResult {
    let target_url = if url.trim().is_empty() {
        DEFAULT_CATALOG_URL.to_string()
    } else {
        url.trim().to_string()
    };

    let request_url = if target_url.contains("raw.githubusercontent.com") {
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis();
        let sep = if target_url.contains('?') { '&' } else { '?' };
        format!("{}{}_ts={}", target_url, sep, ts)
    } else {
        target_url.clone()
    };

    let client = match reqwest::Client::builder()
        .user_agent("WoWForeverUpdateClient/1.0")
        .timeout(Duration::from_secs(10))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return CatalogFetchResult {
                catalog: build_mock_catalog(),
                source_url: target_url,
                is_mock_fallback: true,
                warning: Some(format!(
                    "HTTP client initialization failed ({}). Using offline mock catalog.",
                    e
                )),
            };
        }
    };

    match client
        .get(&request_url)
        .header("Cache-Control", "no-cache")
        .header("Pragma", "no-cache")
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => match resp.text().await {
            Ok(body) => match parse_catalog_v2(&body) {
                Ok(catalog) => CatalogFetchResult {
                    catalog,
                    source_url: target_url,
                    is_mock_fallback: false,
                    warning: None,
                },
                Err(parse_err) => CatalogFetchResult {
                    catalog: build_mock_catalog(),
                    source_url: target_url,
                    is_mock_fallback: true,
                    warning: Some(format!(
                        "Catalog JSON parse error ({}). Using offline mock catalog.",
                        parse_err
                    )),
                },
            },
            Err(read_err) => CatalogFetchResult {
                catalog: build_mock_catalog(),
                source_url: target_url,
                is_mock_fallback: true,
                warning: Some(format!(
                    "Failed reading catalog response ({}). Using offline mock catalog.",
                    read_err
                )),
            },
        },
        Ok(resp) => CatalogFetchResult {
            catalog: build_mock_catalog(),
            source_url: target_url,
            is_mock_fallback: true,
            warning: Some(format!(
                "Catalog endpoint returned HTTP {}. Using offline mock catalog.",
                resp.status()
            )),
        },
        Err(net_err) => CatalogFetchResult {
            catalog: build_mock_catalog(),
            source_url: target_url,
            is_mock_fallback: true,
            warning: Some(format!(
                "Unable to reach catalog URL ({}). Using offline mock catalog.",
                net_err
            )),
        },
    }
}

/// Parses v2 catalog JSON. Supports both `{ "schemaVersion": 2, "addons": [...] }`
/// and a bare top-level array `[...]` of `CatalogAddon`.
pub fn parse_catalog_v2(raw: &str) -> Result<CatalogV2, String> {
    if let Ok(catalog) = serde_json::from_str::<CatalogV2>(raw) {
        return Ok(catalog);
    }

    if let Ok(addons) = serde_json::from_str::<Vec<CatalogAddon>>(raw) {
        return Ok(CatalogV2 {
            schema_version: 2,
            addons,
        });
    }

    Err("Expected v2 catalog object with 'addons' array.".to_string())
}

/// Rich v2 mock catalog for offline development and testing.
pub fn build_mock_catalog() -> CatalogV2 {
    let addon = |id: &str,
                 name: &str,
                 description: &str,
                 icon_url: &str,
                 versions: Vec<(&str, &str, Vec<&str>, &str)>|
     -> CatalogAddon {
        let mut map = HashMap::new();
        for (flavor, ver, folders, url) in versions {
            map.insert(
                flavor.to_string(),
                AddonVersionInfo {
                    latest_version: ver.to_string(),
                    folders: folders.into_iter().map(|s| s.to_string()).collect(),
                    download_url: url.to_string(),
                },
            );
        }
        CatalogAddon {
            id: id.to_string(),
            name: name.to_string(),
            description: description.to_string(),
            icon_url: icon_url.to_string(),
            versions: map,
        }
    };

    CatalogV2 {
        schema_version: 2,
        addons: vec![
            addon(
                "best-friends",
                "BestFriends",
                "An addon-only best friends list for World of Warcraft Forever.",
                "builtin://emblem",
                vec![(
                    "forever",
                    "1.2.0",
                    vec!["BestFriends"],
                    "https://github.com/Kileak/wowforever-addons/releases/download/best-friends-v1.2.0/BestFriends-forever-1.2.0.zip",
                )],
            ),
            addon(
                "my-combat-tracker",
                "My Combat Tracker",
                "Tracks custom raid cooldowns, interrupts, and encounter timers.",
                "builtin://swords",
                vec![
                    (
                        "forever",
                        "1.2.0",
                        vec!["MyCombatTracker", "MyCombatTracker_Options"],
                        "https://cdn.wowforever.example/addons/my-combat-tracker-forever-1.2.0.zip",
                    ),
                    (
                        "classic_era",
                        "1.2.0",
                        vec!["MyCombatTracker", "MyCombatTracker_Options"],
                        "https://cdn.wowforever.example/addons/my-combat-tracker-era-1.2.0.zip",
                    ),
                    (
                        "anniversary",
                        "1.2.0",
                        vec!["MyCombatTracker", "MyCombatTracker_Options"],
                        "https://cdn.wowforever.example/addons/my-combat-tracker-tbc-1.2.0.zip",
                    ),
                    (
                        "classic",
                        "1.2.1",
                        vec!["MyCombatTracker", "MyCombatTracker_Options"],
                        "https://cdn.wowforever.example/addons/my-combat-tracker-classic-1.2.1.zip",
                    ),
                ],
            ),
            addon(
                "classic-quest-helper",
                "Classic Quest Helper",
                "Improved quest tracking, objective tooltips, and interactive map markers.",
                "builtin://scroll",
                vec![
                    (
                        "forever",
                        "2.1.0",
                        vec!["ClassicQuestHelper"],
                        "https://cdn.wowforever.example/addons/classic-quest-helper-forever-2.1.0.zip",
                    ),
                    (
                        "classic_era",
                        "2.1.0",
                        vec!["ClassicQuestHelper"],
                        "https://cdn.wowforever.example/addons/classic-quest-helper-era-2.1.0.zip",
                    ),
                    (
                        "anniversary",
                        "2.1.0",
                        vec!["ClassicQuestHelper"],
                        "https://cdn.wowforever.example/addons/classic-quest-helper-tbc-2.1.0.zip",
                    ),
                    (
                        "retail",
                        "2.4.0",
                        vec!["ClassicQuestHelper"],
                        "https://cdn.wowforever.example/addons/classic-quest-helper-retail-2.4.0.zip",
                    ),
                ],
            ),
            addon(
                "forever-ui",
                "Forever UI",
                "Modern dark navy & gold skin for the base game interface.",
                "builtin://ui",
                vec![
                    (
                        "forever",
                        "1.0.5",
                        vec!["ForeverUI", "ForeverUI_Core"],
                        "https://cdn.wowforever.example/addons/forever-ui-forever-1.0.5.zip",
                    ),
                    (
                        "classic_era",
                        "1.0.5",
                        vec!["ForeverUI", "ForeverUI_Core"],
                        "https://cdn.wowforever.example/addons/forever-ui-era-1.0.5.zip",
                    ),
                    (
                        "classic",
                        "1.0.5",
                        vec!["ForeverUI", "ForeverUI_Core"],
                        "https://cdn.wowforever.example/addons/forever-ui-classic-1.0.5.zip",
                    ),
                ],
            ),
            addon(
                "inventory-ui",
                "Inventory UI",
                "Bags, bank, reagent sorting, and instant item search optimization.",
                "builtin://bag",
                vec![
                    (
                        "forever",
                        "1.0.5",
                        vec!["InventoryUI"],
                        "https://cdn.wowforever.example/addons/inventory-ui-forever-1.0.5.zip",
                    ),
                    (
                        "classic_era",
                        "1.0.5",
                        vec!["InventoryUI"],
                        "https://cdn.wowforever.example/addons/inventory-ui-era-1.0.5.zip",
                    ),
                    (
                        "retail",
                        "1.3.2",
                        vec!["InventoryUI"],
                        "https://cdn.wowforever.example/addons/inventory-ui-retail-1.3.2.zip",
                    ),
                ],
            ),
            addon(
                "inventory-manager",
                "Inventory Manager",
                "Cross-character bag sync, bank snapshots, and auction value tooltips.",
                "builtin://chest",
                vec![
                    (
                        "forever",
                        "3.2.1",
                        vec!["InventoryManager", "InventoryManager_Data"],
                        "https://cdn.wowforever.example/addons/inventory-manager-forever-3.2.1.zip",
                    ),
                    (
                        "classic_era",
                        "3.2.1",
                        vec!["InventoryManager", "InventoryManager_Data"],
                        "https://cdn.wowforever.example/addons/inventory-manager-era-3.2.1.zip",
                    ),
                    (
                        "anniversary",
                        "3.2.1",
                        vec!["InventoryManager", "InventoryManager_Data"],
                        "https://cdn.wowforever.example/addons/inventory-manager-tbc-3.2.1.zip",
                    ),
                    (
                        "retail",
                        "4.0.2",
                        vec!["InventoryManager", "InventoryManager_Data"],
                        "https://cdn.wowforever.example/addons/inventory-manager-retail-4.0.2.zip",
                    ),
                ],
            ),
            addon(
                "raid-frames-extended",
                "Raid Frames Extended",
                "Fully customizable unit frames, debuff filters, and heal prediction for raiding.",
                "builtin://shield",
                vec![
                    (
                        "forever",
                        "2.0.0",
                        vec!["RaidFramesExtended"],
                        "https://cdn.wowforever.example/addons/raid-frames-extended-forever-2.0.0.zip",
                    ),
                    (
                        "classic_era",
                        "2.0.0",
                        vec!["RaidFramesExtended"],
                        "https://cdn.wowforever.example/addons/raid-frames-extended-era-2.0.0.zip",
                    ),
                    (
                        "anniversary",
                        "2.0.0",
                        vec!["RaidFramesExtended"],
                        "https://cdn.wowforever.example/addons/raid-frames-extended-tbc-2.0.0.zip",
                    ),
                    (
                        "classic",
                        "2.1.0",
                        vec!["RaidFramesExtended"],
                        "https://cdn.wowforever.example/addons/raid-frames-extended-classic-2.1.0.zip",
                    ),
                    (
                        "retail",
                        "3.1.4",
                        vec!["RaidFramesExtended"],
                        "https://cdn.wowforever.example/addons/raid-frames-extended-retail-3.1.4.zip",
                    ),
                ],
            ),
        ],
    }
}
