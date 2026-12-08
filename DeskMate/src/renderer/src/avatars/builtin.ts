import { isAnimal } from "../../../shared/appearance";
import type { Appearance } from "../../../shared/appearance";
import type { Avatar } from "./types";
import { createProceduralAnimal } from "./proceduralAnimal";
import { createProceduralChibi } from "./proceduralChibi";

/** Builds whichever built-in character the appearance asks for. */
export function createBuiltinAvatar(appearance: Appearance): Avatar {
  return isAnimal(appearance.character) ? createProceduralAnimal(appearance) : createProceduralChibi(appearance);
}
