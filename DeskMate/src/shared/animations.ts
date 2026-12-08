// Names of animations that can be triggered manually. Shared by main (validation), renderer and tests.
export const MANUAL_ANIMATIONS = ["wave", "jump", "stretch", "sit", "sleep", "look", "startled", "shy", "walk", "follow"] as const;
export type ManualAnimation = (typeof MANUAL_ANIMATIONS)[number];

export function isManualAnimation(value: unknown): value is ManualAnimation {
  return typeof value === "string" && (MANUAL_ANIMATIONS as readonly string[]).includes(value);
}
