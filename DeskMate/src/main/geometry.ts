// Pure display/window geometry helpers. No Electron imports so they can be unit tested
// with simulated display data (multi-monitor, negative coordinates, etc.).

export type Rect = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

/** Keeps at least `minVisible` px of a window of `size` inside `area` while dragging. */
export function clampPosition(position: Point, size: Size, area: Rect, minVisible = 80): Point {
  const minX = area.x - size.width + minVisible;
  const maxX = area.x + area.width - minVisible;
  const minY = area.y - size.height + minVisible;
  const maxY = area.y + area.height - minVisible;
  return {
    x: Math.round(Math.min(maxX, Math.max(minX, position.x))),
    y: Math.round(Math.min(maxY, Math.max(minY, position.y)))
  };
}

function overlapSize(a: Rect, b: Rect): { w: number; h: number } {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return { w, h };
}

/** True when the rect has at least `minVisible` px of overlap (both axes) with any work area. */
export function isReachable(rect: Rect, areas: Rect[], minVisible = 80): boolean {
  return areas.some((area) => {
    const { w, h } = overlapSize(rect, area);
    return w >= minVisible && h >= minVisible;
  });
}

/**
 * Returns a position at which the window is reachable. If the current position is already reachable it is
 * returned unchanged. Otherwise (e.g. a monitor was unplugged) the window is moved fully inside the first
 * area, which callers should pass as the primary display's work area.
 */
export function ensureReachable(rect: Rect, areas: Rect[], minVisible = 80): Point {
  if (areas.length === 0 || isReachable(rect, areas, minVisible)) return { x: rect.x, y: rect.y };
  const area = areas[0];
  const x = Math.min(area.x + area.width - rect.width, Math.max(area.x, rect.x));
  const y = Math.min(area.y + area.height - rect.height, Math.max(area.y, rect.y));
  return { x: Math.round(x), y: Math.round(y) };
}

const clampInto = (value: number, min: number, max: number) => (max < min ? min : Math.min(max, Math.max(min, value)));

/**
 * Moves a window so it lies fully inside one display's work area. Unlike `ensureReachable`, a window that
 * is merely "partly visible" is pulled back in, so the companion can never be restored half off-screen.
 * The area with the largest overlap is used (the first area, i.e. the primary display, when none overlap).
 */
export function keepInside(rect: Rect, areas: Rect[]): Point {
  if (areas.length === 0) return { x: Math.round(rect.x), y: Math.round(rect.y) };
  let best = areas[0];
  let bestScore = -1;
  for (const area of areas) {
    const { w, h } = overlapSize(rect, area);
    const score = Math.max(0, w) * Math.max(0, h);
    if (score > bestScore) {
      best = area;
      bestScore = score;
    }
  }
  return {
    x: Math.round(clampInto(rect.x, best.x, best.x + best.width - rect.width)),
    y: Math.round(clampInto(rect.y, best.y, best.y + best.height - rect.height))
  };
}
