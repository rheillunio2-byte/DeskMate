// Character library: persistence for imported VRM characters. Uses only node:fs/path so it can be
// tested against a temporary directory. Imported files are copied into the app's own data folder and
// never leave the machine. Only metadata and file paths are stored (never the model bytes in the index).
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import type { VrmMetadata } from "./vrm-metadata";

export type CharacterRecord = {
  id: string;
  name: string;
  filePath: string;
  thumbnailPath: string | null;
  creator: string | null;
  license: string | null;
  vrmVersion: "0.x" | "1.0";
  originalName: string;
  fileSize: number;
  createdAt: string;
  updatedAt: string;
  metadata: VrmMetadata;
};

export const MAX_NAME_LENGTH = 60;
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : null);
const strOrNull = (v: unknown, max = 300): string | null => (typeof v === "string" && v.trim() ? v.slice(0, max) : null);
const strList = (v: unknown, maxItems = 200): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, maxItems).map((x) => x.slice(0, 80)) : [];

/** Trims, strips control characters, enforces 1..60 chars. Returns null when unusable. */
export function sanitizeName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length === 0) return null;
  return cleaned.slice(0, MAX_NAME_LENGTH);
}

function sanitizeMetadata(raw: unknown): VrmMetadata | null {
  const m = rec(raw);
  if (!m) return null;
  const version = m.vrmVersion === "1.0" ? "1.0" : m.vrmVersion === "0.x" ? "0.x" : null;
  if (!version) return null;
  return {
    vrmVersion: version,
    title: strOrNull(m.title),
    author: strOrNull(m.author),
    version: strOrNull(m.version, 50),
    license: strOrNull(m.license),
    contact: strOrNull(m.contact),
    copyright: strOrNull(m.copyright),
    humanoidBones: strList(m.humanoidBones),
    missingRequiredBones: strList(m.missingRequiredBones),
    expressions: strList(m.expressions),
    hasSpringBones: m.hasSpringBones === true,
    hasLookAt: m.hasLookAt === true,
    warnings: strList(m.warnings, 20)
  };
}

export class CharacterLibrary {
  private records: CharacterRecord[] = [];
  private activeId: string | null = null;

  constructor(readonly rootDir: string) {}

  get modelsDir() { return join(this.rootDir, "models"); }
  get thumbnailsDir() { return join(this.rootDir, "thumbnails"); }
  private get indexPath() { return join(this.rootDir, "characters.json"); }

  modelPathFor(id: string) { return join(this.modelsDir, `${id}.vrm`); }
  thumbnailPathFor(id: string) { return join(this.thumbnailsDir, `${id}.png`); }

  /** Loads the index, recovering from a missing or corrupted file. Never throws. */
  load(): void {
    mkdirSync(this.modelsDir, { recursive: true });
    mkdirSync(this.thumbnailsDir, { recursive: true });
    this.records = [];
    this.activeId = null;
    let raw: string;
    try {
      raw = readFileSync(this.indexPath, "utf8");
    } catch {
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      try { renameSync(this.indexPath, `${this.indexPath}.corrupt`); } catch { /* best effort */ }
      return;
    }
    const root = rec(parsed);
    const list = Array.isArray(root?.characters) ? root.characters : [];
    const seen = new Set<string>();
    for (const item of list) {
      const record = this.normalizeRecord(item);
      if (record && !seen.has(record.id)) {
        seen.add(record.id);
        this.records.push(record);
      }
    }
    const active = typeof root?.activeId === "string" ? root.activeId : null;
    this.activeId = active && seen.has(active) ? active : null;
  }

  private normalizeRecord(raw: unknown): CharacterRecord | null {
    const r = rec(raw);
    if (!r || typeof r.id !== "string" || !ID_PATTERN.test(r.id)) return null;
    const name = sanitizeName(r.name);
    const metadata = sanitizeMetadata(r.metadata);
    if (!name || !metadata) return null;
    const now = new Date().toISOString();
    // Paths are always recomputed from the id, so a tampered index cannot point at arbitrary files.
    const thumbnail = this.thumbnailPathFor(r.id);
    return {
      id: r.id,
      name,
      filePath: this.modelPathFor(r.id),
      thumbnailPath: r.thumbnailPath ? thumbnail : null,
      creator: strOrNull(r.creator, 150),
      license: strOrNull(r.license),
      vrmVersion: metadata.vrmVersion,
      originalName: strOrNull(r.originalName, 200) ?? `${name}.vrm`,
      fileSize: typeof r.fileSize === "number" && Number.isFinite(r.fileSize) && r.fileSize >= 0 ? r.fileSize : 0,
      createdAt: strOrNull(r.createdAt, 40) ?? now,
      updatedAt: strOrNull(r.updatedAt, 40) ?? now,
      metadata
    };
  }

  private persist(): void {
    const tmp = `${this.indexPath}.tmp`;
    writeFileSync(tmp, JSON.stringify({ version: 1, activeId: this.activeId, characters: this.records }, null, 2), "utf8");
    renameSync(tmp, this.indexPath);
  }

  list(): CharacterRecord[] { return [...this.records]; }
  getActiveId(): string | null { return this.activeId; }
  get(id: string): CharacterRecord | undefined { return this.records.find((r) => r.id === id); }
  hasModelFile(record: CharacterRecord): boolean { return existsSync(record.filePath); }

  add(record: CharacterRecord): void {
    this.records.push(record);
    this.persist();
  }

  rename(id: string, name: unknown): CharacterRecord | null {
    const record = this.get(id);
    const clean = sanitizeName(name);
    if (!record || !clean) return null;
    record.name = clean;
    record.updatedAt = new Date().toISOString();
    this.persist();
    return record;
  }

  setActive(id: string | null): void {
    if (id !== null && !this.get(id)) throw new Error("Unknown character.");
    this.activeId = id;
    this.persist();
  }

  setThumbnail(id: string, png: Uint8Array): boolean {
    const record = this.get(id);
    if (!record) return false;
    writeFileSync(record.thumbnailPath ?? this.thumbnailPathFor(id), png);
    record.thumbnailPath = this.thumbnailPathFor(id);
    record.updatedAt = new Date().toISOString();
    this.persist();
    return true;
  }

  /** Removes the record and deletes its copied files (only ever inside the library folders). */
  remove(id: string): boolean {
    const record = this.get(id);
    if (!record) return false;
    this.records = this.records.filter((r) => r.id !== id);
    if (this.activeId === id) this.activeId = null;
    this.persist();
    for (const [file, dir] of [[record.filePath, this.modelsDir], [this.thumbnailPathFor(id), this.thumbnailsDir]] as const) {
      const full = resolve(file);
      if (full.startsWith(resolve(dir) + sep)) {
        try { rmSync(full, { force: true }); } catch { /* best effort */ }
      }
    }
    return true;
  }
}
