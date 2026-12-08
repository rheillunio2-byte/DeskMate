import { describe, expect, it } from "vitest";
import { classifyLanding, GRAVITY, HARD_LANDING, MAX_FALL_SPEED, SOFT_LANDING, startFall, stepFall } from "../src/renderer/src/animation/fall";
import type { FallState } from "../src/renderer/src/animation/fall";
import { defaultSettings, normalizeSettings } from "../src/main/settings";

function simulate(gap: number, dt = 1 / 30) {
  const state = startFall(gap) as FallState;
  let moved = 0;
  let time = 0;
  let impact = 0;
  let maxStep = 0;
  for (let i = 0; i < 2000; i++) {
    const step = stepFall(state, dt);
    moved += step.dy;
    maxStep = Math.max(maxStep, step.dy);
    time += dt;
    if (step.landed) { impact = step.impact; break; }
  }
  return { moved, time, impact, maxStep };
}

describe("fall physics", () => {
  it("does not fall when already on (or within 2px of) the floor", () => {
    expect(startFall(0)).toBeNull();
    expect(startFall(2)).toBeNull();
    expect(startFall(3)).toEqual({ velocity: 0, remaining: 3 });
  });
  it("falls exactly the gap: never overshoots the floor", () => {
    for (const gap of [5, 40, 300, 900]) {
      const r = simulate(gap);
      expect(Math.abs(r.moved - gap) < 0.05).toBe(true);
    }
  });
  it("takes about as long as free fall under gravity predicts", () => {
    const gap = 400;
    const r = simulate(gap, 1 / 120);
    const ideal = Math.sqrt((2 * gap) / GRAVITY);
    expect(Math.abs(r.time - ideal) < 0.06).toBe(true);
  });
  it("lands harder from higher up, capped at terminal velocity", () => {
    const low = simulate(30).impact;
    const mid = simulate(300).impact;
    const high = simulate(5000).impact;
    expect(low < mid && mid < high + 1).toBe(true);
    expect(high <= MAX_FALL_SPEED).toBe(true);
  });
  it("is frame-rate independent enough that 15 FPS and 60 FPS land within a few percent in time", () => {
    const slow = simulate(500, 1 / 15).time;
    const fast = simulate(500, 1 / 60).time;
    expect(Math.abs(slow - fast) / fast < 0.2).toBe(true);
  });
  it("a stalled frame cannot teleport the window", () => {
    const state = startFall(1000) as FallState;
    const step = stepFall(state, 5); // 5 s hitch is clamped to 0.1 s
    expect(step.dy < 250).toBe(true);
  });
  it("ignores negative time", () => {
    const state = startFall(100) as FallState;
    expect(stepFall(state, -1).dy).toBe(0);
  });
  it("classifies landings", () => {
    expect(classifyLanding(HARD_LANDING)).toBe("hard");
    expect(classifyLanding(SOFT_LANDING)).toBe("soft");
    expect(classifyLanding(SOFT_LANDING - 1)).toBe("gentle");
    expect(simulate(20).impact < SOFT_LANDING).toBe(true); // a tiny drop barely registers
    expect(simulate(800).impact >= HARD_LANDING).toBe(true); // a real drop is a "whoa!"
  });
});

describe("gravity setting", () => {
  it("defaults on and is validated", () => {
    expect(defaultSettings.stayOnFloor).toBe(true);
    expect(normalizeSettings({ stayOnFloor: false }).stayOnFloor).toBe(false);
    expect(normalizeSettings({ stayOnFloor: "no" }).stayOnFloor).toBe(true);
  });
});
