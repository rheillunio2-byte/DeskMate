import type * as THREE from "three";
import type { Appearance, Character } from "../../../shared/appearance";
import type { PoseTargets } from "../animation/pose";

/** Per-frame inputs shared by every avatar implementation (procedural or VRM). */
export type AvatarFrame = {
  delta: number; // seconds since last rendered frame
  time: number; // accumulated seconds
  pose: PoseTargets; // already blended by the AnimationDriver
};

/** Anything that can stand on the desktop: owns its own meshes, animates itself, cleans up after itself. */
export interface Avatar {
  root: THREE.Object3D;
  /** Which built-in character this is (undefined for imported VRM models). */
  readonly character?: Character;
  update(frame: AvatarFrame): void;
  dispose(): void;
  /** Only the built-in companions are customisable; imported VRM models are shown as authored. */
  applyAppearance?(appearance: Appearance): void;
  /** 2D mode: flat, unshaded "paper-doll" look. */
  setFlat?(flat: boolean): void;
}
