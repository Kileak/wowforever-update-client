import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  HardDrive,
  Loader2,
  Radar,
} from "lucide-react";
import { DetectedInstall, FLAVOR_META } from "../types";

interface OnboardingModalProps {
  reason: string | null;
  isScanning: boolean;
  scanResults: DetectedInstall[] | null;
  errorMessage: string | null;
  onAutoScan: () => void;
  onBrowseFolder: () => void;
  onSelectDetectedInstall: (basePath: string) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  reason,
  isScanning,
  scanResults,
  errorMessage,
  onAutoScan,
  onBrowseFolder,
  onSelectDetectedInstall,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070b12]/85 p-6 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#34425c] bg-gradient-to-b from-[#1a2232] to-[#111724] shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        {/* Top gold accent bar */}
        <div className="h-1 w-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600" />

        <div className="p-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-gold-400/50 bg-[#141d2e] shadow-goldGlow">
              <HardDrive className="h-6 w-6 text-gold-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">
                Locate Your World of Warcraft Installation
              </h2>
              <p className="text-xs text-slate-400">
                Select your World of Warcraft base directory to detect installed
                flavors and manage addons.
              </p>
            </div>
          </div>

          {reason && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{reason}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Two primary onboarding actions */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={isScanning}
              onClick={onAutoScan}
              className="gold-btn flex flex-col items-start gap-1.5 rounded-xl p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-65"
            >
              <div className="flex items-center gap-2 text-sm font-bold">
                {isScanning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Radar className="h-4 w-4" />
                )}
                <span>{isScanning ? "Scanning Drives..." : "Auto-Scan Drives"}</span>
              </div>
              <p className="text-[11px] font-medium text-[#2c2208]/90">
                Checks Windows Registry, Battle.net config, and common folders
                across mounted drives.
              </p>
            </button>

            <button
              type="button"
              disabled={isScanning}
              onClick={onBrowseFolder}
              className="flex flex-col items-start gap-1.5 rounded-xl border border-[#3a4863] bg-[#192233] p-4 text-left transition hover:border-gold-400/60 hover:bg-[#202b40] disabled:opacity-60"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <FolderOpen className="h-4 w-4 text-gold-400" />
                <span>Browse Folder</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Pick your World of Warcraft folder manually. Flavor subfolders
                are normalized automatically.
              </p>
            </button>
          </div>

          {/* Scan results list if Auto-Scan completed */}
          {scanResults !== null && (
            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Scan Results ({scanResults.length})
              </h3>
              {scanResults.length === 0 ? (
                <p className="mt-2 rounded-lg border border-[#2a3448] bg-[#0e1420] px-3.5 py-3 text-xs text-slate-400">
                  No World of Warcraft installations were found automatically.
                  Use <strong className="text-slate-200">Browse Folder</strong>{" "}
                  above to select your folder manually.
                </p>
              ) : (
                <div className="mt-2 flex max-h-48 flex-col gap-2 overflow-y-auto">
                  {scanResults.map((inst) => (
                    <button
                      key={inst.basePath}
                      type="button"
                      onClick={() => onSelectDetectedInstall(inst.basePath)}
                      className="flex items-center justify-between gap-3 rounded-lg border border-[#2f3c55] bg-[#121927] px-3.5 py-2.5 text-left transition hover:border-gold-400/70 hover:bg-[#192336]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-semibold text-slate-100">
                          {inst.basePath}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-400">
                            via {inst.source}
                          </span>
                          {inst.detectedFlavors.map((fk) => (
                            <span
                              key={fk}
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${FLAVOR_META[fk].badgeClassName}`}
                            >
                              {FLAVOR_META[fk].dirName}
                            </span>
                          ))}
                        </div>
                      </div>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
