// Appearance of the built-in companions. Pure and shared by the main process (validation/persistence)
// and the renderer (rendering/UI). Imported VRM models are shown as authored and ignore this.

export const CHARACTERS = ["girl", "boy", "cat", "dog"] as const;
export type Character = (typeof CHARACTERS)[number];

export const RENDER_STYLES = ["3d", "2d"] as const;
export type RenderStyle = (typeof RENDER_STYLES)[number];

export const HAIR_STYLES = ["fringe", "twin-tails", "long", "ponytail", "short", "spiky"] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const ACCESSORIES = ["none", "cat-ears", "headphones", "glasses", "beret", "bow"] as const;
export type Accessory = (typeof ACCESSORIES)[number];

/**
 * Colour roles are shared by all characters. For people: skin, hair, eyes, outfit, skirt (skirt/shorts), accent.
 * For the cat and dog: `skin` is the fur, `hair` the markings (ears, tail tip, patches), `outfit` the hoodie.
 */
export type Appearance = {
  character: Character;
  skin: string;
  hair: string;
  eyes: string;
  outfit: string;
  skirt: string;
  accent: string;
  hairStyle: HairStyle;
  accessory: Accessory;
  ahoge: boolean;
};

export const defaultAppearance: Appearance = {
  character: "girl",
  skin: "#ffe1d3",
  hair: "#4b3f80",
  eyes: "#7f6fe0",
  outfit: "#a99aff",
  skirt: "#5d50ae",
  accent: "#ff9fc0",
  hairStyle: "fringe",
  accessory: "none",
  ahoge: true
};

export const SKIN_TONES = ["#ffe1d3", "#f7cfb8", "#e8b896", "#c68e6a", "#8d5a3c"] as const;
export const FUR_COLORS = ["#f4a259", "#e6c18f", "#c9c9d6", "#3a3a4a", "#fff0e0", "#b98b5e"] as const;
export const MARKING_COLORS = ["#b9651f", "#8a5a2b", "#6b6b80", "#1f1f2b", "#d9b9a0", "#6e4a2b"] as const;

export const isAnimal = (character: Character): boolean => character === "cat" || character === "dog";

export function supportedHairStyles(character: Character): readonly HairStyle[] {
  if (isAnimal(character)) return [];
  if (character === "boy") return ["fringe", "short", "spiky", "long", "ponytail"];
  return ["fringe", "twin-tails", "long", "ponytail", "short"];
}

export function supportedAccessories(character: Character): readonly Accessory[] {
  return isAnimal(character) ? ["none", "glasses", "beret", "bow"] : ACCESSORIES;
}

export type AppearancePreset = {
  id: string;
  name: string;
  colors: Pick<Appearance, "hair" | "eyes" | "outfit" | "skirt" | "accent">;
};

export const APPEARANCE_PRESETS: AppearancePreset[] = [
  { id: "midnight", name: "Midnight", colors: { hair: "#4b3f80", eyes: "#7f6fe0", outfit: "#a99aff", skirt: "#5d50ae", accent: "#ff9fc0" } },
  { id: "sakura", name: "Sakura", colors: { hair: "#e87aa5", eyes: "#d9477a", outfit: "#ffc9dd", skirt: "#c9507f", accent: "#fff3f8" } },
  { id: "mint", name: "Mint", colors: { hair: "#2f7d6e", eyes: "#2fb5a0", outfit: "#bff0e0", skirt: "#3a9a86", accent: "#ffd47a" } },
  { id: "sunset", name: "Sunset", colors: { hair: "#b8532c", eyes: "#f08a24", outfit: "#ffd2a8", skirt: "#e0603a", accent: "#fff1a8" } },
  { id: "moonlight", name: "Moonlight", colors: { hair: "#dfe6ff", eyes: "#6aa8ff", outfit: "#7f8cff", skirt: "#2d3a8c", accent: "#ffd9f3" } }
];

/** A good-looking starting point for each character, applied when the user switches character. */
export const CHARACTER_STARTERS: Record<Character, Partial<Appearance>> = {
  girl: { hair: "#4b3f80", eyes: "#7f6fe0", outfit: "#a99aff", skirt: "#5d50ae", accent: "#ff9fc0", hairStyle: "fringe", ahoge: true },
  boy: { hair: "#2b3a5c", eyes: "#4f9ae0", outfit: "#6fa8ff", skirt: "#34436b", accent: "#ffd166", hairStyle: "short", ahoge: false },
  cat: { skin: "#f4a259", hair: "#b9651f", eyes: "#4fb286", outfit: "#a99aff", skirt: "#5d50ae", accent: "#ff9fc0" },
  dog: { skin: "#e6c18f", hair: "#8a5a2b", eyes: "#3a2a1a", outfit: "#e0603a", skirt: "#5d50ae", accent: "#ffe27a" }
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const color = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback);
const choice = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

/** Validates untrusted input (settings file or IPC payload) into a complete, safe, self-consistent Appearance. */
export function normalizeAppearance(input: unknown): Appearance {
  const s = isRecord(input) ? input : {};
  const d = defaultAppearance;
  const character = choice(s.character, CHARACTERS, d.character);
  const hairStyle = choice(s.hairStyle, supportedHairStyles(character), d.hairStyle);
  const accessory = choice(s.accessory, supportedAccessories(character), "none");
  return {
    character,
    skin: color(s.skin, d.skin),
    hair: color(s.hair, d.hair),
    eyes: color(s.eyes, d.eyes),
    outfit: color(s.outfit, d.outfit),
    skirt: color(s.skirt, d.skirt),
    accent: color(s.accent, d.accent),
    hairStyle: isAnimal(character) ? d.hairStyle : hairStyle,
    accessory,
    ahoge: typeof s.ahoge === "boolean" ? s.ahoge : d.ahoge
  };
}

/** Applies a partial update on top of an existing appearance, validating the result. */
export function mergeAppearance(base: Appearance, patch: unknown): Appearance {
  const p = isRecord(patch) ? patch : {};
  // Changing character resets to that character's starter look, then applies any other fields in the patch.
  if (typeof p.character === "string" && p.character !== base.character && (CHARACTERS as readonly string[]).includes(p.character)) {
    const { character: _ignored, ...rest } = p;
    void _ignored;
    return normalizeAppearance({ ...withCharacter(base, p.character as Character), ...rest });
  }
  return normalizeAppearance({ ...base, ...p });
}

/** Switches character, applying its starter palette. People keep a chosen skin tone; animals get fur colours. */
export function withCharacter(base: Appearance, character: Character): Appearance {
  const humanSkin = (SKIN_TONES as readonly string[]).includes(base.skin) ? base.skin : defaultAppearance.skin;
  return normalizeAppearance({
    ...base,
    ...CHARACTER_STARTERS[character],
    ...(isAnimal(character) ? {} : { skin: humanSkin }),
    character
  });
}

/** Picks a pleasant random look. `rng` must return values in [0, 1). */
export function randomAppearance(rng: () => number): Appearance {
  const pick = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const character = pick(CHARACTERS);
  const base = withCharacter(defaultAppearance, character);
  const preset = pick(APPEARANCE_PRESETS);
  const styles = supportedHairStyles(character);
  return normalizeAppearance(
    isAnimal(character)
      ? { ...base, skin: pick(FUR_COLORS), hair: pick(MARKING_COLORS), outfit: preset.colors.outfit, accent: preset.colors.accent, eyes: preset.colors.eyes, accessory: pick(supportedAccessories(character)) }
      : {
          ...base, ...preset.colors, skin: pick(SKIN_TONES), hairStyle: styles.length ? pick(styles) : base.hairStyle,
          accessory: pick(supportedAccessories(character)), ahoge: rng() < 0.5
        }
  );
}
