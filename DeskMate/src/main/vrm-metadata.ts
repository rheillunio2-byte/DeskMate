// Pure VRM inspection: reads the GLB container header and the embedded JSON chunk only.
// No Electron or Three.js imports, so it is unit-testable and safe to run on untrusted files
// (the binary mesh/texture chunks are never parsed here).

export type VrmMetadata = {
  vrmVersion: "0.x" | "1.0";
  title: string | null;
  author: string | null;
  version: string | null;
  license: string | null;
  contact: string | null;
  copyright: string | null;
  humanoidBones: string[];
  missingRequiredBones: string[];
  expressions: string[];
  hasSpringBones: boolean;
  hasLookAt: boolean;
  warnings: string[];
};

export type InspectResult = { ok: true; metadata: VrmMetadata } | { ok: false; error: string };
export type HeaderResult = { ok: true; jsonLength: number; declaredLength: number } | { ok: false; error: string };

export const GLB_HEADER_BYTES = 20; // 12-byte GLB header + 8-byte first chunk header
export const MAX_JSON_CHUNK_BYTES = 32 * 1024 * 1024;

export const REQUIRED_BONES = [
  "hips", "spine", "head",
  "leftUpperLeg", "leftLowerLeg", "leftFoot",
  "rightUpperLeg", "rightLowerLeg", "rightFoot",
  "leftUpperArm", "leftLowerArm", "leftHand",
  "rightUpperArm", "rightLowerArm", "rightHand"
] as const;

const GLB_MAGIC = 0x46546c67; // "glTF"
const JSON_CHUNK = 0x4e4f534a; // "JSON"

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : null);
const text = (v: unknown, max = 300): string | null => {
  if (typeof v !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const cleaned = v.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return cleaned.length > 0 ? cleaned.slice(0, max) : null;
};

/** Validates the first 20 bytes of a GLB file. */
export function readGlbHeader(buffer: Uint8Array): HeaderResult {
  if (buffer.byteLength < GLB_HEADER_BYTES) return { ok: false, error: "File is too small to be a VRM model." };
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) return { ok: false, error: "Not a VRM/GLB file (missing glTF header)." };
  const version = view.getUint32(4, true);
  if (version !== 2) return { ok: false, error: `Unsupported glTF container version ${version}.` };
  const declaredLength = view.getUint32(8, true);
  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK) return { ok: false, error: "Corrupt file: first chunk is not JSON." };
  if (jsonLength === 0 || jsonLength > MAX_JSON_CHUNK_BYTES) return { ok: false, error: "Corrupt file: model description has an invalid size." };
  return { ok: true, jsonLength, declaredLength };
}

/** Inspects a buffer that contains at least the GLB header and the complete JSON chunk. */
export function parseVrmBuffer(buffer: Uint8Array): InspectResult {
  const header = readGlbHeader(buffer);
  if (!header.ok) return header;
  if (buffer.byteLength < GLB_HEADER_BYTES + header.jsonLength) {
    return { ok: false, error: "File is truncated: the model description is incomplete." };
  }
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder("utf-8").decode(buffer.subarray(GLB_HEADER_BYTES, GLB_HEADER_BYTES + header.jsonLength)));
  } catch {
    return { ok: false, error: "Corrupt file: model description is not valid JSON." };
  }
  return parseVrmJson(json);
}

export function parseVrmJson(json: unknown): InspectResult {
  const root = rec(json);
  const extensions = rec(root?.extensions);
  if (!root || !extensions) return { ok: false, error: "This is a glTF file, but not a VRM model (no VRM data found)." };
  const v1 = rec(extensions.VRMC_vrm);
  const v0 = rec(extensions.VRM);
  if (v1) return parseVrm1(extensions, v1);
  if (v0) return parseVrm0(v0);
  if (extensions.VRMC_vrm_animation) {
    return { ok: false, error: "This is a VRM animation file, not a character model." };
  }
  return { ok: false, error: "This is a glTF file, but not a VRM model (no VRM data found)." };
}

function finish(base: Omit<VrmMetadata, "humanoidBones" | "missingRequiredBones" | "warnings"> & { bones: Set<string> }): VrmMetadata {
  const { bones, ...rest } = base;
  const humanoidBones = [...bones].sort();
  const missingRequiredBones = REQUIRED_BONES.filter((b) => !bones.has(b));
  const warnings: string[] = [];
  if (missingRequiredBones.length > 0) warnings.push(`Missing required humanoid bones: ${missingRequiredBones.join(", ")}.`);
  if (!rest.expressions.some((e) => e.toLowerCase() === "blink")) warnings.push("No blink expression: blinking will be skipped.");
  if (!rest.hasLookAt) warnings.push("No look-at data: eyes will not follow targets.");
  return { ...rest, humanoidBones, missingRequiredBones, warnings };
}

function parseVrm1(extensions: Rec, v1: Rec): InspectResult {
  const meta = rec(v1.meta);
  const authors = Array.isArray(meta?.authors)
    ? meta.authors.map((a) => text(a, 100)).filter((a): a is string => a !== null).slice(0, 5)
    : [];
  const bones = new Set<string>();
  const human = rec(rec(v1.humanoid)?.humanBones);
  if (human) {
    for (const [name, value] of Object.entries(human)) {
      if (typeof rec(value)?.node === "number") bones.add(name);
    }
  }
  const expressions = rec(v1.expressions);
  const names = [
    ...Object.keys(rec(expressions?.preset) ?? {}),
    ...Object.keys(rec(expressions?.custom) ?? {})
  ];
  const springs = rec(extensions.VRMC_springBone)?.springs;
  return {
    ok: true,
    metadata: finish({
      vrmVersion: "1.0",
      title: text(meta?.name),
      author: authors.length > 0 ? authors.join(", ") : null,
      version: text(meta?.version, 50),
      license: text(meta?.licenseUrl, 300),
      contact: text(meta?.contactInformation),
      copyright: text(meta?.copyrightInformation),
      bones,
      expressions: names,
      hasSpringBones: Array.isArray(springs) && springs.length > 0,
      hasLookAt: rec(v1.lookAt) !== null
    })
  };
}

function parseVrm0(v0: Rec): InspectResult {
  const meta = rec(v0.meta);
  const bones = new Set<string>();
  const list = rec(v0.humanoid)?.humanBones;
  if (Array.isArray(list)) {
    for (const item of list) {
      const entry = rec(item);
      const name = text(entry?.bone, 60);
      if (name && typeof entry?.node === "number") bones.add(name);
    }
  }
  const names: string[] = [];
  const groups = rec(v0.blendShapeMaster)?.blendShapeGroups;
  if (Array.isArray(groups)) {
    for (const item of groups) {
      const group = rec(item);
      const preset = text(group?.presetName, 60);
      const name = preset && preset.toLowerCase() !== "unknown" ? preset : text(group?.name, 60);
      if (name) names.push(name);
    }
  }
  const licenseName = text(meta?.licenseName, 100);
  const licenseUrl = text(meta?.otherLicenseUrl, 300);
  const boneGroups = rec(v0.secondaryAnimation)?.boneGroups;
  return {
    ok: true,
    metadata: finish({
      vrmVersion: "0.x",
      title: text(meta?.title),
      author: text(meta?.author, 150),
      version: text(meta?.version, 50),
      license: licenseName && licenseUrl ? `${licenseName} (${licenseUrl})` : licenseName ?? licenseUrl,
      contact: text(meta?.contactInformation),
      copyright: null,
      bones,
      expressions: names,
      hasSpringBones: Array.isArray(boneGroups) && boneGroups.length > 0,
      hasLookAt: text(rec(v0.firstPerson)?.lookAtTypeName, 40) !== null
    })
  };
}
