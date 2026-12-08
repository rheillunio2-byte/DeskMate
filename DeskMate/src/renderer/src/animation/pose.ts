// Rig-agnostic pose solver. Given a behaviour state and how long we've been in it, it produces target
// values (radians / world units) that any avatar (procedural chibi or VRM) maps onto its own skeleton.
// Conventions: the character faces +Z. Negative x rotation = forward (arms/legs), positive head pitch
// = nodding down, "raise" = angle an arm lifts away from hanging (about 1.57 = horizontal, 3 = overhead).
import type { BehaviorState } from "../behavior/behaviorEngine";

export type PoseTargets = {
  bodyY: number; scaleY: number; sit: number; bodyPitch: number; bodyRoll: number;
  headPitch: number; headYaw: number; headRoll: number;
  armLSwing: number; armLRaise: number; armLBend: number;
  armRSwing: number; armRRaise: number; armRBend: number;
  legLSwing: number; legLBend: number; legRSwing: number; legRBend: number;
  /** 0 open .. 1 closed; negative = wide-eyed. */
  eyeClose: number; smile: number; mouthOpen: number; blush: number; breath: number;
};

export const NEUTRAL_POSE: PoseTargets = {
  bodyY: 0, scaleY: 1, sit: 0, bodyPitch: 0, bodyRoll: 0,
  headPitch: 0, headYaw: 0, headRoll: 0,
  armLSwing: 0, armLRaise: 0, armLBend: 0, armRSwing: 0, armRRaise: 0, armRBend: 0,
  legLSwing: 0, legLBend: 0, legRSwing: 0, legRBend: 0,
  eyeClose: 0, smile: 0.12, mouthOpen: 0, blush: 0, breath: 0.012
};

export const POSE_KEYS = Object.keys(NEUTRAL_POSE) as Array<keyof PoseTargets>;

export function clonePose(pose: PoseTargets): PoseTargets {
  return { ...pose };
}

/** Moves `current` toward `target` by `alpha` (0..1) on every channel, in place. */
export function blendPose(current: PoseTargets, target: PoseTargets, alpha: number): void {
  const a = Math.min(1, Math.max(0, alpha));
  for (const key of POSE_KEYS) current[key] += (target[key] - current[key]) * a;
}

/** How quickly the avatar follows the target pose in each state (higher = snappier). */
export function poseRate(state: BehaviorState): number {
  switch (state) {
    case "startled": return 30;
    case "jumping": return 22;
    case "dragged": case "falling": return 14;
    case "waving": return 12;
    case "sitting": case "sleeping": return 6;
    case "stretching": return 8;
    default: return 10;
  }
}

/** How much looking toward the cursor is allowed to influence the head in each state (0 = ignore it). */
export function gazeWeight(state: BehaviorState): number {
  switch (state) {
    case "sleeping": case "dragged": case "falling": case "shy": return 0;
    case "stretching": return 0.2;
    case "looking": case "startled": return 0.3;
    default: return 1;
  }
}

/**
 * Accessibility: scales down the size of movements (hops, swings, head turns) toward neutral. Sitting and
 * sleeping keep their leg positions so the character still sits properly.
 */
export function softenPose(pose: PoseTargets, scale: number): void {
  const k = Math.min(1, Math.max(0, scale));
  if (k >= 1) return;
  const legs = pose.sit > 0.5 ? 1 : k;
  pose.bodyY *= k;
  pose.bodyPitch *= k;
  pose.bodyRoll *= k;
  pose.headRoll *= k;
  pose.headYaw *= k;
  pose.headPitch *= k;
  pose.armLSwing *= k;
  pose.armRSwing *= k;
  pose.armLRaise *= k;
  pose.armRRaise *= k;
  pose.armLBend *= k;
  pose.armRBend *= k;
  pose.legLSwing *= legs;
  pose.legRSwing *= legs;
  pose.scaleY = 1 + (pose.scaleY - 1) * k;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
/** 0 → 1 → 0 envelope over a state's duration so poses ease in and out. */
const envelope = (t: number, d: number) => smooth(Math.min(clamp(t / 0.3, 0, 1), clamp((d - t) / 0.35, 0, 1)));

export function solvePose(state: BehaviorState, t: number, duration: number, time: number): PoseTargets {
  const p = clonePose(NEUTRAL_POSE);
  const e = envelope(t, Math.max(duration, 0.01));

  switch (state) {
    case "idle":
    case "paused":
      p.headRoll = Math.sin(time * 1.3) * 0.02;
      p.armLSwing = Math.sin(time * 1.1) * 0.03;
      p.armRSwing = -Math.sin(time * 1.1) * 0.03;
      break;

    case "walking":
    case "following": {
      const swing = Math.sin(time * 8);
      p.legLSwing = swing * 0.6;
      p.legRSwing = -swing * 0.6;
      p.armLSwing = -swing * 0.5;
      p.armRSwing = swing * 0.5;
      p.bodyY = Math.abs(swing) * 0.07;
      p.bodyRoll = swing * 0.02;
      p.headRoll = swing * 0.03;
      break;
    }

    case "looking":
      p.headYaw = Math.sin(t * 1.8) * 0.75 * e;
      p.headPitch = Math.sin(t * 1.1) * 0.1 * e;
      break;

    case "waving":
      p.armRRaise = (2.2 + Math.sin(t * 11) * 0.3) * e;
      p.armRBend = Math.sin(t * 11) * 0.5 * e;
      p.headRoll = 0.07 * e;
      p.bodyRoll = -0.03 * e;
      p.smile = 0.12 + 0.88 * e;
      p.blush = 0.25 * e;
      break;

    case "stretching": {
      p.armLRaise = 2.9 * e;
      p.armRRaise = 2.9 * e;
      p.bodyPitch = -0.08 * e;
      p.scaleY = 1 + 0.05 * e;
      p.eyeClose = 0.85 * e;
      p.mouthOpen = Math.sin(clamp(t / Math.max(duration, 0.01), 0, 1) * Math.PI) * 0.5;
      break;
    }

    case "sitting":
      p.sit = 1;
      p.legLSwing = -1.45;
      p.legRSwing = -1.45;
      p.legLBend = 1.2;
      p.legRBend = 1.2;
      p.armLSwing = -0.35;
      p.armRSwing = -0.35;
      p.bodyPitch = 0.05;
      p.headRoll = Math.sin(time * 0.9) * 0.03;
      p.smile = 0.25;
      break;

    case "sleeping":
      p.sit = 1;
      p.legLSwing = -1.45;
      p.legRSwing = -1.45;
      p.legLBend = 1.2;
      p.legRBend = 1.2;
      p.armLSwing = -0.25;
      p.armRSwing = -0.25;
      p.headPitch = 0.5;
      p.bodyPitch = 0.12;
      p.eyeClose = 1;
      p.breath = 0.03;
      p.headRoll = Math.sin(time * 0.6) * 0.04;
      p.smile = 0.15;
      break;

    case "jumping": {
      const u = clamp(t / Math.max(duration, 0.01), 0, 1);
      const air = Math.abs(Math.sin(u * Math.PI * 2)); // two hops
      p.bodyY = air * 0.9;
      p.armLRaise = 1.0 + air * 0.9;
      p.armRRaise = 1.0 + air * 0.9;
      p.legLSwing = -0.4 * air;
      p.legRSwing = -0.4 * air;
      p.scaleY = 1 - 0.07 * (1 - air);
      p.smile = 1;
      p.blush = 0.4;
      p.eyeClose = 0.4;
      break;
    }

    case "startled": {
      const decay = Math.exp(-t / 0.6);
      p.bodyY = 0.45 * Math.exp(-(((t - 0.14) / 0.1) ** 2));
      p.armLRaise = 1.3 * decay;
      p.armRRaise = 1.3 * decay;
      p.eyeClose = -0.3 * decay;
      p.mouthOpen = decay;
      p.headPitch = -0.15 * decay;
      p.bodyPitch = -0.1 * decay;
      p.bodyRoll = Math.sin(t * 35) * 0.05 * decay;
      p.smile = 0;
      break;
    }

    case "shy":
      p.headPitch = 0.28 * e;
      p.headYaw = -0.35 * e;
      p.armLSwing = -0.7 * e;
      p.armRSwing = -0.7 * e;
      p.armLRaise = -0.15 * e;
      p.armRRaise = -0.15 * e;
      p.blush = e;
      p.smile = 0.12 + 0.3 * e;
      p.bodyRoll = Math.sin(time * 3) * 0.03 * e;
      break;

    case "falling": {
      const flail = Math.sin(time * 14);
      p.armLRaise = 2.3 + flail * 0.2;
      p.armRRaise = 2.3 - flail * 0.2;
      p.legLSwing = flail * 0.3;
      p.legRSwing = -flail * 0.3;
      p.mouthOpen = 0.6;
      p.eyeClose = -0.2;
      p.smile = 0;
      p.bodyPitch = -0.05;
      break;
    }

    case "dragged": {
      const dangle = Math.sin(time * 5);
      p.armLRaise = 2.0 + dangle * 0.15;
      p.armRRaise = 2.0 - dangle * 0.15;
      p.legLSwing = dangle * 0.35;
      p.legRSwing = -dangle * 0.35;
      p.mouthOpen = 0.3;
      p.eyeClose = -0.1;
      p.smile = 0;
      break;
    }
  }
  return p;
}
