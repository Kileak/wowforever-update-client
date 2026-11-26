import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FolderOpen,
  Globe,
  HardDrive,
  Loader2,
  Radar,
  RefreshCw,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  AppConfig,
  DEFAULT_CATALOG_URL,
  DetectedInstall,
  FLAVOR_META,
  FLAVOR_ORDER,
} from "../types";
import { ClientUpdateHandle } from "../lib/clientUpdater";

interface SettingsViewProps {
  config: AppConfig;
  configPath: string;
  isMockCatalog: boolean;
  catalogWarning: string | null;
  isScanningDrives: boolean;
  scanResults: DetectedInstall[] | null;
  onBrowseFolder: () => void;
  onScanDrives: () => void;
  onSelectDetectedInstall: (basePath: string) => void;
  onSaveCatalogUrl: (url: string) => Promise<void>;
  clientVersion: string;
  availableClientUpdate: ClientUpdateHandle | null;
  isCheckingClientUpdate: boolean;
  isInstallingClientUpdate: boolean;
  clientUpdateProgress: number | null;
  clientUpdateStatusText: string | null;
  onCheckClientUpdate: () => Promise<void>;
  onInstallClientUpdate: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  configPath,
  isMockCatalog,
  catalogWarning,
  isScanningDrives,
  scanResults,
  onBrowseFolder,
  onScanDrives,
  onSelectDetectedInstall,
  onSaveCatalogUrl,
  clientVersion,
  availableClientUpdate,
  isCheckingClientUpdate,
  isInstallingClientUpdate,
  clientUpdateProgress,
  clientUpdateStatusText,
  onCheckClientUpdate,
  onInstallClientUpdate,
}) => {
  const [urlInput, setUrlInput] = useState(
    config.catalogUrl || DEFAULT_CATALOG_URL
  );
  const [savingUrl, setSavingUrl] = useState(false);

  useEffect(() => {
    setUrlInput(config.catalogUrl || DEFAULT_CATALOG_URL);
  }, [config.catalogUrl]);

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUrl(true);
    try {
      await onSaveCatalogUrl(urlInput);
    } finally {
      setSavingUrl(false);
    }
  };

  const handleResetUrl = async () => {
    setUrlInput(DEFAULT_CATALOG_URL);
    setSavingUrl(true);
    try {
      await onSaveCatalogUrl(DEFAULT_CATALOG_URL);
    } finally {
      setSavingUrl(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 p-5">
      <div>
        <h2 className="text-lg font-bold text-slate-100">Settings</h2>
        <p className="text-xs text-slate-400">
          Configure your World of Warcraft installation path, detected game
          flavors, and remote v2 addon catalog URL.
        </p>
      </div>

      {/* Section 1: WoW Installation Path */}
      <section className="addon-card rounded-xl p-5">
        <div className="flex items-center gap-2.5">
          <HardDrive className="h-4 w-4 text-gold-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            World of Warcraft Base Path
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Point to your root <code className="text-slate-300">World of Warcraft</code>{" "}
          directory. Selecting a flavor subfolder (e.g.{" "}
          <code className="text-slate-300">_forever_</code> or{" "}
          <code className="text-slate-300">_classic_era_</code>) automatically
          normalizes up one level.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <div className="min-w-[260px] flex-1 rounded-lg border border-[#2c384e] bg-[#0e1420] px-3 py-2 font-mono text-xs text-slate-200">
            {config.wowBasePath || "Not configured"}
          </div>

          <button
            type="button"
            onClick={onBrowseFolder}
            className="gold-btn flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-bold transition"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Browse Folder</span>
          </button>

          <button
            type="button"
            disabled={isScanningDrives}
            onClick={onScanDrives}
            className="flex h-9 items-center gap-2 rounded-lg border border-[#3a4863] bg-[#1a2335] px-3.5 text-xs font-semibold text-slate-100 transition hover:border-gold-400/60 hover:bg-[#222d43] disabled:opacity-60"
          >
            {isScanningDrives ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-400" />
            ) : (
              <Radar className="h-3.5 w-3.5 text-gold-400" />
            )}
            <span>{isScanningDrives ? "Scanning..." : "Scan Drives"}</span>
          </button>
        </div>

        {/* Auto-scan candidate picker if scanned */}
        {scanResults !== null && (
          <div className="mt-4 border-t border-[#263146] pt-3">
            <p className="text-xs font-medium text-slate-300">
              Detected Installations ({scanResults.length})
            </p>
            {scanResults.length === 0 ? (
              <p className="mt-1.5 text-xs text-slate-400">
                No installations found via Registry, Battle.net config, or
                common drive paths. Use Browse Folder instead.
              </p>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                {scanResults.map((inst) => (
                  <button
                    key={inst.basePath}
                    type="button"
                    onClick={() => onSelectDetectedInstall(inst.basePath)}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#2e3b52] bg-[#111826] px-3 py-2 text-left transition hover:border-gold-400/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-slate-100">
                        {inst.basePath}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        Source: {inst.source} • Flavors:{" "}
                        {inst.detectedFlavors
                          .map((f) => FLAVOR_META[f].dirName)
                          .join(", ")}
                      </span>
                    </div>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-400" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Detected Flavors Matrix */}
        <div className="mt-4 border-t border-[#263146] pt-3">
          <p className="text-xs font-medium text-slate-300">
            Detected Flavor Directories
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {FLAVOR_ORDER.map((fk) => {
              const meta = FLAVOR_META[fk];
              const detected = config.detectedFlavors.includes(fk);
              return (
                <div
                  key={fk}
                  className={`rounded-lg border px-3 py-2 ${
                    detected
                      ? "border-gold-400/40 bg-[#1a2232]"
                      : "border-[#252f42] bg-[#101622] opacity-55"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-100">
                      {meta.badgeLabel}
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        detected ? "bg-emerald-400" : "bg-slate-600"
                      }`}
                    />
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {meta.dirName}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Remote Catalog URL */}
      <section className="addon-card rounded-xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 text-gold-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Remote Catalog URL (v2 Schema)
            </h3>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              isMockCatalog
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {isMockCatalog ? "Offline Mock Fallback" : "Connected Live"}
          </span>
        </div>

        <p className="mt-1 text-xs text-slate-400">
          URL to your hosted <code className="text-slate-300">catalog.json</code>{" "}
          (v2 schema with per-flavor{" "}
          <code className="text-slate-300">latestVersion</code>,{" "}
          <code className="text-slate-300">folders</code>, and{" "}
          <code className="text-slate-300">downloadUrl</code>). Falls back to
          built-in mock data when offline.
        </p>

        <form onSubmit={handleSaveUrl} className="mt-3 flex flex-wrap gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={DEFAULT_CATALOG_URL}
            className="min-w-[260px] flex-1 rounded-lg border border-[#2c384e] bg-[#0e1420] px-3 py-2 font-mono text-xs text-slate-100 outline-none focus:border-gold-400/75"
          />
          <button
            type="submit"
            disabled={savingUrl}
            className="gold-btn flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition disabled:opacity-60"
          >
            {savingUrl ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save & Sync</span>
          </button>
          <button
            type="button"
            disabled={savingUrl}
            onClick={handleResetUrl}
            title="Reset to default placeholder catalog URL"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-[#3a4863] bg-[#1a2335] px-3 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </form>

        {catalogWarning && (
          <p className="mt-2.5 rounded-md border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-200/90">
            {catalogWarning}
          </p>
        )}
      </section>

      {/* Section 3: Client Self-Updates */}
      <section className="addon-card rounded-xl p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Download className="h-4 w-4 text-gold-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              Client Application Updates
            </h3>
          </div>
          <span className="rounded-full border border-[#36445e] bg-[#131a27] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
            v{clientVersion}
          </span>
        </div>

        <p className="mt-1 text-xs text-slate-400">
          Automatically checks signed releases from{" "}
          <code className="text-slate-300">Kileak/wowforever-update-client</code>{" "}
          on startup. Addon updates remain manual so you stay in full control.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isCheckingClientUpdate || isInstallingClientUpdate}
            onClick={() => void onCheckClientUpdate()}
            className="flex h-9 items-center gap-2 rounded-lg border border-[#3a4863] bg-[#1a2335] px-3.5 text-xs font-semibold text-slate-100 transition hover:border-gold-400/60 hover:bg-[#222d43] disabled:opacity-60"
          >
            {isCheckingClientUpdate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-400" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-gold-400" />
            )}
            <span>
              {isCheckingClientUpdate
                ? "Checking..."
                : "Check for Client Updates"}
            </span>
          </button>

          {availableClientUpdate && (
            <button
              type="button"
              disabled={isInstallingClientUpdate}
              onClick={() => void onInstallClientUpdate()}
              className="gold-btn flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-bold transition disabled:opacity-65"
            >
              {isInstallingClientUpdate ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    Installing{" "}
                    {clientUpdateProgress !== null
                      ? `(${clientUpdateProgress}%)`
                      : "..."}
                  </span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    Update to v{availableClientUpdate.version} & Restart
                  </span>
                </>
              )}
            </button>
          )}
        </div>

        {clientUpdateStatusText && (
          <p className="mt-2.5 text-xs text-slate-300">
            {clientUpdateStatusText}
          </p>
        )}
      </section>

      {/* Section 4: Persistence Info */}
      <section className="rounded-xl border border-[#232d40] bg-[#121825] px-4 py-3 text-xs text-slate-400">
        <span className="font-semibold text-slate-300">Config File:</span>{" "}
        <span className="font-mono text-slate-400">{configPath}</span>
      </section>
    </div>
  );
};
