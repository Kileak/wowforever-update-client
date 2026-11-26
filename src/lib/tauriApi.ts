import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AddonActionResult,
  AppConfig,
  CatalogFetchResult,
  CatalogV2,
  DEFAULT_CATALOG_URL,
  DetectedInstall,
  FlavorKey,
  LocalAddonInfo,
  StartupState,
} from "../types";

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

// --- Browser Preview Fallback (used ONLY when running `npm run dev` outside Tauri) ---
const BROWSER_MOCK_CATALOG: CatalogV2 = {
  schemaVersion: 2,
  addons: [
    {
      id: "my-combat-tracker",
      name: "My Combat Tracker",
      description: "Tracks custom raid cooldowns.",
      iconUrl: "builtin://swords",
      versions: {
        forever: {
          latestVersion: "1.2.0",
          folders: ["MyCombatTracker", "MyCombatTracker_Options"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/my-combat-tracker-forever-1.2.0.zip",
        },
        classic_era: {
          latestVersion: "1.2.0",
          folders: ["MyCombatTracker", "MyCombatTracker_Options"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/my-combat-tracker-era-1.2.0.zip",
        },
        anniversary: {
          latestVersion: "1.2.0",
          folders: ["MyCombatTracker", "MyCombatTracker_Options"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/my-combat-tracker-tbc-1.2.0.zip",
        },
      },
    },
    {
      id: "classic-quest-helper",
      name: "Classic Quest Helper",
      description: "Improved quest tracking and map markers.",
      iconUrl: "builtin://scroll",
      versions: {
        forever: {
          latestVersion: "2.1.0",
          folders: ["ClassicQuestHelper"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/classic-quest-helper-forever-2.1.0.zip",
        },
        classic_era: {
          latestVersion: "2.1.0",
          folders: ["ClassicQuestHelper"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/classic-quest-helper-era-2.1.0.zip",
        },
        anniversary: {
          latestVersion: "2.1.0",
          folders: ["ClassicQuestHelper"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/classic-quest-helper-tbc-2.1.0.zip",
        },
        retail: {
          latestVersion: "2.4.0",
          folders: ["ClassicQuestHelper"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/classic-quest-helper-retail-2.4.0.zip",
        },
      },
    },
    {
      id: "forever-ui",
      name: "Forever UI",
      description: "Modern dark skin for the base game interface.",
      iconUrl: "builtin://ui",
      versions: {
        forever: {
          latestVersion: "1.0.5",
          folders: ["ForeverUI", "ForeverUI_Core"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/forever-ui-forever-1.0.5.zip",
        },
        classic_era: {
          latestVersion: "1.0.5",
          folders: ["ForeverUI", "ForeverUI_Core"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/forever-ui-era-1.0.5.zip",
        },
        classic: {
          latestVersion: "1.0.5",
          folders: ["ForeverUI", "ForeverUI_Core"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/forever-ui-classic-1.0.5.zip",
        },
      },
    },
    {
      id: "inventory-ui",
      name: "Inventory UI",
      description: "Bags, bank, and search optimization.",
      iconUrl: "builtin://bag",
      versions: {
        forever: {
          latestVersion: "1.0.5",
          folders: ["InventoryUI"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-ui-forever-1.0.5.zip",
        },
        classic_era: {
          latestVersion: "1.0.5",
          folders: ["InventoryUI"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-ui-era-1.0.5.zip",
        },
        retail: {
          latestVersion: "1.3.2",
          folders: ["InventoryUI"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-ui-retail-1.3.2.zip",
        },
      },
    },
    {
      id: "inventory-manager",
      name: "Inventory Manager",
      description: "Bags, bank, and search optimization.",
      iconUrl: "builtin://chest",
      versions: {
        forever: {
          latestVersion: "3.2.1",
          folders: ["InventoryManager", "InventoryManager_Data"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-manager-forever-3.2.1.zip",
        },
        classic_era: {
          latestVersion: "3.2.1",
          folders: ["InventoryManager", "InventoryManager_Data"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-manager-era-3.2.1.zip",
        },
        anniversary: {
          latestVersion: "3.2.1",
          folders: ["InventoryManager", "InventoryManager_Data"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-manager-tbc-3.2.1.zip",
        },
        retail: {
          latestVersion: "4.0.2",
          folders: ["InventoryManager", "InventoryManager_Data"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/inventory-manager-retail-4.0.2.zip",
        },
      },
    },
    {
      id: "raid-frames-extended",
      name: "Raid Frames Extended",
      description: "Fully customizable unit frames for raiding.",
      iconUrl: "builtin://shield",
      versions: {
        forever: {
          latestVersion: "2.0.0",
          folders: ["RaidFramesExtended"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/raid-frames-extended-forever-2.0.0.zip",
        },
        classic_era: {
          latestVersion: "2.0.0",
          folders: ["RaidFramesExtended"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/raid-frames-extended-era-2.0.0.zip",
        },
        anniversary: {
          latestVersion: "2.0.0",
          folders: ["RaidFramesExtended"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/raid-frames-extended-tbc-2.0.0.zip",
        },
        retail: {
          latestVersion: "3.1.4",
          folders: ["RaidFramesExtended"],
          downloadUrl:
            "https://cdn.wowforever.example/addons/raid-frames-extended-retail-3.1.4.zip",
        },
      },
    },
  ],
};

let browserConfig: AppConfig = {
  wowBasePath: "C:\\Program Files (x86)\\World of Warcraft",
  lastSelectedFlavor: "forever",
  detectedFlavors: ["forever", "classic_era", "anniversary", "classic", "retail"],
  catalogUrl: DEFAULT_CATALOG_URL,
};

let browserLocalAddons: Record<FlavorKey, LocalAddonInfo[]> = {
  forever: [
    {
      id: "my-combat-tracker",
      version: "1.1.0",
      folderName: "MyCombatTracker",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_forever_\\Interface\\AddOns\\MyCombatTracker\\MyCombatTracker.toc",
    },
    {
      id: "classic-quest-helper",
      version: "2.0.4",
      folderName: "ClassicQuestHelper",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_forever_\\Interface\\AddOns\\ClassicQuestHelper\\ClassicQuestHelper.toc",
    },
    {
      id: "forever-ui",
      version: "1.0.2",
      folderName: "ForeverUI",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_forever_\\Interface\\AddOns\\ForeverUI\\ForeverUI.toc",
    },
    {
      id: "inventory-ui",
      version: "1.0.5",
      folderName: "InventoryUI",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_forever_\\Interface\\AddOns\\InventoryUI\\InventoryUI.toc",
    },
    {
      id: "inventory-manager",
      version: "3.2.1",
      folderName: "InventoryManager",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_forever_\\Interface\\AddOns\\InventoryManager\\InventoryManager.toc",
    },
  ],
  classic_era: [
    {
      id: "my-combat-tracker",
      version: "1.1.0",
      folderName: "MyCombatTracker",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_classic_era_\\Interface\\AddOns\\MyCombatTracker\\MyCombatTracker.toc",
    },
    {
      id: "classic-quest-helper",
      version: "2.0.4",
      folderName: "ClassicQuestHelper",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_classic_era_\\Interface\\AddOns\\ClassicQuestHelper\\ClassicQuestHelper.toc",
    },
    {
      id: "forever-ui",
      version: "1.0.2",
      folderName: "ForeverUI",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_classic_era_\\Interface\\AddOns\\ForeverUI\\ForeverUI.toc",
    },
    {
      id: "inventory-ui",
      version: "1.0.5",
      folderName: "InventoryUI",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_classic_era_\\Interface\\AddOns\\InventoryUI\\InventoryUI.toc",
    },
    {
      id: "inventory-manager",
      version: "3.2.1",
      folderName: "InventoryManager",
      tocPath:
        "C:\\Program Files (x86)\\World of Warcraft\\_classic_era_\\Interface\\AddOns\\InventoryManager\\InventoryManager.toc",
    },
  ],
  anniversary: [],
  classic: [],
  retail: [],
};

// --- Public API ---

export async function getStartupState(): Promise<StartupState> {
  if (isTauriRuntime()) {
    return invoke<StartupState>("get_startup_state");
  }
  return {
    config: { ...browserConfig },
    configPath: "%APPDATA%\\WoWForeverUpdater\\config.json",
    needsOnboarding: false,
    reason: null,
  };
}

export async function scanWowDrives(): Promise<DetectedInstall[]> {
  if (isTauriRuntime()) {
    return invoke<DetectedInstall[]>("scan_wow_drives");
  }
  await new Promise((r) => setTimeout(r, 450));
  return [
    {
      basePath: "C:\\Program Files (x86)\\World of Warcraft",
      detectedFlavors: ["forever", "classic_era", "anniversary", "classic", "retail"],
      source: "Windows Registry (Browser Preview)",
    },
  ];
}

export async function browseWowFolder(): Promise<string | null> {
  if (isTauriRuntime()) {
    const selected = await open({
      directory: true,
      multiple: false,
      title: "Select your World of Warcraft folder",
    });
    if (typeof selected === "string") {
      return selected;
    }
    return null;
  }
  const entered = window.prompt(
    "Browser Preview: Enter World of Warcraft folder path",
    browserConfig.wowBasePath ?? "C:\\Program Files (x86)\\World of Warcraft"
  );
  return entered ? entered.trim() : null;
}

export async function setWowBasePath(path: string): Promise<AppConfig> {
  if (isTauriRuntime()) {
    return invoke<AppConfig>("set_wow_base_path", { path });
  }
  const cleaned = path.replace(
    /[\\/](_forever_|_retail_|_classic_era_|_classic_|_anniversary_)[\\/]?$/i,
    ""
  );
  browserConfig = {
    ...browserConfig,
    wowBasePath: cleaned,
    detectedFlavors: ["forever", "classic_era", "anniversary", "classic", "retail"],
    lastSelectedFlavor: browserConfig.lastSelectedFlavor ?? "forever",
  };
  return { ...browserConfig };
}

export async function setSelectedFlavor(flavor: FlavorKey): Promise<AppConfig> {
  if (isTauriRuntime()) {
    return invoke<AppConfig>("set_selected_flavor", { flavor });
  }
  browserConfig = { ...browserConfig, lastSelectedFlavor: flavor };
  return { ...browserConfig };
}

export async function setCatalogUrl(url: string): Promise<AppConfig> {
  if (isTauriRuntime()) {
    return invoke<AppConfig>("set_catalog_url", { url });
  }
  browserConfig = {
    ...browserConfig,
    catalogUrl: url.trim() || DEFAULT_CATALOG_URL,
  };
  return { ...browserConfig };
}

export async function fetchCatalog(
  urlOverride?: string
): Promise<CatalogFetchResult> {
  if (isTauriRuntime()) {
    return invoke<CatalogFetchResult>("fetch_catalog", {
      urlOverride: urlOverride ?? null,
    });
  }
  return {
    catalog: BROWSER_MOCK_CATALOG,
    sourceUrl: urlOverride || browserConfig.catalogUrl || DEFAULT_CATALOG_URL,
    isMockFallback: true,
    warning: "Running in standalone browser preview with mock v2 catalog.",
  };
}

export async function scanLocalAddons(
  flavor: FlavorKey
): Promise<LocalAddonInfo[]> {
  if (isTauriRuntime()) {
    return invoke<LocalAddonInfo[]>("scan_local_addons_cmd", { flavor });
  }
  return [...(browserLocalAddons[flavor] ?? [])];
}

export async function installOrUpdateAddon(params: {
  addonId: string;
  flavor: FlavorKey;
  downloadUrl: string;
  folders: string[];
  latestVersionForPreview?: string;
}): Promise<AddonActionResult> {
  if (isTauriRuntime()) {
    return invoke<AddonActionResult>("install_or_update_addon", {
      request: {
        addonId: params.addonId,
        flavor: params.flavor,
        downloadUrl: params.downloadUrl,
        folders: params.folders,
      },
    });
  }
  await new Promise((r) => setTimeout(r, 700));
  const list = [...(browserLocalAddons[params.flavor] ?? [])].filter(
    (a) => a.id !== params.addonId
  );
  list.push({
    id: params.addonId,
    version: params.latestVersionForPreview ?? "1.0.0",
    folderName: params.folders[0] ?? params.addonId,
    tocPath: `${browserConfig.wowBasePath}\\${params.flavor}\\Interface\\AddOns\\${params.folders[0]}\\addon.toc`,
  });
  browserLocalAddons[params.flavor] = list;
  return {
    addonId: params.addonId,
    flavor: params.flavor,
    localAddons: list,
    message: `Installed ${params.folders.length} folder(s) (preview).`,
  };
}

export async function uninstallAddon(params: {
  addonId: string;
  flavor: FlavorKey;
  folders: string[];
}): Promise<AddonActionResult> {
  if (isTauriRuntime()) {
    return invoke<AddonActionResult>("uninstall_addon", {
      request: {
        addonId: params.addonId,
        flavor: params.flavor,
        folders: params.folders,
      },
    });
  }
  await new Promise((r) => setTimeout(r, 350));
  const list = [...(browserLocalAddons[params.flavor] ?? [])].filter(
    (a) => a.id !== params.addonId
  );
  browserLocalAddons[params.flavor] = list;
  return {
    addonId: params.addonId,
    flavor: params.flavor,
    localAddons: list,
    message: `Removed ${params.folders.length} folder(s) (preview).`,
  };
}

// --- Native Window Controls ---
export async function minimizeWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().minimize();
  }
}

export async function toggleMaximizeWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().toggleMaximize();
  }
}

export async function closeWindow(): Promise<void> {
  if (isTauriRuntime()) {
    await getCurrentWindow().close();
  }
}
