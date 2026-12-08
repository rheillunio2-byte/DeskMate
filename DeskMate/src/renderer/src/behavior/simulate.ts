import { BehaviorEngine } from "./behaviorEngine";
import type { BehaviorConfig, BehaviorState } from "./behaviorEngine";

export type SimulationResult = {
  seconds: number;
  /** How many times each state was entered. */
  entries: Partial<Record<BehaviorState, number>>;
  /** Seconds spent in each state. */
  time: Partial<Record<BehaviorState, number>>;
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Runs the behaviour engine headlessly to show what a configuration actually does over time. Used by the
 * Personality screen ("what to expect") and by tests that prove personalities behave differently.
 * Assumes the cursor is far away (so following is possible) and the user never interacts.
 */
export function simulateBehavior(
  config: BehaviorConfig,
  options: { seconds?: number; step?: number; seed?: number; cursorDistance?: number | null } = {}
): SimulationResult {
  const seconds = options.seconds ?? 3600;
  const step = options.step ?? 0.25;
  const engine = new BehaviorEngine(mulberry32(options.seed ?? 1), JSON.parse(JSON.stringify(config)) as BehaviorConfig);
  const entries: Partial<Record<BehaviorState, number>> = {};
  const time: Partial<Record<BehaviorState, number>> = {};
  const cursorDistance = options.cursorDistance === undefined ? 900 : options.cursorDistance;
  let previous: BehaviorState = engine.state;
  for (let t = 0; t < seconds; t += step) {
    const state = engine.update(step, { paused: false, dragging: false, cursorDistance });
    time[state] = (time[state] ?? 0) + step;
    if (state !== previous) entries[state] = (entries[state] ?? 0) + 1;
    previous = state;
  }
  return { seconds, entries, time };
}
