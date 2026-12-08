import { describe, expect, it } from "vitest";
import { ARRIVE_DISTANCE, BehaviorEngine, createDefaultConfig, FOLLOW_MIN_DISTANCE, pickWeighted } from "../src/renderer/src/behavior/behaviorEngine";
import type { BehaviorState } from "../src/renderer/src/behavior/behaviorEngine";
import { AnimationDriver } from "../src/renderer/src/animation/driver";
import { blendPose, clonePose, gazeWeight, NEUTRAL_POSE, POSE_KEYS, softenPose, solvePose } from "../src/renderer/src/animation/pose";

// Deterministic generator (mulberry32) so behaviour tests never flake.
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const calm = { paused: false, dragging: false };
const ALL: BehaviorState[] = ["idle", "walking", "looking", "waving", "stretching", "sitting", "sleeping", "jumping", "startled", "shy", "following", "falling", "dragged", "paused"];

describe("pickWeighted", () => {
  it("returns null when every weight is zero", () => {
    expect(pickWeighted([["a", 0], ["b", 0]], () => 0.5)).toBeNull();
  });
  it("respects weights at the boundaries", () => {
    expect(pickWeighted([["a", 1], ["b", 1]], () => 0.1)).toBe("a");
    expect(pickWeighted([["a", 1], ["b", 1]], () => 0.9)).toBe("b");
  });
});

describe("BehaviorEngine", () => {
  it("starts idle and stays idle for the rolled duration", () => {
    const engine = new BehaviorEngine(() => 0);
    expect(engine.state).toBe("idle");
    engine.update(1, calm);
    expect(engine.state).toBe("idle");
  });
  it("leaves idle after its duration when autonomous", () => {
    const engine = new BehaviorEngine(seeded(1));
    for (let i = 0; i < 200; i++) engine.update(0.1, calm);
    expect(engine.stateTime >= 0).toBe(true);
    // over 20 simulated seconds it must have done something other than idle at least once
    const seen = new Set<BehaviorState>();
    const e2 = new BehaviorEngine(seeded(2));
    for (let i = 0; i < 2000; i++) seen.add(e2.update(0.1, calm));
    expect(seen.size > 3).toBe(true);
  });
  it("stays idle when autonomy is off", () => {
    const config = createDefaultConfig();
    config.autonomous = false;
    const engine = new BehaviorEngine(seeded(3), config);
    const seen = new Set<BehaviorState>();
    for (let i = 0; i < 2000; i++) seen.add(engine.update(0.1, calm));
    expect([...seen].join(",")).toBe("idle");
  });
  it("dragging overrides everything and is restored afterwards", () => {
    const engine = new BehaviorEngine(seeded(4));
    engine.update(0.1, { paused: false, dragging: true });
    expect(engine.state).toBe("dragged");
    engine.update(0.1, { paused: true, dragging: true });
    expect(engine.state).toBe("dragged");
    const after = engine.update(0.1, calm);
    expect(after === "idle" || after === "jumping").toBe(true);
  });
  it("pausing suspends autonomous behaviour and resuming returns to idle", () => {
    const engine = new BehaviorEngine(seeded(5));
    for (let i = 0; i < 50; i++) engine.update(0.1, { paused: true, dragging: false });
    expect(engine.state).toBe("paused");
    engine.update(0.1, calm);
    expect(engine.state).toBe("idle");
  });
  it("play() starts the requested animation but is ignored while paused or dragged", () => {
    const engine = new BehaviorEngine(seeded(6));
    expect(engine.play("wave")).toBe(true);
    expect(engine.state).toBe("waving");
    engine.play("sleep");
    expect(engine.state).toBe("sleeping");
    engine.update(0.1, { paused: true, dragging: false });
    expect(engine.play("jump")).toBe(false);
    expect(engine.state).toBe("paused");
  });
  it("returns to idle after a manual animation when autonomy is off", () => {
    const config = createDefaultConfig();
    config.autonomous = false;
    const engine = new BehaviorEngine(seeded(7), config);
    engine.play("wave");
    for (let i = 0; i < 40; i++) engine.update(0.1, calm);
    expect(engine.state).toBe("idle");
  });
  it("a sleeper wakes with a stretch", () => {
    const engine = new BehaviorEngine(seeded(8));
    engine.play("sleep");
    let sawStretch = false;
    for (let i = 0; i < 400; i++) {
      if (engine.update(0.1, calm) === "stretching") { sawStretch = true; break; }
    }
    expect(sawStretch).toBe(true);
  });
  it("poking a sleeper startles it; poking is rate limited", () => {
    const engine = new BehaviorEngine(seeded(9));
    engine.play("sleep");
    expect(engine.poke()).toBe(true);
    expect(engine.state).toBe("startled");
    expect(engine.poke()).toBe(false); // within the 0.5s cooldown
    engine.update(0.6, calm);
    expect(engine.poke()).toBe(true);
  });
  it("poking is ignored while paused or dragged", () => {
    const engine = new BehaviorEngine(seeded(10));
    engine.update(0.1, { paused: true, dragging: false });
    expect(engine.poke()).toBe(false);
    engine.update(0.1, { paused: false, dragging: true });
    expect(engine.poke()).toBe(false);
  });
  it("respects cooldowns: waving is not chosen again while cooling down", () => {
    const engine = new BehaviorEngine(seeded(11));
    engine.play("wave");
    let wavesStarted = 0;
    let previous: BehaviorState = engine.state;
    for (let i = 0; i < 100; i++) { // 10 simulated seconds, well inside the 15s cooldown
      const s = engine.update(0.1, calm);
      if (s === "waving" && previous !== "waving") wavesStarted++;
      previous = s;
    }
    expect(wavesStarted).toBe(0);
  });
  it("reverse() flips direction", () => {
    const engine = new BehaviorEngine(() => 0.9);
    const before = engine.direction;
    engine.reverse();
    expect(engine.direction).toBe(before === 1 ? -1 : 1);
  });
  it("is deterministic for the same seed", () => {
    const run = (seed: number) => {
      const engine = new BehaviorEngine(seeded(seed));
      const trace: string[] = [];
      for (let i = 0; i < 600; i++) trace.push(engine.update(0.1, calm));
      return trace.join(",");
    };
    expect(run(42)).toBe(run(42));
  });
});

describe("pose solver", () => {
  it("produces finite values for every state across time", () => {
    for (const state of ALL) {
      for (let t = 0; t <= 3; t += 0.1) {
        const pose = solvePose(state, t, 2, t * 3);
        for (const key of POSE_KEYS) expect(Number.isFinite(pose[key])).toBe(true);
      }
    }
  });
  it("sitting puts the character down with legs forward; standing does not", () => {
    expect(solvePose("sitting", 1, 8, 1).sit).toBe(1);
    expect(solvePose("sitting", 1, 8, 1).legLSwing < -1).toBe(true);
    expect(solvePose("idle", 1, 3, 1).sit).toBe(0);
  });
  it("sleeping closes the eyes and drops the head", () => {
    const pose = solvePose("sleeping", 3, 15, 3);
    expect(pose.eyeClose).toBe(1);
    expect(pose.headPitch > 0.3).toBe(true);
  });
  it("waving raises only the right arm", () => {
    const pose = solvePose("waving", 0.9, 1.8, 1);
    expect(pose.armRRaise > 1.5).toBe(true);
    expect(pose.armLRaise).toBe(0);
  });
  it("jumping lifts the body off the ground and returns to it", () => {
    expect(solvePose("jumping", 0.275, 1.1, 0).bodyY > 0.5).toBe(true);
    expect(solvePose("jumping", 0, 1.1, 0).bodyY).toBe(0);
  });
  it("startled is wide-eyed with an open mouth at the start", () => {
    const pose = solvePose("startled", 0, 1, 0);
    expect(pose.eyeClose < 0).toBe(true);
    expect(pose.mouthOpen > 0.9).toBe(true);
  });
  it("blendPose converges toward a target and clamps alpha", () => {
    const current = clonePose(NEUTRAL_POSE);
    const target = solvePose("sitting", 1, 8, 1);
    blendPose(current, target, 5); // clamped to 1
    expect(current.sit).toBe(1);
    const half = clonePose(NEUTRAL_POSE);
    blendPose(half, target, 0.5);
    expect(half.sit).toBe(0.5);
  });
});

describe("AnimationDriver", () => {
  it("eases into a pose over several frames rather than snapping", () => {
    const driver = new AnimationDriver(seeded(12), false);
    driver.engine.play("sit");
    driver.step(1 / 30, 0, calm);
    const first = driver.pose.sit;
    for (let i = 0; i < 90; i++) driver.step(1 / 30, i / 30, calm);
    expect(first > 0 && first < 0.5).toBe(true);
    expect(driver.pose.sit > 0.9).toBe(true);
  });
});

describe("cursor following", () => {
  const far = { paused: false, dragging: false, cursorDistance: 900 };
  it("never follows when there is no cursor data", () => {
    const engine = new BehaviorEngine(seeded(20));
    const seen = new Set<BehaviorState>();
    for (let i = 0; i < 4000; i++) seen.add(engine.update(0.1, calm));
    expect(seen.has("following")).toBe(false);
  });
  it("sometimes follows a distant cursor, but not constantly", () => {
    const engine = new BehaviorEngine(seeded(21));
    let followingFrames = 0;
    const total = 6000;
    for (let i = 0; i < total; i++) if (engine.update(0.1, far) === "following") followingFrames++;
    expect(followingFrames > 0).toBe(true);
    expect(followingFrames < total * 0.5).toBe(true);
  });
  it("does not follow when disabled in config", () => {
    const config = createDefaultConfig();
    config.follow = false;
    const engine = new BehaviorEngine(seeded(22), config);
    const seen = new Set<BehaviorState>();
    for (let i = 0; i < 4000; i++) seen.add(engine.update(0.1, far));
    expect(seen.has("following")).toBe(false);
    expect(engine.play("follow")).toBe(false);
  });
  it("does not follow a cursor that is already close", () => {
    const engine = new BehaviorEngine(seeded(23));
    const near = { paused: false, dragging: false, cursorDistance: FOLLOW_MIN_DISTANCE - 50 };
    const seen = new Set<BehaviorState>();
    for (let i = 0; i < 4000; i++) seen.add(engine.update(0.1, near));
    expect(seen.has("following")).toBe(false);
  });
  it("manual follow needs a far cursor, then ends on arrival", () => {
    const engine = new BehaviorEngine(seeded(24));
    engine.update(0.1, far);
    expect(engine.play("follow")).toBe(true);
    expect(engine.state).toBe("following");
    const after = engine.update(0.1, { paused: false, dragging: false, cursorDistance: ARRIVE_DISTANCE - 10 });
    expect(after === "waving" || after === "idle").toBe(true);
  });
  it("manual follow is refused with no cursor or an already-close cursor", () => {
    const engine = new BehaviorEngine(seeded(25));
    expect(engine.play("follow")).toBe(false);
    engine.update(0.1, { paused: false, dragging: false, cursorDistance: ARRIVE_DISTANCE - 10 });
    expect(engine.play("follow")).toBe(false);
  });
  it("stops following if the cursor disappears or the user drags it", () => {
    const engine = new BehaviorEngine(seeded(26));
    engine.update(0.1, far);
    engine.play("follow");
    expect(engine.update(0.1, calm)).toBe("idle");
    engine.update(0.1, far);
    engine.play("follow");
    expect(engine.update(0.1, { paused: false, dragging: true, cursorDistance: 900 })).toBe("dragged");
  });
  it("gives up after its time limit", () => {
    const engine = new BehaviorEngine(seeded(27));
    engine.update(0.1, far);
    engine.play("follow");
    let state: BehaviorState = "following";
    for (let i = 0; i < 400 && state === "following"; i++) state = engine.update(0.1, far);
    expect(state === "following").toBe(false);
  });
});

describe("gaze", () => {
  it("is ignored while sleeping or dragged, and full while idle", () => {
    expect(gazeWeight("sleeping")).toBe(0);
    expect(gazeWeight("dragged")).toBe(0);
    expect(gazeWeight("idle")).toBe(1);
  });
  it("driver adds gaze to the head without changing the underlying pose", () => {
    const driver = new AnimationDriver(seeded(30), false);
    for (let i = 0; i < 30; i++) driver.step(1 / 30, i / 30, { paused: false, dragging: false, gaze: { yaw: 0.5, pitch: 0.2 } });
    expect(driver.output.headYaw > driver.pose.headYaw + 0.4).toBe(true);
    expect(driver.output.headPitch > driver.pose.headPitch + 0.15).toBe(true);
  });
  it("driver ignores gaze while asleep", () => {
    const driver = new AnimationDriver(seeded(31), false);
    driver.engine.play("sleep");
    driver.step(1 / 30, 0, { paused: false, dragging: false, gaze: { yaw: 0.5, pitch: 0.2 } });
    expect(driver.output.headYaw).toBe(driver.pose.headYaw);
  });
});

describe("reduced motion (softenPose / motionScale)", () => {
  it("shrinks hops and swings toward neutral", () => {
    const jump = solvePose("jumping", 0.275, 1.1, 0);
    const before = jump.bodyY;
    softenPose(jump, 0.5);
    expect(jump.bodyY).toBe(before * 0.5);
    expect(Math.abs(jump.armLRaise) < 2).toBe(true);
  });
  it("does not change the pose at full motion", () => {
    const a = solvePose("waving", 0.9, 1.8, 1);
    const b = clonePose(a);
    softenPose(a, 1);
    expect(a).toEqual(b);
  });
  it("keeps the sitting leg position so it still sits properly", () => {
    const sit = solvePose("sitting", 1, 8, 1);
    softenPose(sit, 0.3);
    expect(sit.legLSwing < -1).toBe(true);
  });
  it("driver applies motionScale to its output but not to the underlying pose", () => {
    const driver = new AnimationDriver(seeded(40), false);
    driver.motionScale = 0.5;
    driver.engine.play("jump");
    let peakOutput = 0;
    let peakPose = 0;
    for (let i = 0; i < 40; i++) {
      driver.step(1 / 30, i / 30, { paused: false, dragging: false });
      peakOutput = Math.max(peakOutput, driver.output.bodyY);
      peakPose = Math.max(peakPose, driver.pose.bodyY);
    }
    expect(peakOutput < peakPose * 0.7).toBe(true);
  });
});

describe("falling (gravity)", () => {
  const falling = { paused: false, dragging: false, falling: true };
  it("enters the falling state when gravity applies and leaves it when it stops", () => {
    const engine = new BehaviorEngine(seeded(50));
    expect(engine.update(0.1, falling)).toBe("falling");
    expect(engine.update(0.1, falling)).toBe("falling");
    expect(engine.update(0.1, calm)).toBe("idle"); // gravity stopped with no landing report
  });
  it("a hard landing startles, a medium one hops, a soft one is ignored", () => {
    const hard = new BehaviorEngine(seeded(51));
    hard.update(0.1, falling);
    hard.land(1200);
    expect(hard.state).toBe("startled");
    const medium = new BehaviorEngine(seeded(52));
    medium.update(0.1, falling);
    medium.land(500);
    expect(medium.state).toBe("jumping");
    const soft = new BehaviorEngine(seeded(53));
    soft.update(0.1, falling);
    soft.land(100);
    expect(soft.state).toBe("idle");
  });
  it("land() does nothing when not falling, and the landing reaction survives the next update", () => {
    const engine = new BehaviorEngine(seeded(54));
    engine.land(2000);
    expect(engine.state).toBe("idle");
    engine.update(0.1, falling);
    engine.land(1200);
    expect(engine.update(0.1, calm)).toBe("startled");
  });
  it("dragging beats falling, and a paused companion does not fall", () => {
    const engine = new BehaviorEngine(seeded(55));
    expect(engine.update(0.1, { paused: false, dragging: true, falling: true })).toBe("dragged");
    const paused = new BehaviorEngine(seeded(56));
    expect(paused.update(0.1, { paused: true, dragging: false, falling: true })).toBe("paused");
  });
  it("ignores clicks and manual animations while falling", () => {
    const engine = new BehaviorEngine(seeded(57));
    engine.update(0.1, falling);
    expect(engine.poke()).toBe(false);
    expect(engine.play("wave")).toBe(false);
    expect(engine.state).toBe("falling");
  });
  it("the falling pose raises the arms and opens the mouth, and ignores the cursor", () => {
    const pose = solvePose("falling", 0.3, 0, 1);
    expect(pose.armLRaise > 1.8 && pose.armRRaise > 1.8).toBe(true);
    expect(pose.mouthOpen > 0.3).toBe(true);
    expect(gazeWeight("falling")).toBe(0);
  });
});
