import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Box,
  CheckCircle2,
  Download,
  Info,
  Loader2,
  X,
} from "lucide-react";
import {
  AppConfig,
  CatalogAddon,
  DEFAULT_CATALOG_URL,
  DetectedInstall,
  FlavorKey,
  LocalAddonInfo,
  MergedAddonItem,
  NavTab,
} from "./types";
import { getAddonStatus } from "./lib/semver";
import { findLocalAddonMatch } from "./lib/addonMatching";
import {
  checkForClientUpdate,
  ClientUpdateHandle,
  downloadAndInstallClientUpdate,
  getClientVersion,
} from "./lib/clientUpdater";
import {
  browseWowFolder,
  fetchCatalog,
  getStartupState,
  installOrUpdateAddon,
  scanLocalAddons,
  scanWowDrives,
  setCatalogUrl,
  setSelectedFlavor,
  setWowBasePath,
  uninstallAddon,
} from "./lib/tauriApi";
import { HeaderBar } from "./components/HeaderBar";
import { Sidebar } from "./components/Sidebar";
import { PathBar } from "./components/PathBar";
import { AddonCard } from "./components/AddonCard";
import { OnboardingModal } from "./components/OnboardingModal";
import { SettingsView } from "./components/SettingsView";
import { BrowseView } from "./components/BrowseView";
import { StatusBar } from "./components/StatusBar";

interface ToastNotice {
  type: "success" | "error";
  text: string;
}

const EMPTY_CONFIG: AppConfig = {
  wowBasePath: null,
  lastSelectedFlavor: null,
  detectedFlavors: [],
  catalogUrl: DEFAULT_CATALOG_URL,
};

export default function App() {
  const [config, setConfig] = useState<AppConfig>(EMPTY_CONFIG);
  const [configPath, setConfigPath] = useState<string>("");
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [onboardingReason, setOnboardingReason] = useState<string | null>(null);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>("my_addons");
  const [catalogAddons, setCatalogAddons] = useState<CatalogAddon[]>([]);
  const [isMockCatalog, setIsMockCatalog] = useState<boolean>(false);
  const [catalogWarning, setCatalogWarning] = useState<string | null>(null);
  const [localAddons, setLocalAddons] = useState<LocalAddonInfo[]>([]);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isScanningDrives, setIsScanningDrives] = useState<boolean>(false);
  const [scanResults, setScanResults] = useState<DetectedInstall[] | null>(null);
  const [isUpdatingAll, setIsUpdatingAll] = useState<boolean>(false);
  const [busyAddons, setBusyAddons] = useState<
    Record<string, "installing" | "uninstalling">
  >({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  // Client self-update state (tauri-plugin-updater)
  const [clientVersion, setClientVersion] = useState<string>("1.0.0");
  const [availableClientUpdate, setAvailableClientUpdate] =
    useState<ClientUpdateHandle | null>(null);
  const [dismissedUpdateBanner, setDismissedUpdateBanner] =
    useState<boolean>(false);
  const [isCheckingClientUpdate, setIsCheckingClientUpdate] =
    useState<boolean>(false);
  const [isInstallingClientUpdate, setIsInstallingClientUpdate] =
    useState<boolean>(false);
  const [clientUpdateProgress, setClientUpdateProgress] = useState<
    number | null
  >(null);
  const [clientUpdateStatusText, setClientUpdateStatusText] = useState<
    string | null
  >(null);

  const selectedFlavor = config.lastSelectedFlavor;

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const syncCatalogAndLocal = useCallback(
    async (flavor: FlavorKey | null, urlOverride?: string) => {
      setIsSyncing(true);
      try {
        const [catalogRes, localRes] = await Promise.all([
          fetchCatalog(urlOverride),
          flavor ? scanLocalAddons(flavor) : Promise.resolve([]),
        ]);
        setCatalogAddons(catalogRes.catalog.addons);
        setIsMockCatalog(catalogRes.isMockFallback);
        setCatalogWarning(catalogRes.warning);
        setLocalAddons(localRes);
      } catch (err) {
        showToast(
          "error",
          err instanceof Error ? err.message : String(err)
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  // Startup: read config.json immediately WITHOUT scanning drives
  useEffect(() => {
    let active = true;
    (async () => {
      const ver = await getClientVersion();
      if (active) setClientVersion(ver);

      // Silent background check for client self-update
      checkForClientUpdate()
        .then((update) => {
          if (active && update) {
            setAvailableClientUpdate(update);
            setDismissedUpdateBanner(false);
          }
        })
        .catch(() => {
          // Silently ignore startup update errors (e.g. offline or no release published yet)
        });

      try {
        const startup = await getStartupState();
        if (!active) return;

        setConfig(startup.config);
        setConfigPath(startup.configPath);
        setNeedsOnboarding(startup.needsOnboarding);
        setOnboardingReason(startup.reason);

        if (!startup.needsOnboarding && startup.config.lastSelectedFlavor) {
          await syncCatalogAndLocal(
            startup.config.lastSelectedFlavor,
            startup.config.catalogUrl ?? undefined
          );
        } else {
          // Preload catalog only (no drive scan)
          const cat = await fetchCatalog(
            startup.config.catalogUrl ?? undefined
          );
          if (!active) return;
          setCatalogAddons(cat.catalog.addons);
          setIsMockCatalog(cat.isMockFallback);
          setCatalogWarning(cat.warning);
        }
      } catch (err) {
        if (!active) return;
        setNeedsOnboarding(true);
        setOnboardingReason(
          err instanceof Error ? err.message : String(err)
        );
      }
    })();

    return () => {
      active = false;
    };
  }, [syncCatalogAndLocal]);

  // Apply a chosen WoW base path (normalizing flavor subfolders in Rust)
  const applySelectedBasePath = useCallback(
    async (rawPath: string) => {
      setOnboardingError(null);
      try {
        const updated = await setWowBasePath(rawPath);
        setConfig(updated);
        setNeedsOnboarding(false);
        setOnboardingReason(null);
        setScanResults(null);
        showToast(
          "success",
          `World of Warcraft path saved (${updated.detectedFlavors.length} flavor(s) detected).`
        );
        await syncCatalogAndLocal(
          updated.lastSelectedFlavor,
          updated.catalogUrl ?? undefined
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setOnboardingError(msg);
        showToast("error", msg);
      }
    },
    [showToast, syncCatalogAndLocal]
  );

  const handleBrowseFolder = useCallback(async () => {
    setOnboardingError(null);
    try {
      const picked = await browseWowFolder();
      if (!picked) return;
      await applySelectedBasePath(picked);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setOnboardingError(msg);
      showToast("error", msg);
    }
  }, [applySelectedBasePath, showToast]);

  const handleScanDrives = useCallback(async () => {
    setIsScanningDrives(true);
    setOnboardingError(null);
    setStatusMessage("Scanning Registry, Battle.net config, and drives...");
    try {
      const found = await scanWowDrives();
      setScanResults(found);

      if (found.length === 1) {
        await applySelectedBasePath(found[0].basePath);
      } else if (found.length > 1) {
        if (!needsOnboarding) {
          setActiveTab("settings");
        }
        showToast(
          "success",
          `Found ${found.length} World of Warcraft installations. Choose one to activate.`
        );
      } else {
        const msg =
          "No World of Warcraft installation found automatically. Please browse manually.";
        setOnboardingError(msg);
        showToast("error", msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setOnboardingError(msg);
      showToast("error", msg);
    } finally {
      setIsScanningDrives(false);
      setStatusMessage(null);
    }
  }, [applySelectedBasePath, needsOnboarding, showToast]);

  const handleSelectFlavor = useCallback(
    async (flavor: FlavorKey) => {
      try {
        const updated = await setSelectedFlavor(flavor);
        setConfig(updated);
        setIsSyncing(true);
        const scanned = await scanLocalAddons(flavor);
        setLocalAddons(scanned);
      } catch (err) {
        showToast(
          "error",
          err instanceof Error ? err.message : String(err)
        );
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  const handleSaveCatalogUrl = useCallback(
    async (url: string) => {
      try {
        const updated = await setCatalogUrl(url);
        setConfig(updated);
        await syncCatalogAndLocal(
          updated.lastSelectedFlavor,
          updated.catalogUrl ?? undefined
        );
        showToast("success", "Catalog URL saved and synced.");
      } catch (err) {
        showToast(
          "error",
          err instanceof Error ? err.message : String(err)
        );
      }
    },
    [showToast, syncCatalogAndLocal]
  );

  const handleCheckClientUpdate = useCallback(async () => {
    setIsCheckingClientUpdate(true);
    setClientUpdateStatusText(null);
    try {
      const update = await checkForClientUpdate();
      if (update) {
        setAvailableClientUpdate(update);
        setDismissedUpdateBanner(false);
        setClientUpdateStatusText(
          `Update v${update.version} is ready to install.`
        );
      } else {
        setAvailableClientUpdate(null);
        setClientUpdateStatusText(
          `You are on the latest version (v${clientVersion}).`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setClientUpdateStatusText(`Unable to check for updates: ${msg}`);
    } finally {
      setIsCheckingClientUpdate(false);
    }
  }, [clientVersion]);

  const handleInstallClientUpdate = useCallback(async () => {
    if (!availableClientUpdate) return;
    setIsInstallingClientUpdate(true);
    setClientUpdateProgress(0);
    setStatusMessage(
      `Downloading client update v${availableClientUpdate.version}...`
    );
    try {
      await downloadAndInstallClientUpdate(availableClientUpdate, (pct) => {
        setClientUpdateProgress(pct);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast("error", `Client update failed: ${msg}`);
      setClientUpdateStatusText(`Update failed: ${msg}`);
      setIsInstallingClientUpdate(false);
      setClientUpdateProgress(null);
      setStatusMessage(null);
    }
  }, [availableClientUpdate, showToast]);

  // Merge remote v2 catalog with scanned local .toc metadata for active flavor
  const mergedAddons: MergedAddonItem[] = useMemo(() => {
    if (!selectedFlavor) return [];

    const items: MergedAddonItem[] = [];
    for (const addon of catalogAddons) {
      const versionInfo = addon.versions[selectedFlavor];
      if (!versionInfo) continue;

      const localInfo = findLocalAddonMatch(addon, versionInfo, localAddons);
      const status = getAddonStatus(
        localInfo?.version ?? null,
        versionInfo.latestVersion
      );
      items.push({ addon, versionInfo, localInfo, status });
    }

    const rank: Record<MergedAddonItem["status"], number> = {
      update_available: 0,
      up_to_date: 1,
      not_installed: 2,
    };
    items.sort((a, b) => rank[a.status] - rank[b.status]);
    return items;
  }, [catalogAddons, localAddons, selectedFlavor]);

  // "My Addons" displays ONLY installed addons for the active flavor
  const installedAddons = useMemo(
    () => mergedAddons.filter((m) => m.localInfo !== null),
    [mergedAddons]
  );

  const monitoredCount = installedAddons.length;

  const pendingUpdates = useMemo(
    () => installedAddons.filter((m) => m.status === "update_available"),
    [installedAddons]
  );

  const handleInstallOrUpdate = useCallback(
    async (item: MergedAddonItem) => {
      if (!selectedFlavor) return;
      const addonId = item.addon.id;

      setBusyAddons((prev) => ({ ...prev, [addonId]: "installing" }));
      setStatusMessage(
        `${item.localInfo ? "Updating" : "Installing"} ${item.addon.name}...`
      );

      try {
        const res = await installOrUpdateAddon({
          addonId,
          flavor: selectedFlavor,
          downloadUrl: item.versionInfo.downloadUrl,
          folders: item.versionInfo.folders,
          latestVersionForPreview: item.versionInfo.latestVersion,
        });
        setLocalAddons(res.localAddons);
        showToast(
          "success",
          `${item.addon.name} updated cleanly (${res.message})`
        );
      } catch (err) {
        showToast(
          "error",
          `Failed to install ${item.addon.name}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      } finally {
        setBusyAddons((prev) => {
          const next = { ...prev };
          delete next[addonId];
          return next;
        });
        setStatusMessage(null);
      }
    },
    [selectedFlavor, showToast]
  );

  const handleUninstall = useCallback(
    async (item: MergedAddonItem) => {
      if (!selectedFlavor) return;
      const addonId = item.addon.id;

      setBusyAddons((prev) => ({ ...prev, [addonId]: "uninstalling" }));
      setStatusMessage(`Uninstalling ${item.addon.name}...`);

      try {
        const res = await uninstallAddon({
          addonId,
          flavor: selectedFlavor,
          folders: item.versionInfo.folders,
        });
        setLocalAddons(res.localAddons);
        showToast(
          "success",
          `Uninstalled ${item.addon.name} (${res.message})`
        );
      } catch (err) {
        showToast(
          "error",
          `Failed to uninstall ${item.addon.name}: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      } finally {
        setBusyAddons((prev) => {
          const next = { ...prev };
          delete next[addonId];
          return next;
        });
        setStatusMessage(null);
      }
    },
    [selectedFlavor, showToast]
  );

  const handleScanAndUpdateAll = useCallback(async () => {
    if (!selectedFlavor) return;
    setIsUpdatingAll(true);
    setStatusMessage("Scanning catalog and local .toc files...");

    try {
      const [catalogRes, localRes] = await Promise.all([
        fetchCatalog(config.catalogUrl ?? undefined),
        scanLocalAddons(selectedFlavor),
      ]);
      setCatalogAddons(catalogRes.catalog.addons);
      setIsMockCatalog(catalogRes.isMockFallback);
      setCatalogWarning(catalogRes.warning);
      setLocalAddons(localRes);

      const toUpdate: MergedAddonItem[] = [];
      for (const addon of catalogRes.catalog.addons) {
        const versionInfo = addon.versions[selectedFlavor];
        if (!versionInfo) continue;
        const localInfo = findLocalAddonMatch(addon, versionInfo, localRes);
        const status = getAddonStatus(
          localInfo?.version ?? null,
          versionInfo.latestVersion
        );
        if (status === "update_available") {
          toUpdate.push({ addon, versionInfo, localInfo, status });
        }
      }

      if (toUpdate.length === 0) {
        showToast("success", "All installed addons are already up to date.");
        return;
      }

      let updatedCount = 0;
      let failedCount = 0;

      for (let i = 0; i < toUpdate.length; i++) {
        const target = toUpdate[i];
        setStatusMessage(
          `Updating ${target.addon.name} (${i + 1}/${toUpdate.length})...`
        );
        setBusyAddons((prev) => ({
          ...prev,
          [target.addon.id]: "installing",
        }));

        try {
          const res = await installOrUpdateAddon({
            addonId: target.addon.id,
            flavor: selectedFlavor,
            downloadUrl: target.versionInfo.downloadUrl,
            folders: target.versionInfo.folders,
            latestVersionForPreview: target.versionInfo.latestVersion,
          });
          setLocalAddons(res.localAddons);
          updatedCount += 1;
        } catch {
          failedCount += 1;
        } finally {
          setBusyAddons((prev) => {
            const next = { ...prev };
            delete next[target.addon.id];
            return next;
          });
        }
      }

      if (failedCount === 0) {
        showToast(
          "success",
          `Successfully updated ${updatedCount} addon(s).`
        );
      } else {
        showToast(
          "error",
          `Updated ${updatedCount} addon(s); ${failedCount} failed (check catalog downloadUrl connectivity).`
        );
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : String(err)
      );
    } finally {
      setIsUpdatingAll(false);
      setStatusMessage(null);
    }
  }, [config.catalogUrl, selectedFlavor, showToast]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden border border-[#2a3448] bg-[#0e1420] text-slate-100">
      {/* Header Bar */}
      <HeaderBar
        detectedFlavors={config.detectedFlavors}
        selectedFlavor={selectedFlavor}
        onSelectFlavor={handleSelectFlavor}
        onScanAndUpdateAll={handleScanAndUpdateAll}
        isUpdatingAll={isUpdatingAll}
        pendingUpdateCount={pendingUpdates.length}
        disabled={needsOnboarding}
      />

      {/* Body: Sidebar + Main Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          updateCount={pendingUpdates.length}
        />

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#101724] to-[#0c111b]">
          {/* Always-accessible top path bar with Browse & Scan Drives */}
          <PathBar
            wowBasePath={config.wowBasePath}
            selectedFlavor={selectedFlavor}
            onBrowse={handleBrowseFolder}
            onScanDrives={handleScanDrives}
            isScanningDrives={isScanningDrives}
          />

          {/* Scrollable Content Region */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {availableClientUpdate && !dismissedUpdateBanner && (
              <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-400/50 bg-gradient-to-r from-[#282112] to-[#1a2232] px-3.5 py-2.5 text-xs shadow-goldGlow">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Download className="h-4 w-4 shrink-0 text-gold-400" />
                  <div className="min-w-0">
                    <p className="font-semibold text-gold-300">
                      Client Update Available: v{availableClientUpdate.version}
                    </p>
                    {isInstallingClientUpdate ? (
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 w-44 overflow-hidden rounded-full bg-[#0e1420]">
                          <div
                            className="h-full bg-gold-400 transition-all"
                            style={{
                              width: `${clientUpdateProgress ?? 100}%`,
                            }}
                          />
                        </div>
                        <span className="text-[11px] text-slate-300">
                          {clientUpdateProgress !== null
                            ? `${clientUpdateProgress}%`
                            : "Downloading..."}
                        </span>
                      </div>
                    ) : (
                      <p className="truncate text-[11px] text-slate-300">
                        {availableClientUpdate.body ||
                          "A newer signed release of WoWForever Update Client is ready."}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isInstallingClientUpdate}
                    onClick={() => void handleInstallClientUpdate()}
                    className="gold-btn flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition disabled:opacity-65"
                  >
                    {isInstallingClientUpdate ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Installing...</span>
                      </>
                    ) : (
                      <span>Update & Restart</span>
                    )}
                  </button>
                  {!isInstallingClientUpdate && (
                    <button
                      type="button"
                      onClick={() => setDismissedUpdateBanner(true)}
                      title="Dismiss"
                      className="text-slate-400 hover:text-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {isMockCatalog && activeTab !== "settings" && (
              <div className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                <span className="flex items-center gap-2">
                  <Info className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    Offline Mock Catalog active — remote catalog unreachable at{" "}
                    <code className="text-amber-100">
                      {config.catalogUrl || DEFAULT_CATALOG_URL}
                    </code>
                    .
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className="shrink-0 font-semibold text-gold-300 underline-offset-2 hover:underline"
                >
                  Settings
                </button>
              </div>
            )}

            {activeTab === "my_addons" && (
              <div className="flex flex-col gap-2.5 p-4">
                {installedAddons.length === 0 ? (
                  <div className="addon-card flex flex-col items-center rounded-xl p-10 text-center">
                    <Box className="h-9 w-9 text-gold-400/80" />
                    <p className="mt-3 text-sm font-semibold text-slate-100">
                      No catalog addons installed for this flavor yet
                    </p>
                    <p className="mt-1 max-w-md text-xs text-slate-400">
                      Only installed addons appear here. Browse and install
                      available addons for your selected WoW version in{" "}
                      <span className="text-slate-200">Browse Addons</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("browse")}
                      className="gold-btn mt-4 flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-bold transition"
                    >
                      <Box className="h-3.5 w-3.5" />
                      <span>Browse Addons ({mergedAddons.length} Available)</span>
                    </button>
                  </div>
                ) : (
                  installedAddons.map((item) => (
                    <AddonCard
                      key={item.addon.id}
                      item={item}
                      busyAction={busyAddons[item.addon.id] ?? null}
                      onInstallOrUpdate={handleInstallOrUpdate}
                      onUninstall={handleUninstall}
                    />
                  ))
                )}
              </div>
            )}

            {activeTab === "browse" && (
              <BrowseView
                catalogAddons={catalogAddons}
                selectedFlavor={selectedFlavor}
                localAddons={localAddons}
                busyAddons={busyAddons}
                onInstallOrUpdate={handleInstallOrUpdate}
                onUninstall={handleUninstall}
              />
            )}

            {activeTab === "settings" && (
              <SettingsView
                config={config}
                configPath={configPath}
                isMockCatalog={isMockCatalog}
                catalogWarning={catalogWarning}
                isScanningDrives={isScanningDrives}
                scanResults={scanResults}
                onBrowseFolder={handleBrowseFolder}
                onScanDrives={handleScanDrives}
                onSelectDetectedInstall={applySelectedBasePath}
                onSaveCatalogUrl={handleSaveCatalogUrl}
                clientVersion={clientVersion}
                availableClientUpdate={availableClientUpdate}
                isCheckingClientUpdate={isCheckingClientUpdate}
                isInstallingClientUpdate={isInstallingClientUpdate}
                clientUpdateProgress={clientUpdateProgress}
                clientUpdateStatusText={clientUpdateStatusText}
                onCheckClientUpdate={handleCheckClientUpdate}
                onInstallClientUpdate={handleInstallClientUpdate}
              />
            )}
          </div>
        </main>
      </div>

      {/* Bottom Status Bar */}
      <StatusBar
        selectedFlavor={selectedFlavor}
        isMockCatalog={isMockCatalog}
        monitoredCount={monitoredCount}
        pendingUpdatesCount={pendingUpdates.length}
        isSyncing={isSyncing || isUpdatingAll}
        statusMessage={statusMessage}
        onSyncNow={() =>
          void syncCatalogAndLocal(
            selectedFlavor,
            config.catalogUrl ?? undefined
          )
        }
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-12 right-5 z-40 flex max-w-md items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-2xl ${
            toast.type === "success"
              ? "border-emerald-500/40 bg-[#12221c] text-emerald-200"
              : "border-red-500/45 bg-[#251318] text-red-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span className="flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* First-Run / Invalid-Path Onboarding Modal */}
      {needsOnboarding && (
        <OnboardingModal
          reason={onboardingReason}
          isScanning={isScanningDrives}
          scanResults={scanResults}
          errorMessage={onboardingError}
          onAutoScan={handleScanDrives}
          onBrowseFolder={handleBrowseFolder}
          onSelectDetectedInstall={applySelectedBasePath}
        />
      )}
    </div>
  );
}
