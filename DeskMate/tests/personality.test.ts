import { describe, expect, it } from "vitest";
import {
  BUILTIN_TRAITS, defaultPersonality, mergePersonality, normalizePersonality, normalizeTraits, PERSONALITY_IDS,
  PERSONALITY_INFO, resolveTraits, TRAIT_KEYS
} from "../src/shared/personality";
import type { PersonalitySetting, Traits } from "../src/shared/personality";
import { buildConfig } from "../src/renderer/src/behavior/personalityConfig";
import { createDefaultConfig, BehaviorEngine } from "../src/renderer/src/behavior/behaviorEngine";
import { simulateBehavior } from "../src/renderer/src/behavior/simulate";
import { normalizeSettings, defaultSettings } from "../src/main/settings";

const opts = { autonomous: true, follow: true, reducedMotion: false };
const sim = (setting: PersonalitySetting, seeds = [1, 2, 3], extra = opts) => {
  const total = { entries: {} as Record<string, number>, time: {} as Record<string, number> };
  for (const seed of seeds) {
    const r = simulateBehavior(buildConfig(setting, extra), { seconds: 3600, seed });
    for (const [k, v] of Object.entries(r.entries)) total.entries[k] = (total.entries[k] ?? 0) + (v ?? 0);
    for (const [k, v] of Object.entries(r.time)) total.time[k] = (total.time[k] ?? 0) + (v ?? 0);
  }
  return {
    entries: (k: string) => total.entries[k] ?? 0,
    time: (k: string) => total.time[k] ?? 0,
    share: (k: string) => (total.time[k] ?? 0) / (3600 * seeds.length)
  };
};
const builtin = (id: Exclude<PersonalitySetting["id"], "custom">): PersonalitySetting => ({ id, custom: defaultPersonality.custom });
const custom = (traits: Traits): PersonalitySetting => ({ id: "custom", custom: traits });
const uniform = (v: number): Traits => ({ playfulness: v, activity: v, curiosity: v, sociability: v, energy: v });

describe("personality settings", () => {
  it("has five built-ins plus custom, each described", () => {
    expect(PERSONALITY_IDS.length).toBe(6);
    expect(PERSONALITY_INFO.length).toBe(6);
    for (const id of PERSONALITY_IDS) expect(PERSONALITY_INFO.some((p) => p.id === id)).toBe(true);
  });
  it("validates ids and clamps traits", () => {
    expect(normalizePersonality(null)).toEqual(defaultPersonality);
    expect(normalizePersonality({ id: "grumpy" }).id).toBe(defaultPersonality.id);
    const t = normalizeTraits({ playfulness: 5, activity: -2, curiosity: "x", sociability: NaN });
    expect(t.playfulness).toBe(1);
    expect(t.activity).toBe(0);
    expect(t.curiosity).toBe(0.5);
    expect(t.sociability).toBe(0.5);
  });
  it("merges partial patches", () => {
    const merged = mergePersonality(defaultPersonality, { id: "custom", custom: { energy: 0.1 } });
    expect(merged.id).toBe("custom");
    expect(merged.custom.energy).toBe(0.1);
    expect(merged.custom.activity).toBe(0.5);
    expect(mergePersonality(merged, { custom: { activity: 0.9 } }).custom.energy).toBe(0.1);
    expect(mergePersonality(defaultPersonality, "junk")).toEqual(defaultPersonality);
  });
  it("every built-in has all traits in range", () => {
    for (const traits of Object.values(BUILTIN_TRAITS)) for (const k of TRAIT_KEYS) expect(traits[k] >= 0 && traits[k] <= 1).toBe(true);
    expect(resolveTraits(builtin("calm"))).toEqual(BUILTIN_TRAITS.calm);
  });
  it("is part of validated settings", () => {
    expect(defaultSettings.personality.id).toBe("playful");
    expect(normalizeSettings({ personality: { id: "shy" } }).personality.id).toBe("shy");
    expect(normalizeSettings({ personality: { id: "nope" } }).personality.id).toBe("playful");
  });
});

describe("personalities produce observably different behaviour", () => {
  const playful = sim(builtin("playful"));
  const calm = sim(builtin("calm"));
  const mischievous = sim(builtin("mischievous"));
  const curious = sim(builtin("curious"));
  const shy = sim(builtin("shy"));

  it("playful is more active, hops and waves more than calm", () => {
    expect(playful.share("walking") > calm.share("walking") * 1.5).toBe(true);
    expect(playful.entries("jumping") > calm.entries("jumping") * 2).toBe(true);
    expect(playful.entries("waving") > calm.entries("waving") * 1.5).toBe(true);
  });
  it("calm rests much more than playful", () => {
    expect(calm.share("sitting") + calm.share("sleeping") > (playful.share("sitting") + playful.share("sleeping")) * 2).toBe(true);
  });
  it("curious looks around more than calm and shy", () => {
    expect(curious.entries("looking") > calm.entries("looking") * 1.5).toBe(true);
    expect(curious.entries("looking") > shy.entries("looking") * 1.5).toBe(true);
  });
  it("shy looks away (shy state) far more than playful, and visits the cursor much less", () => {
    expect(shy.entries("shy") > playful.entries("shy") * 3).toBe(true);
    expect(shy.entries("following") * 2 < playful.entries("following")).toBe(true);
  });
  it("mischievous is startled more often than playful and turns around while walking", () => {
    expect(mischievous.entries("startled") > playful.entries("startled")).toBe(true);
    const walking = buildConfig(builtin("mischievous"), opts);
    expect(walking.turnChancePerSecond > 0).toBe(true);
    expect(buildConfig(builtin("calm"), opts).turnChancePerSecond).toBe(0);
  });
  it("calm is slower than playful", () => {
    expect(buildConfig(builtin("calm"), opts).walkSpeed < buildConfig(builtin("playful"), opts).walkSpeed).toBe(true);
  });
  it("every built-in differs from every other in at least one measurable way", () => {
    const sigs = (["playful", "calm", "mischievous", "curious", "shy"] as const).map((id) => {
      const r = sim(builtin(id), [4]);
      return ["walking", "waving", "jumping", "looking", "sitting", "sleeping", "shy", "startled", "following"].map((k) => Math.round(r.entries(k) / 3)).join(",");
    });
    expect(new Set(sigs).size).toBe(5);
  });
});

describe("custom sliders have the effect their labels promise", () => {
  const level = (key: keyof Traits, v: number) => ({ ...uniform(0.5), [key]: v });
  it("activity increases walking", () => {
    const low = sim(custom(level("activity", 0.05)));
    const mid = sim(custom(level("activity", 0.5)));
    const high = sim(custom(level("activity", 0.95)));
    expect(low.share("walking") < mid.share("walking") && mid.share("walking") < high.share("walking")).toBe(true);
  });
  it("energy reduces sitting and sleeping", () => {
    const tired = sim(custom(level("energy", 0.05)));
    const bouncy = sim(custom(level("energy", 0.95)));
    expect(tired.share("sitting") + tired.share("sleeping") > (bouncy.share("sitting") + bouncy.share("sleeping")) * 2).toBe(true);
  });
  it("curiosity increases looking around", () => {
    expect(sim(custom(level("curiosity", 0.95))).entries("looking") > sim(custom(level("curiosity", 0.05))).entries("looking") * 1.5).toBe(true);
  });
  it("sociability increases waving and cursor visits", () => {
    const social = sim(custom(level("sociability", 0.95)));
    const aloof = sim(custom(level("sociability", 0.05)));
    expect(social.entries("waving") > aloof.entries("waving") * 2).toBe(true);
    expect(social.entries("following") > aloof.entries("following") * 2).toBe(true);
  });
  it("playfulness increases hopping", () => {
    expect(sim(custom(level("playfulness", 0.95))).entries("jumping") > sim(custom(level("playfulness", 0.05))).entries("jumping") * 3).toBe(true);
  });
});

describe("reduced motion and overrides", () => {
  it("reduced motion removes hopping and startles and slows walking", () => {
    const reduced = sim(builtin("playful"), [1, 2, 3], { ...opts, reducedMotion: true });
    expect(reduced.entries("jumping")).toBe(0);
    expect(reduced.entries("startled")).toBe(0);
    expect(buildConfig(builtin("playful"), { ...opts, reducedMotion: true }).walkSpeed < buildConfig(builtin("playful"), opts).walkSpeed).toBe(true);
  });
  it("clicks never produce a hop or startle with reduced motion", () => {
    const config = buildConfig(builtin("playful"), { ...opts, reducedMotion: true });
    let n = 5;
    const rng = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    for (let i = 0; i < 200; i++) {
      const engine = new BehaviorEngine(rng, JSON.parse(JSON.stringify(config)));
      engine.poke();
      expect(engine.state === "jumping" || engine.state === "startled").toBe(false);
    }
  });
  it("autonomy and cursor-follow flags carry through, and following needs the flag", () => {
    const off = buildConfig(builtin("playful"), { ...opts, autonomous: false, follow: false });
    expect(off.autonomous).toBe(false);
    expect(off.follow).toBe(false);
    expect(sim(builtin("playful"), [1], { ...opts, follow: false }).entries("following")).toBe(0);
  });
  it("applyConfig retunes a running engine without resetting its state", () => {
    const engine = new BehaviorEngine(() => 0.5, createDefaultConfig());
    engine.play("sit");
    engine.applyConfig({ sleepChance: 1 });
    expect(engine.state).toBe("sitting");
    expect(engine.config.sleepChance).toBe(1);
  });
  it("default config keeps the original behaviour tuning", () => {
    const d = createDefaultConfig();
    expect(d.sleepChance).toBe(0.45);
    expect(d.turnChancePerSecond).toBe(0);
    expect(d.walkSpeed).toBe(1);
  });
});
