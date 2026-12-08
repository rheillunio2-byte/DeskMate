import { describe, expect, it } from "vitest";
import { clampScale, defaultSettings, normalizeSettings, SCALE_MAX, SCALE_MIN } from "../src/main/settings";

describe("normalizeSettings (real implementation)", () => {
  it("uses defaults for missing values", () => {
    expect(normalizeSettings({})).toEqual(defaultSettings);
  });
  it("uses defaults for non-object input (corrupted file)", () => {
    expect(normalizeSettings(null)).toEqual(defaultSettings);
    expect(normalizeSettings("garbage")).toEqual(defaultSettings);
    expect(normalizeSettings([1, 2, 3])).toEqual(defaultSettings);
  });
  it("preserves valid values", () => {
    const result = normalizeSettings({ paused: true, companionVisible: false, clickThrough: true });
    expect(result.paused).toBe(true);
    expect(result.companionVisible).toBe(false);
    expect(result.clickThrough).toBe(true);
  });
  it("rejects wrongly typed values instead of passing them through", () => {
    const result = normalizeSettings({ paused: "yes", companionVisible: 1, clickThrough: null });
    expect(result.paused).toBe(defaultSettings.paused);
    expect(result.companionVisible).toBe(defaultSettings.companionVisible);
    expect(result.clickThrough).toBe(defaultSettings.clickThrough);
  });
  it("clamps scale and rejects non-finite scale", () => {
    expect(normalizeSettings({ scale: 5 }).scale).toBe(SCALE_MAX);
    expect(normalizeSettings({ scale: 0.1 }).scale).toBe(SCALE_MIN);
    expect(normalizeSettings({ scale: Number.NaN }).scale).toBe(1);
    expect(clampScale("2")).toBe(1);
    expect(clampScale(0.737)).toBe(0.74);
    expect(clampScale(0.337)).toBe(SCALE_MIN);
    expect(SCALE_MIN).toBe(0.4);
    expect(SCALE_MAX).toBe(2);
  });
  it("accepts a valid position (including negative multi-monitor coordinates) and rounds it", () => {
    expect(normalizeSettings({ position: { x: -1200.4, y: 33.6 } }).position).toEqual({ x: -1200, y: 34 });
  });
  it("drops invalid positions", () => {
    expect(normalizeSettings({ position: { x: "1", y: 2 } }).position).toBeNull();
    expect(normalizeSettings({ position: { x: Infinity, y: 2 } }).position).toBeNull();
    expect(normalizeSettings({ position: 5 }).position).toBeNull();
  });
});

describe("general settings", () => {
  it("first run is not onboarded, does not launch at login, and shows settings on launch", () => {
    expect(defaultSettings.onboardingDone).toBe(false);
    expect(defaultSettings.launchAtLogin).toBe(false);
    expect(defaultSettings.showSettingsOnLaunch).toBe(true);
  });
  it("validates the general flags", () => {
    const s = normalizeSettings({ onboardingDone: true, launchAtLogin: true, showSettingsOnLaunch: false });
    expect(s.onboardingDone).toBe(true);
    expect(s.launchAtLogin).toBe(true);
    expect(s.showSettingsOnLaunch).toBe(false);
    const junk = normalizeSettings({ onboardingDone: "yes", launchAtLogin: 1, showSettingsOnLaunch: null });
    expect(junk.onboardingDone).toBe(false);
    expect(junk.launchAtLogin).toBe(false);
    expect(junk.showSettingsOnLaunch).toBe(true);
  });
  it("an old settings file without the new keys loads with safe defaults and keeps its other values", () => {
    const old = normalizeSettings({ scale: 1.5, renderStyle: "2d", personality: { id: "calm" } });
    expect(old.scale).toBe(1.5);
    expect(old.renderStyle).toBe("2d");
    expect(old.personality.id).toBe("calm");
    expect(old.onboardingDone).toBe(false);
  });
});

