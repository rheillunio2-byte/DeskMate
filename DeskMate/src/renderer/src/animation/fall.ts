// Gravity for the companion's window. Pure physics so it can be unit tested: the renderer asks main how far
// the window is above the floor (bottom of the work area), then steps this each frame and moves the window.

export type FallState = {
  /** Current downward speed in px/s. */
  velocity: number;
  /** Pixels still to fall before reaching the floor. */
  remaining: number;
};

export type FallStep = {
  /** Pixels to move down this frame (never more than `remaining`). */
  dy: number;
  landed: boolean;
  /** Speed at the moment of landing (px/s); 0 until landed. */
  impact: number;
};

export const GRAVITY = 2200; // px/s^2: a brisk but readable fall
export const MAX_FALL_SPEED = 1800; // px/s terminal velocity
export const HARD_LANDING = 700; // px/s and above: "whoa!"
export const SOFT_LANDING = 300; // px/s and above: a little hop

export function startFall(gap: number): FallState | null {
  return gap > 2 ? { velocity: 0, remaining: gap } : null; // closer than 2px counts as standing on the floor
}

/** Advances the fall by `dt` seconds, mutating `state`. */
export function stepFall(state: FallState, dt: number): FallStep {
  const step = Math.min(Math.max(dt, 0), 0.1); // a stalled frame must not teleport the window
  state.velocity = Math.min(MAX_FALL_SPEED, state.velocity + GRAVITY * step);
  const dy = Math.min(state.velocity * step, state.remaining);
  state.remaining -= dy;
  const landed = state.remaining <= 0.01;
  return { dy, landed, impact: landed ? state.velocity : 0 };
}

export type Landing = "hard" | "soft" | "gentle";
export function classifyLanding(impact: number): Landing {
  if (impact >= HARD_LANDING) return "hard";
  if (impact >= SOFT_LANDING) return "soft";
  return "gentle";
}
