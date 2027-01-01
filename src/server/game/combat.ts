import { allowTeleport } from "../anticheat/engine";
import { Debris, Players, Workspace } from "@rbxts/services";
import { attackBox, SLAM, touches } from "shared/game/hitbox";
import { showAttack } from "./debug";
import { hasStatus } from "shared/game/status";
import { addStatus } from "./status";
import { banner, effects, fighters, humanoidOf, isAlive, killerPlayer, playSound, rootOf, survivors } from "./state";

export function damage(target: Player, amount: number) {
  const character = target.Character;
  const humanoid = humanoidOf(target);
  if (!character || !humanoid || !isAlive(target)) return false;
  if (hasStatus(character, "Invincible") || character.GetAttribute("God") === true) return false;

  if (character.GetAttribute("Blocking") === true) {
    amount *= 0.25;
  }

  // bacon holding the token out drops it if he gets hit
  character.SetAttribute("Interrupted", Workspace.GetServerTimeNow());

  const weakness = hasStatus(character, "Weakness");
  humanoid.TakeDamage(weakness ? amount * 1.5 : amount);
  const root = rootOf(target);
  if (root) {
    playSound(root, "rbxasset://sounds/swordslash.wav", 0.5, 0.8);
    for (let i = 0; i < 3; i++) {
      const drop = new Instance("Part");
      drop.Name = "BloodTrail";
      drop.Shape = Enum.PartType.Ball;
      drop.Size = new Vector3(0.35, 0.35, 0.35);
      drop.Color = Color3.fromRGB(130, 20, 20);
      drop.Material = Enum.Material.SmoothPlastic;
      drop.Anchored = true;
      drop.CanCollide = false;
      drop.CanQuery = false;
      drop.Position = root.Position.add(new Vector3(math.random(-2, 2) / 10, -2.5, math.random(-2, 2) / 10));
      drop.Parent = Workspace;
      Debris.AddItem(drop, 12);
    }
  }
  return true;
}

export function push(target: Player, velocity: Vector3) {
  allowTeleport(target, 1.5);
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

// closest target inside the box in front of `from`, used by every melee
export function meleeTarget(from: BasePart, aim: Vector3, targets: Player[], range: number, width: number) {
  const [box, size] = attackBox(from.Position, aim, range, width);
  let best: Player | undefined;
  let bestDist = math.huge;
  for (const target of targets) {
    const root = rootOf(target);
    if (!root || !touches(box, size, root.Position)) continue;
    if (!clearShot(from.Position, root.Position)) continue;
    const dist = root.Position.sub(from.Position).Magnitude;
    if (dist >= bestDist) continue;
    best = target;
    bestDist = dist;
  }
  report(from, box, size, best !== undefined);
  return best;
}

// everyone around you, for the ground slam
export function slamTargets(from: BasePart, targets: Player[]) {
  const box = new CFrame(from.Position);
  const found = targets.filter((target) => {
    const root = rootOf(target);
    return root !== undefined && touches(box, SLAM, root.Position) && clearShot(from.Position, root.Position);
  });
  report(from, box, SLAM, found.size() > 0);
  return found;
}

function report(from: BasePart, box: CFrame, size: Vector3, hit: boolean) {
  const player = Players.GetPlayerFromCharacter(from.Parent as Model);
  if (player) showAttack(player, box, size, hit);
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
