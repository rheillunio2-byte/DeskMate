import { BehaviorEngine, createDefaultConfig } from "../behavior/behaviorEngine";
import type { BehaviorInput } from "../behavior/behaviorEngine";
import { blendPose, clonePose, gazeWeight, NEUTRAL_POSE, POSE_KEYS, poseRate, softenPose, solvePose } from "./pose";
import type { PoseTargets } from "./pose";

export type DriverInput = BehaviorInput & {
  /** Where the companion should look (radians), e.g. toward the cursor. */
  gaze?: { yaw: number; pitch: number };
};

/** Ties the behaviour engine to the pose solver. Avatars read the returned pose each frame. */
export class AnimationDriver {
  readonly engine: BehaviorEngine;
  /** The smoothed pose from behaviour alone. */
  readonly pose: PoseTargets = clonePose(NEUTRAL_POSE);
  /** `pose` plus gaze, which is what avatars should use. */
  readonly output: PoseTargets = clonePose(NEUTRAL_POSE);
  /** 1 = full motion; lower values (reduced motion) shrink movements. */
  motionScale = 1;

  constructor(rng: () => number = Math.random, autonomous = true) {
    const config = createDefaultConfig();
    config.autonomous = autonomous;
    this.engine = new BehaviorEngine(rng, config);
  }

  step(delta: number, time: number, input: DriverInput): PoseTargets {
    this.engine.update(delta, input);
    const target = solvePose(this.engine.state, this.engine.stateTime, this.engine.duration, time);
    // Frame-rate independent smoothing so transitions look the same at 30 or 60 FPS.
    blendPose(this.pose, target, 1 - Math.exp(-poseRate(this.engine.state) * delta));
    for (const key of POSE_KEYS) this.output[key] = this.pose[key];
    if (input.gaze) {
      const weight = gazeWeight(this.engine.state);
      this.output.headYaw += input.gaze.yaw * weight;
      this.output.headPitch += input.gaze.pitch * weight;
    }
    softenPose(this.output, this.motionScale);
    return this.output;
  }
}
