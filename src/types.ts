export type FlavorKey =
  | "forever"
  | "retail"
  | "classic_era"
  | "classic"
  | "anniversary";

export interface FlavorMeta {
  key: FlavorKey;
  dirName: string;
  gameVersionLabel: string;
  shortLabel: string;
  badgeLabel: string;
  badgeClassName: string;
}

export const FLAVOR_ORDER: FlavorKey[] = [
  "forever",
  "classic_era",
  "anniversary",
  "classic",
  "retail",
];

export const FLAVOR_META: Record<FlavorKey, FlavorMeta> = {
  forever: {
    key: "forever",
    dirName: "_forever_",
    gameVersionLabel: "WoW Forever",
    shortLabel: "Forever",
    badgeLabel: "Forever",
    badgeClassName:
      "border-[#c4922c]/85 bg-[#2d2311]/90 text-[#f5c852]",
  },
  classic_era: {
    key: "classic_era",
    dirName: "_classic_era_",
    gameVersionLabel: "WoW Classic Era",
    shortLabel: "Era",
    badgeLabel: "Classic Era",
    badgeClassName:
      "border-[#8a6d3b]/80 bg-[#2a2315]/90 text-[#ecc97c]",
  },
  anniversary: {
    key: "anniversary",
    dirName: "_anniversary_",
    gameVersionLabel: "WoW Anniversary (TBC)",
    shortLabel: "Anniversary",
    badgeLabel: "TBC",
    badgeClassName:
      "border-[#3a7053]/80 bg-[#14281e]/90 text-[#7fd4a1]",
  },
  classic: {
    key: "classic",
    dirName: "_classic_",
    gameVersionLabel: "WoW Classic",
    shortLabel: "Classic",
    badgeLabel: "Classic",
    badgeClassName:
      "border-[#456d84]/80 bg-[#15242f]/90 text-[#89c7eb]",
  },
  retail: {
    key: "retail",
    dirName: "_retail_",
    gameVersionLabel: "WoW Retail",
    shortLabel: "Retail",
    badgeLabel: "Retail",
    badgeClassName:
      "border-[#3f5b8f]/80 bg-[#162137]/90 text-[#86b6f6]",
  },
};

export interface AppConfig {
  wowBasePath: string | null;
  lastSelectedFlavor: FlavorKey | null;
  detectedFlavors: FlavorKey[];
  catalogUrl: string | null;
}

export interface StartupState {
  config: AppConfig;
  configPath: string;
  needsOnboarding: boolean;
  reason: string | null;
}

export interface DetectedInstall {
  basePath: string;
  detectedFlavors: FlavorKey[];
  source: string;
}

export interface AddonVersionInfo {
  latestVersion: string;
  folders: string[];
  downloadUrl: string;
}

export interface CatalogAddon {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
  versions: Partial<Record<FlavorKey, AddonVersionInfo>>;
}

export interface CatalogV2 {
  schemaVersion: number;
  addons: CatalogAddon[];
}

export interface CatalogFetchResult {
  catalog: CatalogV2;
  sourceUrl: string;
  isMockFallback: boolean;
  warning: string | null;
}

export interface LocalAddonInfo {
  id: string | null;
  title?: string | null;
  version: string;
  folderName: string;
  tocPath: string;
}

export type AddonStatus = "not_installed" | "update_available" | "up_to_date";

export interface MergedAddonItem {
  addon: CatalogAddon;
  versionInfo: AddonVersionInfo;
  localInfo: LocalAddonInfo | null;
  status: AddonStatus;
}

export interface AddonActionResult {
  addonId: string;
  flavor: FlavorKey;
  localAddons: LocalAddonInfo[];
  message: string;
}

export type NavTab = "my_addons" | "browse" | "settings";

export const DEFAULT_CATALOG_URL =
  "https://raw.githubusercontent.com/Kileak/wowforever-addons/main/catalog.json";
