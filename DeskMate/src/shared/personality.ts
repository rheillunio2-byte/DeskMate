// Personalities: five built-in ones plus a custom one defined by five trait sliders. Pure and shared by
// the main process (validation/persistence) and the renderer (behaviour tuning and UI).

export const PERSONALITY_IDS = ["playful", "calm", "mischievous", "curious", "shy", "custom"] as const;
export type PersonalityId = (typeof PERSONALITY_IDS)[number];

export const TRAIT_KEYS = ["playfulness", "activity", "curiosity", "sociability", "energy"] as const;
export type TraitKey = (typeof TRAIT_KEYS)[number];
/** Every trait is a number from 0 (low) to 1 (high). */
export type Traits = Record<TraitKey, number>;

export type PersonalitySetting = { id: PersonalityId; custom: Traits };

export const TRAIT_INFO: Record<TraitKey, { label: string; low: string; high: string }> = {
  playfulness: { label: "Playfulness", low: "Serious", high: "Goofy" },
  activity: { label: "Activity", low: "Stays put", high: "Always moving" },
  curiosity: { label: "Curiosity", low: "Incurious", high: "Nosy" },
  sociability: { label: "Sociability", low: "Aloof", high: "Wants attention" },
  energy: { label: "Energy", low: "Sleepy", high: "Bouncy" }
};

export const BUILTIN_TRAITS: Record<Exclude<PersonalityId, "custom">, Traits> = {
  playful: { playfulness: 0.9, activity: 0.8, curiosity: 0.5, sociability: 0.85, energy: 0.9 },
  calm: { playfulness: 0.25, activity: 0.25, curiosity: 0.35, sociability: 0.4, energy: 0.25 },
  mischievous: { playfulness: 0.8, activity: 0.7, curiosity: 0.7, sociability: 0.6, energy: 0.75 },
  curious: { playfulness: 0.5, activity: 0.6, curiosity: 0.95, sociability: 0.55, energy: 0.6 },
  shy: { playfulness: 0.3, activity: 0.35, curiosity: 0.4, sociability: 0.15, energy: 0.4 }
};

/** Behaviours that cannot be expressed by the five sliders alone. */
export type Quirks = {
  /** Chance per second, while walking, of suddenly turning around. */
  turnChancePerSecond: number;
  /** Extra weights added to what it may do after an idle spell (state name -> weight). */
  extraIdleWeights: Record<string, number>;
};

const NO_QUIRKS: Quirks = { turnChancePerSecond: 0, extraIdleWeights: {} };
export const BUILTIN_QUIRKS: Record<Exclude<PersonalityId, "custom">, Quirks> = {
  playful: NO_QUIRKS,
  calm: NO_QUIRKS,
  // Peeks around, pretends to be startled, and changes direction unexpectedly.
  mischievous: { turnChancePerSecond: 0.2, extraIdleWeights: { startled: 0.08, looking: 0.12 } },
  curious: NO_QUIRKS,
  shy: NO_QUIRKS
};

export const PERSONALITY_INFO: Array<{ id: PersonalityId; name: string; description: string }> = [
  { id: "playful", name: "Playful", description: "Bouncy and friendly. Moves a lot, waves, hops, and often comes over to say hi." },
  { id: "calm", name: "Calm", description: "Slow and gentle. Moves quietly, sits and rests often, and naps for a long time." },
  { id: "mischievous", name: "Mischievous", description: "Full of surprises. Peeks around, makes dramatic little reactions, and changes direction on a whim." },
  { id: "curious", name: "Curious", description: "Always investigating. Looks around constantly and pays close attention to your cursor." },
  { id: "shy", name: "Shy", description: "Cautious and sweet. Keeps its distance, looks away and blushes, and rarely approaches." },
  { id: "custom", name: "Custom", description: "Your own mix. Set the five sliders to design exactly how it behaves." }
];

export const defaultCustomTraits: Traits = { playfulness: 0.5, activity: 0.5, curiosity: 0.5, sociability: 0.5, energy: 0.5 };
export const defaultPersonality: PersonalitySetting = { id: "playful", custom: defaultCustomTraits };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const clamp01 = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, Math.round(v * 100) / 100)) : fallback);

export function normalizeTraits(input: unknown, base: Traits = defaultCustomTraits): Traits {
  const s = isRecord(input) ? input : {};
  return {
    playfulness: clamp01(s.playfulness, base.playfulness),
    activity: clamp01(s.activity, base.activity),
    curiosity: clamp01(s.curiosity, base.curiosity),
    sociability: clamp01(s.sociability, base.sociability),
    energy: clamp01(s.energy, base.energy)
  };
}

export function normalizePersonality(input: unknown): PersonalitySetting {
  const s = isRecord(input) ? input : {};
  const id = (PERSONALITY_IDS as readonly unknown[]).includes(s.id) ? (s.id as PersonalityId) : defaultPersonality.id;
  return { id, custom: normalizeTraits(s.custom) };
}

/** Applies a partial update (a new `id` and/or some `custom` traits) on top of the current setting. */
export function mergePersonality(base: PersonalitySetting, patch: unknown): PersonalitySetting {
  const p = isRecord(patch) ? patch : {};
  return normalizePersonality({
    id: p.id ?? base.id,
    custom: normalizeTraits(p.custom, base.custom)
  });
}

export function resolveTraits(setting: PersonalitySetting): Traits {
  return setting.id === "custom" ? setting.custom : BUILTIN_TRAITS[setting.id];
}

export function resolveQuirks(setting: PersonalitySetting): Quirks {
  return setting.id === "custom" ? NO_QUIRKS : BUILTIN_QUIRKS[setting.id];
}
