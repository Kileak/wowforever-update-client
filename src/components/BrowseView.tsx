import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  CatalogAddon,
  FLAVOR_META,
  FLAVOR_ORDER,
  FlavorKey,
  LocalAddonInfo,
  MergedAddonItem,
} from "../types";
import { getAddonStatus } from "../lib/semver";
import { findLocalAddonMatch } from "../lib/addonMatching";
import { AddonCard } from "./AddonCard";

interface BrowseViewProps {
  catalogAddons: CatalogAddon[];
  selectedFlavor: FlavorKey | null;
  localAddons: LocalAddonInfo[];
  busyAddons: Record<string, "installing" | "uninstalling">;
  onInstallOrUpdate: (item: MergedAddonItem) => void;
  onUninstall: (item: MergedAddonItem) => void;
}

export const BrowseView: React.FC<BrowseViewProps> = ({
  catalogAddons,
  selectedFlavor,
  localAddons,
  busyAddons,
  onInstallOrUpdate,
  onUninstall,
}) => {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "not_installed" | "installed"
  >("all");

  const items: MergedAddonItem[] = useMemo(() => {
    if (!selectedFlavor) return [];
    const q = query.trim().toLowerCase();

    return catalogAddons
      .filter((addon) => Boolean(addon.versions[selectedFlavor]))
      .filter((addon) => {
        if (!q) return true;
        return (
          addon.name.toLowerCase().includes(q) ||
          addon.description.toLowerCase().includes(q) ||
          addon.id.toLowerCase().includes(q)
        );
      })
      .map((addon) => {
        const versionInfo = addon.versions[selectedFlavor]!;
        const localInfo = findLocalAddonMatch(addon, versionInfo, localAddons);
        const status = getAddonStatus(
          localInfo?.version ?? null,
          versionInfo.latestVersion
        );
        return { addon, versionInfo, localInfo, status };
      })
      .filter((item) => {
        if (statusFilter === "not_installed") {
          return item.status === "not_installed";
        }
        if (statusFilter === "installed") {
          return item.status !== "not_installed";
        }
        return true;
      });
  }, [catalogAddons, selectedFlavor, localAddons, query, statusFilter]);

  const incompatibleCount = useMemo(() => {
    if (!selectedFlavor) return 0;
    return catalogAddons.filter((a) => !a.versions[selectedFlavor]).length;
  }, [catalogAddons, selectedFlavor]);

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search catalog addons..."
            className="h-9 w-full rounded-lg border border-[#2c384e] bg-[#101623] pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-gold-400/75"
          />
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-[#283347] bg-[#121826] p-1 text-xs">
          {(
            [
              ["all", "All"],
              ["not_installed", "Available"],
              ["installed", "Installed"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`rounded-md px-3 py-1 font-medium transition ${
                statusFilter === key
                  ? "bg-gold-500/20 text-gold-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {selectedFlavor && (
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing{" "}
            <strong className="text-slate-200">{items.length}</strong> catalog
            addon(s) compatible with{" "}
            <span className="text-gold-400">
              {FLAVOR_META[selectedFlavor].gameVersionLabel}
            </span>
            .
          </span>
          {incompatibleCount > 0 && (
            <span className="text-slate-500">
              {incompatibleCount} addon(s) available for other flavors (
              {FLAVOR_ORDER.filter((f) => f !== selectedFlavor)
                .map((f) => FLAVOR_META[f].badgeLabel)
                .join(", ")}
              )
            </span>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-xl border border-[#263044] bg-[#131a27] p-8 text-center text-sm text-slate-400">
          No matching addons found for this flavor.
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((item) => (
            <AddonCard
              key={item.addon.id}
              item={item}
              busyAction={busyAddons[item.addon.id] ?? null}
              onInstallOrUpdate={onInstallOrUpdate}
              onUninstall={onUninstall}
            />
          ))}
        </div>
      )}
    </div>
  );
};
