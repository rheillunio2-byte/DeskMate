import { createDefaultConfig } from "./behaviorEngine";
import type { BehaviorConfig, BehaviorState } from "./behaviorEngine";
import { resolveQuirks, resolveTraits } from "../../../shared/personality";
import type { PersonalitySetting } from "../../../shared/personality";

export type ConfigOptions = {
  autonomous: boolean;
  follow: boolean;
  /** Accessibility: no jumping/startle reactions and slower walking. */
  reducedMotion: boolean;
};

const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const range = (min: number, max: number, scale: number): [number, number] => [min * scale, max * scale];

/**
 * Turns a personality into concrete behaviour tuning. Every mapping is monotonic and explainable: more
 * activity means shorter idle spells and more walking, more sociability means more waving and visits to the
 * cursor, more energy means fewer naps, and so on. This is what makes personalities change real behaviour
 * instead of being labels.
 */
export function buildConfig(setting: PersonalitySetting, options: ConfigOptions): BehaviorConfig {
  const t = resolveTraits(setting);
  const quirks = resolveQuirks(setting);
  const c = createDefaultConfig();
  c.autonomous = options.autonomous;
  c.follow = options.follow;

  c.durations.idle = range(2.5, 5, lerp(1.8, 0.5, t.activity));
  c.durations.walking = range(3, 7, lerp(0.7, 1.5, t.activity));
  c.durations.looking = range(2.5, 4.5, lerp(0.8, 1.4, t.curiosity));
  c.durations.sitting = range(6, 12, lerp(0.8, 1.6, 1 - t.energy));
  c.durations.sleeping = range(12, 22, lerp(0.8, 1.6, 1 - t.energy));

  c.walkSpeed = lerp(0.6, 1.5, t.activity * 0.6 + t.energy * 0.4);
  c.sleepChance = lerp(0.8, 0.1, t.energy);
  c.gazeScale = lerp(0.4, 1.2, t.curiosity);
  c.turnChancePerSecond = quirks.turnChancePerSecond;

  c.cooldowns = {
    waving: 15 * lerp(2, 0.5, t.sociability),
    stretching: 25,
    sitting: 30 * lerp(0.5, 1.5, t.energy),
    jumping: 20 * lerp(2, 0.5, t.playfulness),
    shy: 20,
    startled: 30,
    following: 40 * lerp(2, 0.5, t.sociability)
  };

  const weights: Partial<Record<BehaviorState, number>> = {
    idle: 0.15,
    walking: 0.1 + 0.5 * t.activity,
    looking: 0.05 + 0.4 * t.curiosity,
    waving: 0.02 + 0.3 * t.sociability * (0.5 + 0.5 * t.playfulness),
    stretching: 0.05 + 0.1 * (1 - t.energy),
    sitting: 0.04 + 0.3 * (1 - t.energy),
    jumping: 0.01 + 0.25 * t.playfulness * t.energy,
    following: 0.03 + 0.3 * t.sociability,
    shy: 0.01 + 0.25 * (1 - t.sociability) * (1 - t.playfulness)
  };
  for (const [state, extra] of Object.entries(quirks.extraIdleWeights)) {
    weights[state as BehaviorState] = (weights[state as BehaviorState] ?? 0) + extra;
  }
  c.idleWeights = weights;

  c.pokeWeights = {
    waving: 0.15 + 0.5 * t.sociability,
    jumping: 0.1 + 0.5 * t.playfulness,
    shy: 0.1 + 0.6 * (1 - t.sociability),
    startled: 0.1 + 0.15 * (1 - t.energy)
  };

  if (options.reducedMotion) {
    c.idleWeights.jumping = 0;
    c.idleWeights.startled = 0;
    c.pokeWeights.jumping = 0;
    c.pokeWeights.startled = 0;
    c.walkSpeed *= 0.6;
    c.turnChancePerSecond = 0;
  }
  return c;
}
