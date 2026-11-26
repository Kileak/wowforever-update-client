import { AddonStatus } from "../types";

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

export function parseSemverLenient(raw: string): ParsedSemver | null {
  const trimmed = raw.trim().replace(/^[vV]/, "");
  if (!trimmed) return null;

  const [withoutBuild] = trimmed.split("+");
  const dashIdx = withoutBuild.indexOf("-");
  const core = dashIdx >= 0 ? withoutBuild.slice(0, dashIdx) : withoutBuild;
  const preStr = dashIdx >= 0 ? withoutBuild.slice(dashIdx + 1) : "";

  const parts = core.split(".").map((p) => Number.parseInt(p, 10));
  if (parts.length === 0 || parts.some((n) => Number.isNaN(n) || n < 0)) {
    return null;
  }

  return {
    major: parts[0] ?? 0,
    minor: parts[1] ?? 0,
    patch: parts[2] ?? 0,
    prerelease: preStr ? preStr.split(".") : [],
  };
}

/**
 * Returns > 0 if `a > b`, < 0 if `a < b`, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemverLenient(a);
  const pb = parseSemverLenient(b);

  if (!pa || !pb) {
    return a.trim() === b.trim() ? 0 : a.trim().localeCompare(b.trim());
  }

  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  if (pa.patch !== pb.patch) return pa.patch - pb.patch;

  // No prerelease has higher precedence than a prerelease
  if (pa.prerelease.length === 0 && pb.prerelease.length > 0) return 1;
  if (pa.prerelease.length > 0 && pb.prerelease.length === 0) return -1;

  const maxLen = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < maxLen; i++) {
    const idA = pa.prerelease[i];
    const idB = pb.prerelease[i];
    if (idA === undefined) return -1;
    if (idB === undefined) return 1;
    if (idA === idB) continue;

    const numA = /^\d+$/.test(idA) ? Number(idA) : null;
    const numB = /^\d+$/.test(idB) ? Number(idB) : null;

    if (numA !== null && numB !== null) return numA - numB;
    if (numA !== null) return -1;
    if (numB !== null) return 1;
    return idA.localeCompare(idB);
  }

  return 0;
}

export function getAddonStatus(
  localVersion: string | null | undefined,
  latestVersion: string
): AddonStatus {
  if (!localVersion) {
    return "not_installed";
  }
  return compareSemver(latestVersion, localVersion) > 0
    ? "update_available"
    : "up_to_date";
}
