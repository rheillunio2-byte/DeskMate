import { describe, expect, it } from "vitest";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CharacterLibrary, sanitizeName } from "../src/main/characters";
import type { CharacterRecord } from "../src/main/characters";
import type { VrmMetadata } from "../src/main/vrm-metadata";

const metadata: VrmMetadata = {
  vrmVersion: "1.0", title: "T", author: "A", version: null, license: "L", contact: null, copyright: null,
  humanoidBones: ["hips"], missingRequiredBones: [], expressions: ["blink"], hasSpringBones: false, hasLookAt: true, warnings: []
};
const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";

function fresh() {
  const dir = mkdtempSync(join(tmpdir(), "deskmate-lib-"));
  const lib = new CharacterLibrary(dir);
  lib.load();
  return { dir, lib };
}
function record(lib: CharacterLibrary, id: string, name = "Test"): CharacterRecord {
  const now = new Date().toISOString();
  writeFileSync(lib.modelPathFor(id), "model-bytes");
  return {
    id, name, filePath: lib.modelPathFor(id), thumbnailPath: null, creator: "A", license: "L", vrmVersion: "1.0",
    originalName: "x.vrm", fileSize: 11, createdAt: now, updatedAt: now, metadata
  };
}

describe("sanitizeName", () => {
  it("trims, collapses whitespace and strips control characters", () => {
    expect(sanitizeName("  Hello \n  World\u0007 ")).toBe("Hello World");
  });
  it("rejects empty and non-string values", () => {
    expect(sanitizeName("   ")).toBeNull();
    expect(sanitizeName(42)).toBeNull();
  });
  it("limits length to 60", () => {
    expect(sanitizeName("x".repeat(200))?.length).toBe(60);
  });
});

describe("CharacterLibrary", () => {
  it("starts empty", () => {
    const { lib } = fresh();
    expect(lib.list().length).toBe(0);
    expect(lib.getActiveId()).toBeNull();
  });
  it("persists records and the active selection across reloads", () => {
    const { dir, lib } = fresh();
    lib.add(record(lib, ID_A, "First"));
    lib.add(record(lib, ID_B, "Second"));
    lib.setActive(ID_B);
    const reloaded = new CharacterLibrary(dir);
    reloaded.load();
    expect(reloaded.list().length).toBe(2);
    expect(reloaded.getActiveId()).toBe(ID_B);
    expect(reloaded.get(ID_A)?.name).toBe("First");
  });
  it("renames with validation", () => {
    const { lib } = fresh();
    lib.add(record(lib, ID_A));
    expect(lib.rename(ID_A, "  New name ")?.name).toBe("New name");
    expect(lib.rename(ID_A, "   ")).toBeNull();
    expect(lib.rename("33333333-3333-4333-8333-333333333333", "x")).toBeNull();
    expect(lib.get(ID_A)?.name).toBe("New name");
  });
  it("rejects activating an unknown character", () => {
    const { lib } = fresh();
    let threw = false;
    try { lib.setActive(ID_A); } catch { threw = true; }
    expect(threw).toBe(true);
  });
  it("removes a character, clears active, and deletes its copied file", () => {
    const { lib } = fresh();
    lib.add(record(lib, ID_A));
    lib.setActive(ID_A);
    expect(existsSync(lib.modelPathFor(ID_A))).toBe(true);
    expect(lib.remove(ID_A)).toBe(true);
    expect(lib.getActiveId()).toBeNull();
    expect(existsSync(lib.modelPathFor(ID_A))).toBe(false);
    expect(lib.remove(ID_A)).toBe(false);
  });
  it("saves thumbnails", () => {
    const { lib } = fresh();
    lib.add(record(lib, ID_A));
    expect(lib.setThumbnail(ID_A, new Uint8Array([1, 2, 3]))).toBe(true);
    expect(lib.get(ID_A)?.thumbnailPath).toBe(lib.thumbnailPathFor(ID_A));
    expect(existsSync(lib.thumbnailPathFor(ID_A))).toBe(true);
  });
  it("recovers from a corrupted index file", () => {
    const { dir, lib } = fresh();
    lib.add(record(lib, ID_A));
    writeFileSync(join(dir, "characters.json"), "{ this is not json");
    const reloaded = new CharacterLibrary(dir);
    reloaded.load();
    expect(reloaded.list().length).toBe(0);
    expect(existsSync(join(dir, "characters.json.corrupt"))).toBe(true);
  });
  it("drops invalid entries and recomputes paths so a tampered index cannot point elsewhere", () => {
    const { dir, lib } = fresh();
    const good = record(lib, ID_A);
    const tampered = { ...good, filePath: "C:/Windows/system32/cmd.exe" };
    const badId = { ...good, id: "../../etc/passwd" };
    const noMeta = { ...good, id: ID_B, metadata: null };
    writeFileSync(join(dir, "characters.json"), JSON.stringify({ activeId: "nope", characters: [tampered, badId, noMeta, 7, null] }));
    const reloaded = new CharacterLibrary(dir);
    reloaded.load();
    expect(reloaded.list().length).toBe(1);
    expect(reloaded.list()[0].filePath).toBe(reloaded.modelPathFor(ID_A));
    expect(reloaded.getActiveId()).toBeNull();
  });
  it("writes a readable index", () => {
    const { dir, lib } = fresh();
    lib.add(record(lib, ID_A, "Visible"));
    expect(readFileSync(join(dir, "characters.json"), "utf8").includes("Visible")).toBe(true);
  });
});
