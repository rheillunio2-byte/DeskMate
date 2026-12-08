import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import type { VRM } from "@pixiv/three-vrm";

/** What the loaded model actually supports at runtime (as opposed to what its file header claims). */
export type VrmRuntimeReport = {
  metaVersion: string;
  bonesFound: string[];
  bonesMissing: string[];
  expressions: string[];
  hasLookAt: boolean;
  springBoneJoints: number;
  unsupported: string[];
};

export type LoadedVrm = { vrm: VRM; report: VrmRuntimeReport };

// Bones the procedural fallback animation uses. Missing ones are skipped, never faked.
const ANIMATED_BONES = [
  "hips", "spine", "chest", "neck", "head",
  "leftUpperArm", "rightUpperArm", "leftLowerArm", "rightLowerArm",
  "leftUpperLeg", "rightUpperLeg"
] as const;

/**
 * Loads a VRM through GLTFLoader + VRMLoaderPlugin (supports VRM 0.x and 1.0 as far as the installed
 * @pixiv/three-vrm version does). Throws a readable Error for anything that isn't a usable VRM.
 */
export async function loadVrm(url: string, onProgress?: (fraction: number) => void): Promise<LoadedVrm> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  let gltf;
  try {
    gltf = await loader.loadAsync(url, (event) => {
      if (event.lengthComputable && event.total > 0) onProgress?.(Math.min(1, event.loaded / event.total));
    });
  } catch (error) {
    throw new Error(`The model could not be loaded: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) {
    VRMUtils.deepDispose(gltf.scene);
    throw new Error("The file loaded, but it contains no VRM data.");
  }

  try {
    // Performance helpers recommended by three-vrm; they do not change how the model looks.
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    // VRM 0.x models face -Z; this rotates them to face +Z like VRM 1.0. No-op for VRM 1.0.
    VRMUtils.rotateVRM0(vrm);
    vrm.scene.traverse((object) => { object.frustumCulled = false; });
  } catch (error) {
    VRMUtils.deepDispose(vrm.scene);
    throw new Error(`The model could not be prepared: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  const humanoid = vrm.humanoid;
  const bonesFound: string[] = [];
  const bonesMissing: string[] = [];
  for (const name of ANIMATED_BONES) {
    (humanoid.getNormalizedBoneNode(name) ? bonesFound : bonesMissing).push(name);
  }
  const expressions = vrm.expressionManager?.expressions.map((e) => e.expressionName) ?? [];
  const springBoneJoints = vrm.springBoneManager?.joints.size ?? 0;

  const unsupported: string[] = [];
  if (bonesMissing.length > 0) unsupported.push(`Missing bones, so these parts stay still: ${bonesMissing.join(", ")}.`);
  if (!expressions.some((e) => e.toLowerCase() === "blink")) unsupported.push("No blink expression: the character will not blink.");
  if (!vrm.lookAt) unsupported.push("No look-at support: eyes will not follow targets.");
  if (springBoneJoints === 0) unsupported.push("No spring bones: hair and clothing will not sway.");

  return {
    vrm,
    report: {
      metaVersion: String(vrm.meta?.metaVersion ?? "unknown"),
      bonesFound,
      bonesMissing,
      expressions,
      hasLookAt: Boolean(vrm.lookAt),
      springBoneJoints,
      unsupported
    }
  };
}
