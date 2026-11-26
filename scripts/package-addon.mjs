#!/usr/bin/env node
/**
 * Clean WoW Addon Release Packager for WoWForever Update Client (v2 Catalog)
 *
 * Usage:
 *   node scripts/package-addon.mjs --source "C:\Games\...\AddOns\BestFriends" --flavor forever --repo "Kileak/wowforever-addons" [--out "catalog-repo/dist-zips"]
 *
 * What it does:
 * 1. Validates the addon's .toc file (`## X-MyClient-ID:` and `## Version:`).
 * 2. Builds a clean standard DEFLATE .zip archive with `<FolderName>/...` at root,
 *    strictly excluding `.git`, `.github`, `.vscode`, `.DS_Store`, `Thumbs.db`, and `*.zip`.
 * 3. Outputs the ready-to-paste v2 catalog.json entry and GitHub Release tag/asset details.
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const EXCLUDED_DIRS = new Set([".git", ".github", ".vscode", ".idea", "node_modules", "__MACOSX"]);
const EXCLUDED_FILES = new Set([".DS_Store", "Thumbs.db", ".gitignore", ".gitattributes"]);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
      args[key] = val;
    }
  }
  return args;
}

function parseTocHeaders(tocPath) {
  const raw = fs.readFileSync(tocPath, "utf8").replace(/^\uFEFF/, "");
  const headers = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("##")) continue;
    const stripped = trimmed.replace(/^#+\s*/, "");
    const idx = stripped.indexOf(":");
    if (idx === -1) continue;
    const key = stripped.slice(0, idx).trim().toLowerCase();
    const value = stripped.slice(idx + 1).trim();
    if (key && value) headers[key] = value;
  }
  return headers;
}

function findPrimaryToc(addonDir, folderName) {
  const files = fs.readdirSync(addonDir).filter((f) => f.toLowerCase().endsWith(".toc"));
  if (files.length === 0) {
    throw new Error(`No .toc file found inside ${addonDir}`);
  }
  const exact = files.find((f) => path.basename(f, path.extname(f)).toLowerCase() === folderName.toLowerCase());
  return path.join(addonDir, exact ?? files[0]);
}

function collectFiles(rootDir, basePrefix) {
  const entries = [];
  function walk(currentDir, relPrefix) {
    const dirEntries = fs.readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of dirEntries) {
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue;
        walk(path.join(currentDir, entry.name), `${relPrefix}/${entry.name}`);
      } else if (entry.isFile()) {
        if (EXCLUDED_FILES.has(entry.name) || entry.name.toLowerCase().endsWith(".zip")) continue;
        entries.push({
          absPath: path.join(currentDir, entry.name),
          zipPath: `${relPrefix}/${entry.name}`.replace(/\\/g, "/"),
        });
      }
    }
  }
  walk(rootDir, basePrefix);
  return entries;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function toDosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime = ((date.getHours() & 0x1f) << 11) | ((date.getMinutes() & 0x3f) << 5) | ((date.getSeconds() >> 1) & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | (((date.getMonth() + 1) & 0x0f) << 5) | (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function buildZipBuffer(fileEntries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const item of fileEntries) {
    const data = fs.readFileSync(item.absPath);
    const stat = fs.statSync(item.absPath);
    const { dosTime, dosDate } = toDosDateTime(stat.mtime);
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const checksum = crc32(data);
    const nameBuf = Buffer.from(item.zipPath, "utf8");

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // DEFLATE
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // DEFLATE
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(fileEntries.length, 8);
  eocd.writeUInt16LE(fileEntries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const sourceDir = args.source ? path.resolve(args.source) : null;
  const flavor = args.flavor || "forever";
  const repo = args.repo || "Kileak/wowforever-addons";
  const outDir = path.resolve(args.out || "catalog-repo/dist-zips");

  if (!sourceDir || !fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
    console.error("Usage: node scripts/package-addon.mjs --source <AddonFolderPath> [--flavor forever] [--repo Kileak/wowforever-addons] [--out catalog-repo/dist-zips]");
    process.exit(1);
  }

  const folderName = path.basename(sourceDir);
  const tocPath = findPrimaryToc(sourceDir, folderName);
  const headers = parseTocHeaders(tocPath);

  const clientId = headers["x-myclient-id"];
  const version = headers["version"];
  const title = headers["title"] || folderName;
  const notes = headers["notes"] || "";

  if (!clientId) {
    console.error(`ERROR: Missing '## X-MyClient-ID:' header in ${tocPath}`);
    process.exit(1);
  }
  if (!version) {
    console.error(`ERROR: Missing '## Version:' header in ${tocPath}`);
    process.exit(1);
  }

  const files = collectFiles(sourceDir, folderName);
  if (files.length === 0) {
    console.error(`ERROR: No addon files found inside ${sourceDir}`);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const zipFilename = `${folderName}-${flavor}-${version}.zip`;
  const zipOutPath = path.join(outDir, zipFilename);
  const zipBuf = buildZipBuffer(files);
  fs.writeFileSync(zipOutPath, zipBuf);

  const releaseTag = `${clientId}-v${version}`;
  const downloadUrl = `https://github.com/${repo}/releases/download/${releaseTag}/${zipFilename}`;

  console.log(`Packaged ${files.length} files cleanly into: ${zipOutPath} (${zipBuf.length} bytes)`);
  console.log("Included entries:");
  for (const f of files) {
    console.log(`  - ${f.zipPath}`);
  }
  console.log("\nGitHub Release Tag:", releaseTag);
  console.log("Download URL:", downloadUrl);
  console.log("\nCatalog v2 Entry:");
  console.log(
    JSON.stringify(
      {
        id: clientId,
        name: title,
        description: notes,
        iconUrl: `https://raw.githubusercontent.com/${repo}/main/icons/${clientId}.png`,
        versions: {
          [flavor]: {
            latestVersion: version,
            folders: [folderName],
            downloadUrl,
          },
        },
      },
      null,
      2
    )
  );
}

main();
