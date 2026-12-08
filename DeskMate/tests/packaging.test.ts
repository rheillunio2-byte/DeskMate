import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Static checks of the packaging setup. They cannot prove an installer builds, but they catch the
// mistakes that most often break one: missing icons, shipping renderer libraries twice, wrong paths.
const root = process.cwd();
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const bytes = (path: string) => readFileSync(join(root, path));

function pngSize(path: string): { w: number; h: number } {
  const b = bytes(path);
  expect(b.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

describe("package.json", () => {
  it("points at the built entry and has the packaging scripts", () => {
    expect(pkg.main).toBe("out/main/index.js");
    expect(pkg.scripts.package.includes("electron-builder")).toBe(true);
    expect(pkg.scripts.package.includes("--publish never")).toBe(true);
    expect(pkg.scripts["package:dir"].includes("--dir")).toBe(true);
    expect(typeof pkg.scripts.prepackage).toBe("string");
  });
  it("does not ship renderer-only libraries a second time as node_modules", () => {
    const shipped = Object.keys(pkg.dependencies ?? {});
    for (const bundled of ["react", "react-dom", "three", "@pixiv/three-vrm", "lucide-react", "zustand"]) {
      expect(shipped.includes(bundled)).toBe(false);
      expect(Object.keys(pkg.devDependencies).includes(bundled)).toBe(true); // still installed for the build
    }
  });
  it("keeps the build tools installed", () => {
    for (const tool of ["electron", "electron-builder", "electron-vite", "vite", "typescript", "vitest"]) {
      expect(Object.keys(pkg.devDependencies).includes(tool)).toBe(true);
    }
  });
});

describe("electron-builder config", () => {
  const build = pkg.build;
  it("has a reverse-DNS app id, a product name and an output folder", () => {
    expect(/^[a-z0-9]+(\.[a-z0-9-]+)+$/i.test(build.appId)).toBe(true);
    expect(build.productName).toBe("DeskMate");
    expect(build.directories.output).toBe("release");
  });
  it("packages the build output and assets but not source maps", () => {
    expect(build.files.includes("out/**/*")).toBe(true);
    expect(build.files.includes("assets/**/*")).toBe(true);
    expect(build.files.some((f: string) => f.startsWith("!") && f.includes(".map"))).toBe(true);
  });
  it("targets an NSIS installer for Windows with the icon and a versioned file name", () => {
    expect(JSON.stringify(build.win.target).includes("nsis")).toBe(true);
    expect(build.win.icon).toBe("build/icon.ico");
    expect(build.nsis.artifactName.includes("${version}")).toBe(true);
    expect(build.nsis.oneClick).toBe(false);
    expect(build.nsis.deleteAppDataOnUninstall).toBe(false); // uninstalling must not delete the user's characters
  });
  it("reuses the already-installed Electron binary instead of downloading a second copy", () => {
    expect(build.electronDist).toBe("node_modules/electron/dist");
  });
  it("targets AppImage and dmg for Linux and macOS", () => {
    expect(JSON.stringify(build.linux.target).includes("AppImage")).toBe(true);
    expect(JSON.stringify(build.mac.target).includes("dmg")).toBe(true);
  });
});

describe("icons and assets", () => {
  it("ships the app icon at sizes Windows, macOS and Linux need", () => {
    const big = pngSize("build/icon.png");
    expect(big.w >= 512 && big.w === big.h).toBe(true); // macOS converts a >=512px PNG to .icns
    const win = pngSize("assets/icon.png");
    expect(win.w >= 256 && win.w === win.h).toBe(true);
  });
  it("has a real multi-size .ico including 256x256", () => {
    const ico = bytes("build/icon.ico");
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1); // icon resource type
    const count = ico.readUInt16LE(4);
    expect(count >= 5).toBe(true);
    const widths: number[] = [];
    for (let i = 0; i < count; i++) widths.push(ico[6 + i * 16] === 0 ? 256 : ico[6 + i * 16]);
    expect(widths.includes(256)).toBe(true);
    expect(widths.includes(16)).toBe(true);
  });
  it("has every asset the app loads at runtime", () => {
    const source = readFileSync(join(root, "src/main/index.ts"), "utf8");
    const referenced = [...source.matchAll(/"assets",\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(referenced.length >= 2).toBe(true);
    for (const name of referenced) expect(existsSync(join(root, "assets", name))).toBe(true);
  });
  it("registers the same app id at runtime that the installer uses, and pins the data folder", () => {
    const source = readFileSync(join(root, "src/main/index.ts"), "utf8");
    expect(source.includes(`const APP_ID = "${pkg.build.appId}"`)).toBe(true);
    expect(source.includes("setAppUserModelId(APP_ID)")).toBe(true);
    expect(source.includes('app.setPath("userData"')).toBe(true);
  });
  it("includes the scripts the install flow relies on", () => {
    expect(existsSync(join(root, "scripts/ensure-electron.cjs"))).toBe(true);
    expect(existsSync(join(root, ".github/workflows/release.yml"))).toBe(true);
  });
});
