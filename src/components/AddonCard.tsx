import React, { useEffect, useRef, useState } from "react";
import {
  Folder,
  Loader2,
  MoreVertical,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { FLAVOR_META, FLAVOR_ORDER, FlavorKey, MergedAddonItem } from "../types";
import { AddonIcon } from "./AddonIcon";

interface AddonCardProps {
  item: MergedAddonItem;
  busyAction: "installing" | "uninstalling" | null;
  onInstallOrUpdate: (item: MergedAddonItem) => void;
  onUninstall: (item: MergedAddonItem) => void;
}

export const AddonCard: React.FC<AddonCardProps> = ({
  item,
  busyAction,
  onInstallOrUpdate,
  onUninstall,
}) => {
  const { addon, versionInfo, localInfo, status } = item;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const supportedFlavors: FlavorKey[] = FLAVOR_ORDER.filter(
    (fk) => Boolean(addon.versions[fk])
  );

  const isBusy = busyAction !== null;

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        setMenuOpen((prev) => !prev);
      }}
      className="addon-card relative flex items-center justify-between gap-4 rounded-xl px-4 py-3 transition"
    >
      {/* Left: Icon + Title + Badges + Description */}
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        <AddonIcon iconUrl={addon.iconUrl} name={addon.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[15px] font-semibold text-slate-100">
              {addon.name}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {supportedFlavors.map((fk) => {
                const meta = FLAVOR_META[fk];
                return (
                  <span
                    key={fk}
                    className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium leading-none ${meta.badgeClassName}`}
                  >
                    {meta.badgeLabel}
                  </span>
                );
              })}
            </div>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {addon.description}
          </p>
        </div>
      </div>

      {/* Right: Version Comparison + Primary Action + Context Menu */}
      <div className="flex shrink-0 items-center gap-3.5">
        {/* Version info */}
        <div className="min-w-[170px] text-right text-xs">
          {localInfo ? (
            <div className="flex items-center justify-end gap-2 font-medium">
              <span className="text-slate-400">
                Local:{" "}
                <span className="text-gold-400">{localInfo.version}</span>
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-400">
                Latest:{" "}
                <span className="text-emerald-400">
                  {versionInfo.latestVersion}
                </span>
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-end">
              <span className="text-sm font-medium text-slate-400">
                Not Installed
              </span>
              <span className="text-[11px] text-slate-500">
                Latest: {versionInfo.latestVersion}
              </span>
            </div>
          )}
        </div>

        {/* Primary Button */}
        {status === "up_to_date" ? (
          <button
            type="button"
            disabled
            className="flex h-9 w-[108px] cursor-default items-center justify-center rounded-lg border border-[#3d4658] bg-[#363e4e] text-sm font-semibold text-slate-300/80"
          >
            {isBusy ? (
              <Loader2 className="h-4 w-4 animate-spin text-gold-400" />
            ) : (
              "Up to Date"
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onInstallOrUpdate(item)}
            className="gold-btn flex h-9 w-[108px] items-center justify-center gap-1.5 rounded-lg text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="text-xs">
                  {busyAction === "uninstalling" ? "Removing" : "Working"}
                </span>
              </>
            ) : status === "update_available" ? (
              "Update"
            ) : (
              "Install"
            )}
          </button>
        )}

        {/* Secondary / Context Menu Trigger */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setMenuOpen((o) => !o)}
            title="Addon options"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition hover:border-[#344158] hover:bg-[#1e2738] hover:text-slate-100 disabled:opacity-40"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-9 z-30 w-56 overflow-hidden rounded-lg border border-[#36445d] bg-[#141b28] py-1 shadow-2xl">
              <div className="border-b border-[#253044] px-3 py-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Managed Folders
                </p>
                <p className="mt-0.5 flex items-center gap-1 truncate font-mono text-[11px] text-slate-300">
                  <Folder className="h-3 w-3 shrink-0 text-gold-400/80" />
                  <span className="truncate">
                    {versionInfo.folders.join(", ")}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onInstallOrUpdate(item);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:bg-[#222d40] hover:text-gold-300"
              >
                <RefreshCw className="h-3.5 w-3.5 text-gold-400" />
                <span>
                  {localInfo ? "Reinstall / Force Update" : "Install Addon"}
                </span>
              </button>

              {localInfo && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onUninstall(item);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-red-400 transition hover:bg-red-500/15 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Uninstall Addon</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
