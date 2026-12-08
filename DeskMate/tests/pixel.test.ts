import { describe, expect, it } from "vitest";
import { isPixelDetail, pixelPlan, PIXEL_DETAILS } from "../src/shared/pixel";
import { defaultSettings, normalizeSettings } from "../src/main/settings";

describe("pixelPlan", () => {
  it("uses whole, square pixels that are never smaller than 2px", () => {
    for (const detail of PIXEL_DETAILS) {
      for (const side of [60, 80, 120, 200, 320, 400, 640]) {
        const plan = pixelPlan(side, detail);
        expect(Number.isInteger(plan.pixel)).toBe(true);
        expect(plan.pixel >= 2).toBe(true);
        expect(plan.buffer * plan.pixel <= side).toBe(true);
        expect(plan.buffer >= 1).toBe(true);
      }
    }
  });
  it("gives chunkier pixels for chunkier detail at the same size", () => {
    expect(pixelPlan(200, "chunky").pixel > pixelPlan(200, "fine").pixel).toBe(true);
    expect(pixelPlan(200, "chunky").buffer < pixelPlan(200, "fine").buffer).toBe(true);
  });
  it("keeps roughly the same pixel resolution when the window is resized", () => {
    const small = pixelPlan(200, "medium").buffer;
    const large = pixelPlan(400, "medium").buffer;
    expect(Math.abs(small - large) <= 8).toBe(true);
  });
  it("matches the documented example", () => {
    expect(pixelPlan(200, "medium")).toEqual({ pixel: 3, buffer: 66 });
  });
  it("handles degenerate sizes", () => {
    expect(pixelPlan(0, "medium").buffer >= 1).toBe(true);
    expect(pixelPlan(-5, "fine").pixel >= 2).toBe(true);
  });
  it("validates detail values", () => {
    expect(isPixelDetail("medium")).toBe(true);
    expect(isPixelDetail("huge")).toBe(false);
    expect(isPixelDetail(3)).toBe(false);
  });
  it("settings carry a validated pixel detail", () => {
    expect(defaultSettings.pixelDetail).toBe("medium");
    expect(normalizeSettings({ pixelDetail: "chunky" }).pixelDetail).toBe("chunky");
    expect(normalizeSettings({ pixelDetail: "x" }).pixelDetail).toBe("medium");
  });
});
