import { Workspace } from "@rbxts/services";
import { hasStatus } from "shared/game/status";
import { addStatus } from "./status";
import { banner, effects, fighters, humanoidOf, isAlive, killerPlayer, playSound, rootOf, survivors } from "./state";

export function damage(target: Player, amount: number) {
  const character = target.Character;
  const humanoid = humanoidOf(target);
  if (!character || !humanoid || !isAlive(target)) return false;
  if (hasStatus(character, "Invincible") || character.GetAttribute("God") === true) return false;

  // bacon holding the token out drops it if he gets hit
  character.SetAttribute("Interrupted", Workspace.GetServerTimeNow());

  humanoid.TakeDamage(amount);
  const root = rootOf(target);
  if (root) playSound(root, "rbxasset://sounds/swordslash.wav", 0.5, 0.8);
  return true;
}

export function push(target: Player, velocity: Vector3) {
  effects.FireClient(target, "push", velocity);
}

export function flatten(v: Vector3): Vector3 {
  const flat = new Vector3(v.X, 0, v.Z);
  return flat.Magnitude > 0.01 ? flat.Unit : new Vector3(0, 0, -1);
}

function clearShot(from: Vector3, to: Vector3): boolean {
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  const ignore: Instance[] = [];
  for (const [player] of fighters) {
    if (player.Character) ignore.push(player.Character);
  }
  const stuff = Workspace.FindFirstChild("RoundStuff");
  if (stuff) ignore.push(stuff);
  params.FilterDescendantsInstances = ignore;
  return Workspace.Raycast(from, to.sub(from), params) === undefined;
}

// closest target in front of `from`, used by every melee
export function meleeTarget(from: BasePart, aim: Vector3, targets: Player[], range: number, width = 0.35) {
  let best: Player | undefined;
  let bestDist = range;
  for (const target of targets) {
    const root = rootOf(target);
    if (!root) continue;
    const offset = root.Position.sub(from.Position);
    const dist = offset.Magnitude;
    if (dist > bestDist) continue;
    if (dist > 3 && flatten(offset).Dot(flatten(aim)) < width) continue;
    if (!clearShot(from.Position, root.Position)) continue;
    best = target;
    bestDist = dist;
  }
  return best;
}

// --- crashout ---
// two different survivors debuffing the killer at once and they lose it
const recentDebuffs = new Map<Player, number>();
let crashoutReady = 0;

export function resetCrashout() {
  recentDebuffs.clear();
  crashoutReady = 0;
}

export function debuffKiller(source: Player, apply: (killer: Player, character: Model) => void) {
  const killer = killerPlayer();
  const character = killer?.Character;
  if (!killer || !character || hasStatus(character, "Invincible")) return;

  apply(killer, character);

  const now = os.clock();
  recentDebuffs.set(source, now);
  let count = 0;
  for (const [, at] of recentDebuffs) {
    if (now - at < 3) count++;
  }
  if (count < 2 || now < crashoutReady || survivors().size() < 2) return;

  crashoutReady = now + 60;
  recentDebuffs.clear();
  crashout();
}

export function crashout() {
  const killer = killerPlayer();
  const character = killer?.Character;
  if (!killer || !character) return;
  addStatus(character, "Rooted", 2);
  addStatus(character, "Invincible", 20);
  banner("CRASHOUT");

  const root = rootOf(killer);
  if (root) playSound(root, "rbxasset://sounds/electronicpingshort.wav", 1, 0.3);

  task.delay(2, () => {
    if (killer.Character !== character) return;
    for (const name of ["Stun", "Ragdoll", "Slow"]) character.SetAttribute(`Fx_${name}`, undefined);
    addStatus(character, "Speed", 18);
    addStatus(character, "Strength", 18);
  });
}
