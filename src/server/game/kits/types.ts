export interface UseInfo {
  player: Player;
  character: Model;
  root: BasePart;
  aim: Vector3;
}

// return false = didn't go off, no cooldown.
// return a number = use that cooldown instead of the normal one
export type AbilityFn = (info: UseInfo) => boolean | number | void;

export function stillUp(info: UseInfo) {
  const humanoid = info.character.FindFirstChildOfClass("Humanoid");
  return info.player.Character === info.character && humanoid !== undefined && humanoid.Health > 0;
}
