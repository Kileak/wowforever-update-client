import { getVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { check, Update } from "@tauri-apps/plugin-updater";
import { isTauriRuntime } from "./tauriApi";

export interface ClientUpdateHandle {
  version: string;
  currentVersion: string;
  date?: string;
  body?: string;
  rawUpdate: Update;
}

export async function getClientVersion(): Promise<string> {
  if (!isTauriRuntime()) {
    return "1.0.0-preview";
  }
  try {
    return await getVersion();
  } catch {
    return "1.0.0";
  }
}

export async function checkForClientUpdate(): Promise<ClientUpdateHandle | null> {
  if (!isTauriRuntime()) {
    return null;
  }

  const update = await check();
  if (!update) {
    return null;
  }

  return {
    version: update.version,
    currentVersion: update.currentVersion,
    date: update.date,
    body: update.body,
    rawUpdate: update,
  };
}

export async function downloadAndInstallClientUpdate(
  handle: ClientUpdateHandle,
  onProgress?: (percent: number | null) => void
): Promise<void> {
  let totalBytes = 0;
  let downloadedBytes = 0;

  await handle.rawUpdate.downloadAndInstall((event) => {
    switch (event.event) {
      case "Started":
        totalBytes = event.data.contentLength ?? 0;
        downloadedBytes = 0;
        onProgress?.(totalBytes > 0 ? 0 : null);
        break;
      case "Progress":
        downloadedBytes += event.data.chunkLength;
        if (totalBytes > 0) {
          onProgress?.(
            Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
          );
        }
        break;
      case "Finished":
        onProgress?.(100);
        break;
    }
  });

  await relaunch();
}
