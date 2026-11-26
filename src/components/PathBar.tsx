import React from "react";
import { FolderOpen, Loader2, Radar } from "lucide-react";
import { FLAVOR_META, FlavorKey } from "../types";

interface PathBarProps {
  wowBasePath: string | null;
  selectedFlavor: FlavorKey | null;
  onBrowse: () => void;
  onScanDrives: () => void;
  isScanningDrives: boolean;
}

export const PathBar: React.FC<PathBarProps> = ({
  wowBasePath,
  selectedFlavor,
  onBrowse,
  onScanDrives,
  isScanningDrives,
}) => {
  const fullDisplayPath = (() => {
    if (!wowBasePath) return "Not configured";
    const trimmed = wowBasePath.replace(/[\\/]+$/, "");
    if (!selectedFlavor) return `${trimmed}\\`;
    return `${trimmed}\\${FLAVOR_META[selectedFlavor].dirName}\\`;
  })();

  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-b border-[#222c3e] bg-[#141a26]/90 px-4 py-2">
      <span className="text-xs font-medium text-slate-400">Detected Path:</span>
      <div
        title={fullDisplayPath}
        className="flex min-w-0 max-w-xl items-center rounded-md border border-[#2c374c] bg-[#0e131d] px-2.5 py-1 text-xs font-mono text-slate-300"
      >
        <span className="truncate">{fullDisplayPath}</span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onBrowse}
          title="Browse World of Warcraft Folder"
          className="flex h-7 items-center gap-1.5 rounded-md border border-[#344159] bg-[#1b2333] px-2.5 text-xs font-medium text-gold-400 transition hover:border-gold-400/60 hover:bg-[#232d42]"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Browse</span>
        </button>

        <button
          type="button"
          onClick={onScanDrives}
          disabled={isScanningDrives}
          title="Auto-Scan Drives, Registry & Battle.net Config"
          className="flex h-7 items-center gap-1.5 rounded-md border border-[#344159] bg-[#1b2333] px-2.5 text-xs font-medium text-slate-200 transition hover:border-gold-400/50 hover:bg-[#232d42] hover:text-gold-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isScanningDrives ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-400" />
          ) : (
            <Radar className="h-3.5 w-3.5 text-gold-400" />
          )}
          <span>Scan Drives</span>
        </button>
      </div>
    </div>
  );
};
