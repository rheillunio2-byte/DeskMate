import { describe, expect, it } from "vitest";
import { ACCESSORIES, APPEARANCE_PRESETS, CHARACTERS, defaultAppearance, HAIR_STYLES, isAnimal, mergeAppearance, normalizeAppearance, randomAppearance, supportedAccessories, supportedHairStyles, withCharacter } from "../src/shared/appearance";
import { isManualAnimation, MANUAL_ANIMATIONS } from "../src/shared/animations";
import { defaultSettings, normalizeSettings } from "../src/main/settings";

describe("normalizeAppearance", () => {
  it("returns defaults for junk input", () => {
    expect(normalizeAppearance(null)).toEqual(defaultAppearance);
    expect(normalizeAppearance("x")).toEqual(defaultAppearance);
    expect(normalizeAppearance([1])).toEqual(defaultAppearance);
  });
  it("accepts valid colors and lowercases them", () => {
    expect(normalizeAppearance({ hair: "#AABBCC" }).hair).toBe("#aabbcc");
  });
  it("rejects invalid colors, including CSS injection attempts", () => {
    expect(normalizeAppearance({ hair: "red" }).hair).toBe(defaultAppearance.hair);
    expect(normalizeAppearance({ hair: "#12345" }).hair).toBe(defaultAppearance.hair);
    expect(normalizeAppearance({ hair: "#123456; background:url(x)" }).hair).toBe(defaultAppearance.hair);
    expect(normalizeAppearance({ skin: 5 }).skin).toBe(defaultAppearance.skin);
  });
  it("rejects unknown styles and accessories", () => {
    expect(normalizeAppearance({ hairStyle: "mohawk" }).hairStyle).toBe(defaultAppearance.hairStyle);
    expect(normalizeAppearance({ accessory: "jetpack" }).accessory).toBe("none");
    expect(normalizeAppearance({ hairStyle: "long", accessory: "glasses" }).accessory).toBe("glasses");
  });
  it("validates the ahoge flag", () => {
    expect(normalizeAppearance({ ahoge: false }).ahoge).toBe(false);
    expect(normalizeAppearance({ ahoge: "no" }).ahoge).toBe(true);
  });
});

describe("mergeAppearance", () => {
  it("applies a partial patch and keeps the rest", () => {
    const merged = mergeAppearance(defaultAppearance, { hairStyle: "ponytail" });
    expect(merged.hairStyle).toBe("ponytail");
    expect(merged.hair).toBe(defaultAppearance.hair);
  });
  it("ignores invalid patches", () => {
    expect(mergeAppearance(defaultAppearance, { hairStyle: "nope" })).toEqual(defaultAppearance);
    expect(mergeAppearance(defaultAppearance, 7)).toEqual(defaultAppearance);
  });
});

describe("characters", () => {
  it("defaults to the girl and rejects unknown characters", () => {
    expect(normalizeAppearance({}).character).toBe("girl");
    expect(normalizeAppearance({ character: "dragon" }).character).toBe("girl");
    for (const c of CHARACTERS) expect(normalizeAppearance({ character: c }).character).toBe(c);
  });
  it("animals only keep accessories that fit them", () => {
    expect(normalizeAppearance({ character: "cat", accessory: "cat-ears" }).accessory).toBe("none");
    expect(normalizeAppearance({ character: "dog", accessory: "headphones" }).accessory).toBe("none");
    expect(normalizeAppearance({ character: "dog", accessory: "glasses" }).accessory).toBe("glasses");
    expect((supportedAccessories("cat") as readonly string[]).includes("bow")).toBe(true);
    expect(supportedHairStyles("dog").length).toBe(0);
  });
  it("boys cannot have twin tails but can have spiky hair; girls cannot have spiky hair", () => {
    expect(normalizeAppearance({ character: "boy", hairStyle: "twin-tails" }).hairStyle).toBe("fringe");
    expect(normalizeAppearance({ character: "boy", hairStyle: "spiky" }).hairStyle).toBe("spiky");
    expect(normalizeAppearance({ character: "girl", hairStyle: "spiky" }).hairStyle).toBe("fringe");
  });
  it("switching character applies that character's starter look", () => {
    const cat = mergeAppearance(defaultAppearance, { character: "cat" });
    expect(cat.character).toBe("cat");
    expect(cat.skin).toBe("#f4a259");
    const boy = mergeAppearance(cat, { character: "boy" });
    expect(boy.skin).toBe(defaultAppearance.skin); // animal fur colour is not kept as a skin tone
    expect(boy.hairStyle).toBe("short");
  });
  it("switching between people keeps a chosen skin tone", () => {
    const tanned = { ...defaultAppearance, skin: "#c68e6a" };
    expect(withCharacter(tanned, "boy").skin).toBe("#c68e6a");
  });
  it("a patch that sets the same character does not reset colours", () => {
    const custom = { ...defaultAppearance, hair: "#112233" };
    expect(mergeAppearance(custom, { character: "girl", accent: "#445566" }).hair).toBe("#112233");
  });
  it("isAnimal is true only for cat and dog", () => {
    expect(isAnimal("cat") && isAnimal("dog") && !isAnimal("girl") && !isAnimal("boy")).toBe(true);
  });
});

describe("presets and randomisation", () => {
  it("every preset is valid", () => {
    for (const preset of APPEARANCE_PRESETS) {
      expect(mergeAppearance(defaultAppearance, preset.colors)).toEqual({ ...defaultAppearance, ...preset.colors });
    }
  });
  it("randomAppearance is always valid and varies", () => {
    let n = 7;
    const rng = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const a = randomAppearance(rng);
      expect(normalizeAppearance(a)).toEqual(a);
      expect((HAIR_STYLES as readonly string[]).includes(a.hairStyle)).toBe(true);
      expect((ACCESSORIES as readonly string[]).includes(a.accessory)).toBe(true);
      seen.add(JSON.stringify(a));
    }
    expect(seen.size > 10).toBe(true);
  });
  it("randomAppearance covers every character", () => {
    let n = 99;
    const rng = () => { n = (n * 48271) % 2147483647; return n / 2147483647; };
    const characters = new Set<string>();
    for (let i = 0; i < 80; i++) characters.add(randomAppearance(rng).character);
    expect(characters.size).toBe(4);
  });
});

describe("settings integration", () => {
  it("settings include a validated appearance and autonomy flag", () => {
    expect(defaultSettings.autonomous).toBe(true);
    const s = normalizeSettings({ appearance: { hair: "#ffffff", hairStyle: "bad" }, autonomous: false });
    expect(s.appearance.hair).toBe("#ffffff");
    expect(s.appearance.hairStyle).toBe("fringe");
    expect(s.autonomous).toBe(false);
    expect(normalizeSettings({ autonomous: "yes" }).autonomous).toBe(true);
  });
  it("settings include render style and cursor options with safe defaults", () => {
    expect(defaultSettings.renderStyle).toBe("3d");
    expect(defaultSettings.cursorAwareness).toBe(true);
    expect(defaultSettings.cursorFollow).toBe(true);
    const s = normalizeSettings({ renderStyle: "2d", cursorAwareness: false, cursorFollow: false });
    expect(s.renderStyle).toBe("2d");
    expect(s.cursorAwareness).toBe(false);
    expect(s.cursorFollow).toBe(false);
    expect(normalizeSettings({ renderStyle: "4d" }).renderStyle).toBe("3d");
    expect(normalizeSettings({ cursorFollow: "yes" }).cursorFollow).toBe(true);
  });
});

describe("manual animations", () => {
  it("recognises only known names", () => {
    for (const name of MANUAL_ANIMATIONS) expect(isManualAnimation(name)).toBe(true);
    expect(isManualAnimation("explode")).toBe(false);
    expect(isManualAnimation(5)).toBe(false);
  });
});
