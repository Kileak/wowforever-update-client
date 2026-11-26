import React from "react";
import { RefreshCw } from "lucide-react";
import { FLAVOR_META, FlavorKey } from "../types";

interface StatusBarProps {
  selectedFlavor: FlavorKey | null;
  isMockCatalog: boolean;
  monitoredCount: number;
  pendingUpdatesCount: number;
  isSyncing: boolean;
  statusMessage: string | null;
  onSyncNow: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  selectedFlavor,
  isMockCatalog,
  monitoredCount,
  pendingUpdatesCount,
  isSyncing,
  statusMessage,
  onSyncNow,
}) => {
  const flavorLabel = selectedFlavor
    ? FLAVOR_META[selectedFlavor].gameVersionLabel
    : "Not Selected";

  return (
    <footer className="flex h-9 shrink-0 items-center justify-between gap-4 border-t border-[#263042] bg-[#161c27] px-4 text-xs text-slate-400">
      <div className="min-w-0 flex-1 truncate">
        {statusMessage ? (
          <span className="text-gold-300">{statusMessage}</span>
        ) : (
          <span>
            Active game version:{" "}
            <span className="text-slate-200">{flavorLabel}</span>.{" "}
            {isMockCatalog
              ? "Offline Mock Catalog active."
              : "Connected to Remote Catalog."}{" "}
            {monitoredCount} addons monitored, {pendingUpdatesCount}{" "}
            {pendingUpdatesCount === 1 ? "update" : "updates"} pending.
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          disabled={isSyncing}
          onClick={onSyncNow}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-gold-300 disabled:opacity-55"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin text-gold-400" : ""}`}
          />
          <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
        </button>

        <span
          title={
            isSyncing
              ? "Syncing catalog and local addons..."
              : isMockCatalog
                ? "Offline mock fallback catalog active"
                : "Connected to remote catalog"
          }
          className={`h-2.5 w-2.5 rounded-full transition ${
            isSyncing
              ? "animate-pulse bg-gold-400 shadow-[0_0_8px_rgba(245,200,82,0.85)]"
              : isMockCatalog
                ? "bg-gold-400 shadow-[0_0_8px_rgba(245,200,82,0.75)]"
                : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
          }`}
        />
      </div>
    </footer>
  );
};
