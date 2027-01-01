import { Workspace } from "@rbxts/services";

// statuses live as attributes on the character so both sides can read them
export type StatusName =
  | "Stun"
  | "Ragdoll"
  | "Slow"
  | "Speed"
  | "Helpless"
  | "Invincible"
  | "Strength"
  | "Invis"
  | "Rooted"
  | "Weakness";

export function statusLeft(character: Instance, name: StatusName): number {
  const ends = character.GetAttribute(`Fx_${name}`);
  if (!typeIs(ends, "number")) return 0;
  return math.max(0, ends - Workspace.GetServerTimeNow());
}

export function hasStatus(character: Instance, name: StatusName) {
  return statusLeft(character, name) > 0;
}

export function speedMultiplier(character: Instance): number {
  if (hasStatus(character, "Stun") || hasStatus(character, "Ragdoll") || hasStatus(character, "Rooted")) return 0;

  // set by the admin speed command
  let mult = (character.GetAttribute("AdminSpeed") as number | undefined) ?? 1;
  if (hasStatus(character, "Slow")) {
    mult *= (character.GetAttribute("SlowTo") as number | undefined) ?? 0.6;
  }
  if (hasStatus(character, "Speed")) mult *= 1.3;
  return mult;
}
