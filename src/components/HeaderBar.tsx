import React from "react";
import { ChevronDown, Loader2, Minus, Square, X } from "lucide-react";
import { FLAVOR_META, FlavorKey } from "../types";
import {
  closeWindow,
  minimizeWindow,
  toggleMaximizeWindow,
} from "../lib/tauriApi";

interface HeaderBarProps {
  detectedFlavors: FlavorKey[];
  selectedFlavor: FlavorKey | null;
  onSelectFlavor: (flavor: FlavorKey) => void;
  onScanAndUpdateAll: () => void;
  isUpdatingAll: boolean;
  pendingUpdateCount: number;
  disabled: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  detectedFlavors,
  selectedFlavor,
  onSelectFlavor,
  onScanAndUpdateAll,
  isUpdatingAll,
  pendingUpdateCount,
  disabled,
}) => {
  const activeMeta = selectedFlavor ? FLAVOR_META[selectedFlavor] : null;

  return (
    <header className="relative flex flex-col border-b border-[#263042] bg-gradient-to-b from-[#1e2431] to-[#161c27]">
      {/* Compact native-style top drag strip with window controls */}
      <div
        data-tauri-drag-region
        className="flex h-7 items-center justify-end px-2"
      >
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => void minimizeWindow()}
            title="Minimize"
            className="flex h-6 w-8 items-center justify-center rounded text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void toggleMaximizeWindow()}
            title="Maximize"
            className="flex h-6 w-8 items-center justify-center rounded text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => void closeWindow()}
            title="Close"
            className="flex h-6 w-8 items-center justify-center rounded text-slate-400 transition hover:bg-red-500/80 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main header controls row matching mockup */}
      <div
        data-tauri-drag-region
        className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-0.5"
      >
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold-400/50 bg-gradient-to-br from-[#24324c] to-[#0f1624] shadow-[0_0_12px_rgba(245,200,82,0.18)]">
            <svg viewBox="0 0 36 36" className="h-7 w-7">
              <circle
                cx="18"
                cy="18"
                r="14"
                fill="none"
                stroke="#f5c852"
                strokeWidth="2.2"
              />
              <path
                d="M9.5 12l4 13 4.5-8.5 4.5 8.5 4-13"
                fill="none"
                stroke="#f5c852"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <div className="leading-tight">
            <h1 className="text-[17px] font-bold tracking-tight">
              <span className="bg-gradient-to-b from-[#fae08c] to-[#df9f24] bg-clip-text text-transparent">
                WoWForever
              </span>{" "}
              <span className="text-slate-100 font-semibold">
                Update Client
              </span>
            </h1>
          </div>
        </div>

        {/* Game Version & Flavor Dropdowns */}
        <div className="flex flex-1 flex-wrap items-center justify-center gap-2.5">
          {/* Primary Gold-Bordered Game Version Dropdown */}
          <div className="relative">
            <select
              aria-label="Game Version"
              disabled={disabled || detectedFlavors.length === 0}
              value={selectedFlavor ?? ""}
              onChange={(e) => onSelectFlavor(e.target.value as FlavorKey)}
              className="h-9 cursor-pointer appearance-none rounded-lg border border-gold-400/75 bg-[#121824] pl-3.5 pr-9 text-sm font-medium text-slate-100 shadow-goldGlow outline-none transition hover:border-gold-300 focus:border-gold-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {detectedFlavors.length === 0 ? (
                <option value="">Game Version: Not Configured</option>
              ) : (
                detectedFlavors.map((flavor) => (
                  <option
                    key={flavor}
                    value={flavor}
                    className="bg-[#141b28] text-slate-100"
                  >
                    Game Version: {FLAVOR_META[flavor].gameVersionLabel}
                  </option>
                ))
              )}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gold-400" />
          </div>

          {/* Synchronized Flavor Directory Selector */}
          <div className="relative">
            <select
              aria-label="Flavor Directory"
              disabled={disabled || detectedFlavors.length === 0}
              value={selectedFlavor ?? ""}
              onChange={(e) => onSelectFlavor(e.target.value as FlavorKey)}
              className="h-9 cursor-pointer appearance-none rounded-lg border border-[#354156] bg-[#141a26] pl-3 pr-8 text-sm text-slate-300 outline-none transition hover:border-[#4b5b78] hover:text-slate-100 focus:border-gold-400/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {detectedFlavors.length === 0 ? (
                <option value="">Flavor: None</option>
              ) : (
                detectedFlavors.map((flavor) => {
                  const meta = FLAVOR_META[flavor];
                  return (
                    <option
                      key={flavor}
                      value={flavor}
                      className="bg-[#141b28] text-slate-100"
                    >
                      Flavor: {meta.shortLabel} ({meta.dirName})
                    </option>
                  );
                })
              )}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        {/* Scan & Update All Gold Button */}
        <button
          type="button"
          onClick={onScanAndUpdateAll}
          disabled={disabled || isUpdatingAll || !activeMeta}
          className="gold-btn flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-bold tracking-tight transition disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isUpdatingAll && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>
            {isUpdatingAll
              ? "Updating..."
              : pendingUpdateCount > 0
                ? `Scan & Update All (${pendingUpdateCount})`
                : "Scan & Update All"}
          </span>
        </button>
      </div>
    </header>
  );
};
