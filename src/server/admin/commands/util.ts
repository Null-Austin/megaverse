import type { CommandOptionSpec } from "./types";

export const whoOption: CommandOptionSpec = { type: "players", label: "Target Players", choices: [], required: true };

// text boxes send strings, and "nan" is a number apparently
export function num(raw: unknown, fallback: number, min: number, max: number) {
  const n = tonumber(raw);
  return n !== undefined && n === n ? math.clamp(n, min, max) : fallback;
}

export function rootOf(player: Player) {
  return player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
}
