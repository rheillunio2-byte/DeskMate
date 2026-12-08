import { describe, expect, it } from "vitest";
import { clampPosition, ensureReachable, isReachable, keepInside } from "../src/main/geometry";
import type { Rect } from "../src/main/geometry";

const size = { width: 280, height: 280 };
const primary: Rect = { x: 0, y: 0, width: 1920, height: 1040 };
const left: Rect = { x: -1280, y: 0, width: 1280, height: 1024 }; // monitor with negative coordinates

describe("clampPosition", () => {
  it("leaves in-bounds positions unchanged", () => {
    expect(clampPosition({ x: 500, y: 400 }, size, primary)).toEqual({ x: 500, y: 400 });
  });
  it("keeps at least 80px visible past the right/bottom edge", () => {
    expect(clampPosition({ x: 5000, y: 5000 }, size, primary)).toEqual({ x: 1840, y: 960 });
  });
  it("keeps at least 80px visible past the left/top edge", () => {
    expect(clampPosition({ x: -5000, y: -5000 }, size, primary)).toEqual({ x: -200, y: -200 });
  });
  it("works on a monitor with negative origin", () => {
    expect(clampPosition({ x: -9000, y: 10 }, size, left).x).toBe(-1480);
  });
});

describe("ensureReachable", () => {
  it("keeps a reachable window where it is", () => {
    expect(ensureReachable({ x: 100, y: 100, ...size }, [primary, left])).toEqual({ x: 100, y: 100 });
  });
  it("keeps a window on a secondary (negative) monitor", () => {
    expect(ensureReachable({ x: -900, y: 100, ...size }, [primary, left])).toEqual({ x: -900, y: 100 });
  });
  it("moves a window back onto the primary display after its monitor is unplugged", () => {
    const result = ensureReachable({ x: -900, y: 100, ...size }, [primary]);
    expect(isReachable({ ...result, ...size }, [primary])).toBe(true);
    expect(result.x).toBe(0);
  });
  it("recovers a window stranded far off-screen", () => {
    const result = ensureReachable({ x: 9000, y: 9000, ...size }, [primary]);
    expect(result).toEqual({ x: 1640, y: 760 });
  });
  it("does nothing when no display information is available", () => {
    expect(ensureReachable({ x: 5, y: 5, ...size }, [])).toEqual({ x: 5, y: 5 });
  });
});

describe("keepInside", () => {
  it("leaves a fully visible window alone", () => {
    expect(keepInside({ x: 300, y: 200, ...size }, [primary])).toEqual({ x: 300, y: 200 });
  });
  it("pulls back a window that is mostly off the right/bottom edge (the old 'still reachable' case)", () => {
    const stranded = { x: 1840, y: 960, ...size }; // 80px visible: old code accepted this
    expect(isReachable(stranded, [primary])).toBe(true);
    expect(keepInside(stranded, [primary])).toEqual({ x: 1640, y: 760 });
  });
  it("pulls back a window hanging off the top/left", () => {
    expect(keepInside({ x: -200, y: -200, ...size }, [primary])).toEqual({ x: 0, y: 0 });
  });
  it("keeps a window on a secondary monitor with negative coordinates", () => {
    expect(keepInside({ x: -900, y: 100, ...size }, [primary, left])).toEqual({ x: -900, y: 100 });
  });
  it("snaps to the monitor it overlaps most", () => {
    const result = keepInside({ x: -150, y: 100, ...size }, [primary, left]); // 150px on left monitor, 130px on primary
    expect(result).toEqual({ x: -280, y: 100 });
  });
  it("falls back to the primary display after a monitor is unplugged", () => {
    expect(keepInside({ x: -900, y: 100, ...size }, [primary])).toEqual({ x: 0, y: 100 });
  });
  it("recovers a window stranded far away", () => {
    expect(keepInside({ x: 9000, y: 9000, ...size }, [primary])).toEqual({ x: 1640, y: 760 });
  });
  it("copes with no displays", () => {
    expect(keepInside({ x: 5.4, y: 5.6, ...size }, [])).toEqual({ x: 5, y: 6 });
  });
});
