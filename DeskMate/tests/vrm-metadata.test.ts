import { describe, expect, it } from "vitest";
import { GLB_HEADER_BYTES, parseVrmBuffer, parseVrmJson, readGlbHeader, REQUIRED_BONES } from "../src/main/vrm-metadata";

// Test fixtures: tiny GLB containers holding only a JSON chunk (no mesh data). They are structural
// fixtures for the parser, not character models.
function glb(json: unknown, opts: { magic?: number; version?: number; chunkType?: number; truncate?: number } = {}): Uint8Array {
  const body = new TextEncoder().encode(typeof json === "string" ? json : JSON.stringify(json));
  const padded = new Uint8Array(Math.ceil(body.length / 4) * 4).fill(0x20);
  padded.set(body);
  const out = new Uint8Array(GLB_HEADER_BYTES + padded.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, opts.magic ?? 0x46546c67, true);
  view.setUint32(4, opts.version ?? 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, padded.length, true);
  view.setUint32(16, opts.chunkType ?? 0x4e4f534a, true);
  out.set(padded, GLB_HEADER_BYTES);
  return opts.truncate !== undefined ? out.subarray(0, opts.truncate) : out;
}

const bones1 = Object.fromEntries(REQUIRED_BONES.map((b, i) => [b, { node: i }]));
const vrm1 = {
  extensions: {
    VRMC_vrm: {
      specVersion: "1.0",
      meta: { name: "Test Avatar", authors: ["Alice", "Bob"], version: "1.2", licenseUrl: "https://vrm.dev/licenses/1.0/", contactInformation: "a@example.com" },
      humanoid: { humanBones: bones1 },
      expressions: { preset: { blink: {}, happy: {} }, custom: { wink: {} } },
      lookAt: { type: "bone" }
    },
    VRMC_springBone: { specVersion: "1.0", springs: [{ name: "hair" }] }
  }
};
const vrm0 = {
  extensions: {
    VRM: {
      meta: { title: "Old Avatar", author: "Carol", version: "0.9", licenseName: "CC0", otherLicenseUrl: "https://example.com/l" },
      humanoid: { humanBones: REQUIRED_BONES.map((b, i) => ({ bone: b, node: i })) },
      blendShapeMaster: { blendShapeGroups: [{ name: "Blink", presetName: "blink" }, { name: "Smile", presetName: "unknown" }] },
      firstPerson: { lookAtTypeName: "Bone" },
      secondaryAnimation: { boneGroups: [{}] }
    }
  }
};

describe("readGlbHeader", () => {
  it("accepts a valid header", () => {
    expect(readGlbHeader(glb(vrm1)).ok).toBe(true);
  });
  it("rejects tiny files", () => {
    expect(readGlbHeader(new Uint8Array(5)).ok).toBe(false);
  });
  it("rejects wrong magic and version", () => {
    expect(readGlbHeader(glb(vrm1, { magic: 0x12345678 })).ok).toBe(false);
    expect(readGlbHeader(glb(vrm1, { version: 1 })).ok).toBe(false);
  });
  it("rejects a non-JSON first chunk", () => {
    expect(readGlbHeader(glb(vrm1, { chunkType: 0x004e4942 })).ok).toBe(false);
  });
});

describe("parseVrmBuffer", () => {
  it("parses VRM 1.0 metadata", () => {
    const r = parseVrmBuffer(glb(vrm1));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.metadata.vrmVersion).toBe("1.0");
    expect(r.metadata.title).toBe("Test Avatar");
    expect(r.metadata.author).toBe("Alice, Bob");
    expect(r.metadata.expressions.length).toBe(3);
    expect(r.metadata.hasSpringBones).toBe(true);
    expect(r.metadata.hasLookAt).toBe(true);
    expect(r.metadata.missingRequiredBones.length).toBe(0);
    expect(r.metadata.warnings.length).toBe(0);
  });
  it("parses VRM 0.x metadata", () => {
    const r = parseVrmBuffer(glb(vrm0));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.metadata.vrmVersion).toBe("0.x");
    expect(r.metadata.title).toBe("Old Avatar");
    expect(r.metadata.license).toBe("CC0 (https://example.com/l)");
    expect(r.metadata.expressions.length).toBe(2);
    expect(r.metadata.hasSpringBones).toBe(true);
    expect(r.metadata.hasLookAt).toBe(true);
  });
  it("reports missing bones and expressions as warnings", () => {
    const sparse = { extensions: { VRMC_vrm: { humanoid: { humanBones: { hips: { node: 0 } } } } } };
    const r = parseVrmBuffer(glb(sparse));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.metadata.missingRequiredBones.length).toBe(REQUIRED_BONES.length - 1);
    expect(r.metadata.warnings.length).toBe(3);
  });
  it("rejects plain glTF without VRM data", () => {
    const r = parseVrmBuffer(glb({ asset: { version: "2.0" }, extensions: {} }));
    expect(r.ok).toBe(false);
  });
  it("rejects VRM animation files with a specific message", () => {
    const r = parseVrmBuffer(glb({ extensions: { VRMC_vrm_animation: {} } }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.includes("animation")).toBe(true);
  });
  it("rejects truncated files", () => {
    expect(parseVrmBuffer(glb(vrm1, { truncate: 40 })).ok).toBe(false);
  });
  it("rejects invalid JSON", () => {
    expect(parseVrmBuffer(glb("{ not json")).ok).toBe(false);
  });
  it("rejects random bytes", () => {
    expect(parseVrmBuffer(new Uint8Array(64).fill(7)).ok).toBe(false);
  });
  it("tolerates hostile metadata shapes without throwing", () => {
    const hostile = { extensions: { VRMC_vrm: { meta: { name: 5, authors: "x" }, humanoid: { humanBones: [1, 2] }, expressions: 7 } } };
    const r = parseVrmJson(hostile);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.metadata.title).toBeNull();
      expect(r.metadata.author).toBeNull();
    }
  });
  it("truncates and cleans very long or control-character text", () => {
    const long = "A".repeat(1000) + "\u0007";
    const r = parseVrmJson({ extensions: { VRMC_vrm: { meta: { name: long } } } });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.metadata.title?.length).toBe(300);
  });
});
