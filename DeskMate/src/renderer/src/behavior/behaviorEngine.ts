// Pure, deterministic behaviour state machine for the companion. No Three.js, React or Electron.
// Randomness is injected so behaviour is fully testable.
import type { ManualAnimation } from "../../../shared/animations";

export type BehaviorState =
  | "idle" | "walking" | "looking" | "waving" | "stretching" | "sitting"
  | "sleeping" | "jumping" | "startled" | "shy" | "following" | "falling" | "dragged" | "paused";

export type BehaviorConfig = {
  /** When false the companion only does things when poked or told to (manual play). */
  autonomous: boolean;
  /** Whether the companion may walk over to the cursor (also required for manual "follow"). */
  follow: boolean;
  durations: Record<BehaviorState, [number, number]>;
  /** Seconds before a state may be chosen autonomously again after it starts. */
  cooldowns: Partial<Record<BehaviorState, number>>;
  /** Relative weights for what to do after an idle spell. */
  idleWeights: Partial<Record<BehaviorState, number>>;
  /** Relative weights for how it reacts when clicked. */
  pokeWeights: Partial<Record<BehaviorState, number>>;
  /** Chance (0..1) that a sit ends in a nap rather than getting up. */
  sleepChance: number;
  /** Chance per second, while walking, of suddenly turning around. */
  turnChancePerSecond: number;
  /** Walking speed multiplier (read by the renderer). */
  walkSpeed: number;
  /** How strongly it looks toward the cursor (read by the renderer). */
  gazeScale: number;
};

export function createDefaultConfig(): BehaviorConfig {
  return {
    autonomous: true,
    follow: true,
    durations: {
      idle: [2.5, 5], walking: [3, 7], looking: [2.5, 4.5], waving: [1.8, 1.8], stretching: [2.8, 2.8],
      sitting: [6, 12], sleeping: [12, 22], jumping: [1.1, 1.1], startled: [1.0, 1.0], shy: [2.0, 2.0],
      following: [10, 16], falling: [0, 0], dragged: [0, 0], paused: [0, 0]
    },
    cooldowns: { waving: 15, stretching: 25, sitting: 30, jumping: 20, shy: 20, following: 40 },
    idleWeights: { walking: 0.35, looking: 0.2, waving: 0.1, stretching: 0.1, sitting: 0.1, jumping: 0.05, following: 0.15, idle: 0.1 },
    pokeWeights: { waving: 0.4, jumping: 0.3, shy: 0.2, startled: 0.1 },
    sleepChance: 0.45,
    turnChancePerSecond: 0,
    walkSpeed: 1,
    gazeScale: 1
  };
}

const MANUAL_STATE: Record<ManualAnimation, BehaviorState> = {
  wave: "waving", jump: "jumping", stretch: "stretching", sit: "sitting", sleep: "sleeping",
  look: "looking", startled: "startled", shy: "shy", walk: "walking", follow: "following"
};

/** Within this many px of the cursor the companion has "arrived". */
export const ARRIVE_DISTANCE = 130;
/** The cursor must be at least this far away before it is worth walking over. */
export const FOLLOW_MIN_DISTANCE = 260;

export function pickWeighted<T extends string>(entries: Array<[T, number]>, rng: () => number): T | null {
  const total = entries.reduce((sum, [, w]) => sum + Math.max(0, w), 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const [key, weight] of entries) {
    r -= Math.max(0, weight);
    if (r < 0) return key;
  }
  return entries[entries.length - 1][0];
}

export type BehaviorInput = {
  paused: boolean;
  dragging: boolean;
  /** The window is dropping toward the floor (gravity). */
  falling?: boolean;
  /** Distance in px from the companion to the cursor, or null when unknown/disabled. */
  cursorDistance?: number | null;
};

export class BehaviorEngine {
  state: BehaviorState = "idle";
  stateTime = 0;
  duration: number;
  direction: 1 | -1 = 1;
  private cooldowns: Partial<Record<BehaviorState, number>> = {};
  private pokeCooldown = 0;
  private cursorDistance: number | null = null;

  constructor(private readonly rng: () => number, readonly config: BehaviorConfig = createDefaultConfig()) {
    this.duration = this.rollDuration("idle");
  }

  get moving(): boolean {
    return this.state === "walking";
  }

  get following(): boolean {
    return this.state === "following";
  }

  /** Merges new tuning (e.g. a different personality) without resetting the current state. */
  applyConfig(patch: Partial<BehaviorConfig>): void {
    Object.assign(this.config, patch);
  }

  /** Turns around, e.g. when the companion reaches the edge of its walking area. */
  reverse(): void {
    this.direction = this.direction === 1 ? -1 : 1;
  }

  private rollDuration(state: BehaviorState): number {
    const [min, max] = this.config.durations[state];
    return min + (max - min) * this.rng();
  }

  private enter(state: BehaviorState): void {
    this.state = state;
    this.stateTime = 0;
    this.duration = this.rollDuration(state);
    const cooldown = this.config.cooldowns[state];
    if (cooldown) this.cooldowns[state] = cooldown;
    if (state === "walking") this.direction = this.rng() < 0.5 ? -1 : 1;
  }

  private ready(state: BehaviorState): boolean {
    return (this.cooldowns[state] ?? 0) <= 0;
  }

  /** Advances the machine. Dragging beats paused beats autonomous behaviour. */
  update(dt: number, input: BehaviorInput): BehaviorState {
    for (const key of Object.keys(this.cooldowns) as BehaviorState[]) {
      this.cooldowns[key] = (this.cooldowns[key] ?? 0) - dt;
    }
    this.pokeCooldown -= dt;
    this.cursorDistance = input.cursorDistance ?? null;

    if (input.dragging) {
      if (this.state !== "dragged") this.enter("dragged");
      this.stateTime += dt;
      return this.state;
    }
    if (this.state === "dragged") {
      // Put down: sometimes a happy hop, otherwise just carry on.
      this.enter(this.rng() < 0.5 ? "jumping" : "idle");
      return this.state;
    }
    if (input.falling && !input.paused) {
      if (this.state !== "falling") this.enter("falling");
      this.stateTime += dt;
      return this.state;
    }
    if (this.state === "falling") this.enter("idle"); // gravity stopped without a landing report: carry on
    if (input.paused) {
      if (this.state !== "paused") this.enter("paused");
      this.stateTime += dt;
      return this.state;
    }
    if (this.state === "paused") {
      this.enter("idle");
      return this.state;
    }

    this.stateTime += dt;
    if (this.state === "following") {
      if (this.cursorDistance === null || !this.config.follow) this.enter("idle");
      else if (this.cursorDistance <= ARRIVE_DISTANCE) this.enter(this.rng() < 0.6 ? "waving" : "idle"); // arrived: say hi
      else if (this.stateTime >= this.duration) this.enter("idle"); // gave up
      return this.state;
    }
    if (this.state === "walking" && this.config.turnChancePerSecond > 0 && this.rng() < this.config.turnChancePerSecond * dt) {
      this.reverse(); // a whim: change direction unexpectedly
    }
    if (this.stateTime >= this.duration) this.next();
    return this.state;
  }

  private canFollow(): boolean {
    return this.config.follow && this.cursorDistance !== null && this.cursorDistance > FOLLOW_MIN_DISTANCE;
  }

  private next(): void {
    const { autonomous } = this.config;
    // Without autonomy, anything started manually just returns to idle (a sleeper wakes up via a stretch first).
    if (!autonomous && this.state !== "sleeping") {
      this.enter("idle");
      return;
    }
    switch (this.state) {
      case "idle": {
        const entries = (Object.entries(this.config.idleWeights) as Array<[BehaviorState, number]>)
          .filter(([state]) => state === "idle" || (state === "following" ? this.canFollow() && this.ready(state) : this.ready(state)));
        this.enter(pickWeighted(entries, this.rng) ?? "idle");
        return;
      }
      case "walking":
        this.enter(pickWeighted<BehaviorState>([
          ["idle", 0.5], ["looking", 0.25],
          ["sitting", this.ready("sitting") ? 0.15 : 0], ["waving", this.ready("waving") ? 0.1 : 0]
        ], this.rng) ?? "idle");
        return;
      case "looking":
        this.enter(this.rng() < 0.6 ? "idle" : "walking");
        return;
      case "sitting":
        this.enter(this.rng() < this.config.sleepChance ? "sleeping" : "idle");
        return;
      case "sleeping":
        this.enter("stretching"); // wake up with a stretch
        return;
      default:
        this.enter(this.rng() < 0.7 ? "idle" : "walking");
    }
  }

  /**
   * Call when a fall ends. A hard landing startles it, a medium one makes it hop, a soft one is ignored.
   * Does nothing unless it is currently falling.
   */
  land(impact: number): void {
    if (this.state !== "falling") return;
    this.enter(impact >= 700 ? "startled" : impact >= 300 ? "jumping" : "idle");
  }

  /** The user clicked the companion. Returns whether it reacted. */
  poke(): boolean {
    if (this.state === "dragged" || this.state === "falling" || this.state === "paused" || this.pokeCooldown > 0) return false;
    this.pokeCooldown = 0.5;
    if (this.state === "sleeping") {
      this.enter("startled");
      return true;
    }
    const reaction = pickWeighted<BehaviorState>(
      Object.entries(this.config.pokeWeights) as Array<[BehaviorState, number]>, this.rng
    ) ?? "waving";
    this.enter(reaction);
    return true;
  }

  /** Plays an animation on request (UI buttons). Ignored while dragged or paused. */
  play(name: ManualAnimation): boolean {
    if (this.state === "dragged" || this.state === "falling" || this.state === "paused") return false;
    if (name === "follow" && !(this.config.follow && this.cursorDistance !== null && this.cursorDistance > ARRIVE_DISTANCE)) return false;
    this.enter(MANUAL_STATE[name]);
    return true;
  }
}
