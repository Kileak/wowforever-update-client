import { AddonVersionInfo, CatalogAddon, LocalAddonInfo } from "../types";

/**
 * Matches a remote catalog addon against locally scanned .toc entries:
 * 1. Primary: exact `## X-MyClient-ID:` match (case-insensitive)
 * 2. Fallback: local folder name matches any folder listed in `versionInfo.folders`
 *    (so existing installs without `## X-MyClient-ID:` are still detected).
 */
export function findLocalAddonMatch(
  addon: CatalogAddon,
  versionInfo: AddonVersionInfo,
  localAddons: LocalAddonInfo[]
): LocalAddonInfo | null {
  const targetId = addon.id.toLowerCase();

  const byId = localAddons.find(
    (loc) => loc.id !== null && loc.id.toLowerCase() === targetId
  );
  if (byId) {
    return byId;
  }

  const folderSet = new Set(versionInfo.folders.map((f) => f.toLowerCase()));
  const byFolder = localAddons.find((loc) =>
    folderSet.has(loc.folderName.toLowerCase())
  );
  return byFolder ?? null;
}
