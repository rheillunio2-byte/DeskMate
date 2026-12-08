#!/usr/bin/env node
// Makes sure the Electron binary is actually installed before dev/build/package.
//
// Why: npm can block Electron's postinstall script, or leave a half-extracted `dist` folder behind.
// Electron then "looks" installed but `electron-vite` reports "Electron uninstall".
// This script repairs that from Electron's own download cache. It never downloads anything itself
// unless Electron's official installer does.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const electronDir = path.join(root, "node_modules", "electron");
const distDir = path.join(electronDir, "dist");
const pathFile = path.join(electronDir, "path.txt");

const BINARY = {
  win32: "electron.exe",
  darwin: "Electron.app/Contents/MacOS/Electron",
  linux: "electron"
}[process.platform];

function log(message) {
  console.log(`[ensure-electron] ${message}`);
}

function isInstalled() {
  if (!BINARY || !fs.existsSync(pathFile)) return false;
  return fs.existsSync(path.join(distDir, BINARY));
}

function cacheDirs() {
  const home = os.homedir();
  if (process.platform === "win32") return [path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "electron", "Cache")];
  if (process.platform === "darwin") return [path.join(home, "Library", "Caches", "electron")];
  return [path.join(process.env.XDG_CACHE_HOME || path.join(home, ".cache"), "electron")];
}

function findCachedZip(fileName) {
  const walk = (dir, depth) => {
    if (depth > 4 || !fs.existsSync(dir)) return null;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isFile() && entry.name === fileName) return full;
      if (entry.isDirectory()) {
        const found = walk(full, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };
  for (const dir of cacheDirs()) {
    const found = walk(dir, 0);
    if (found) return found;
  }
  return null;
}

function extract(zipPath) {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  let result;
  if (process.platform === "win32") {
    result = spawnSync("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-Command",
      `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${distDir.replace(/'/g, "''")}' -Force`
    ], { stdio: "inherit" });
  } else {
    result = spawnSync("unzip", ["-o", "-q", zipPath, "-d", distDir], { stdio: "inherit" });
  }
  return result.status === 0;
}

function main() {
  if (!fs.existsSync(electronDir)) {
    log("node_modules/electron is missing. Run `npm install` first.");
    process.exit(1);
  }
  if (isInstalled()) return;

  const version = JSON.parse(fs.readFileSync(path.join(electronDir, "package.json"), "utf8")).version;
  const arch = process.env.npm_config_arch || process.arch;
  const zipName = `electron-v${version}-${process.platform}-${arch}.zip`;
  log(`Electron ${version} is not fully installed. Looking for ${zipName} in the download cache...`);

  let zip = findCachedZip(zipName);
  if (!zip) {
    log("Not cached yet. Running Electron's own installer (this downloads ~100 MB)...");
    spawnSync(process.execPath, [path.join(electronDir, "install.js")], { stdio: "inherit" });
    if (isInstalled()) { log("Electron installed."); return; }
    zip = findCachedZip(zipName);
  }

  if (!zip) {
    log("Could not find or download the Electron binary.");
    log("Check your network/antivirus, then run: node node_modules/electron/install.js");
    process.exit(1);
  }

  log(`Extracting ${zip}`);
  if (!extract(zip) || !fs.existsSync(path.join(distDir, BINARY))) {
    log(`Extraction did not produce ${BINARY}. Your antivirus may be removing it: check its protection history and exclude this folder.`);
    process.exit(1);
  }
  fs.writeFileSync(pathFile, BINARY);
  log("Electron repaired.");
}

main();
