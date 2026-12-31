import { Players, SoundService, Workspace } from "@rbxts/services";
import { getCharacter, type CharacterDef } from "shared/game/characters";
import { getEffectRemote, getMatch } from "shared/game/net";
import { hasStatus } from "shared/game/status";

export const match = getMatch();
export const effects = getEffectRemote();

// everyone still in the round
export const fighters = new Map<Player, CharacterDef>();

export interface Trap {
  position: Vector3;
  radius: number;
}

// stuff spawned during a round, wiped at the end
export function debrisFolder(): Folder {
  let folder = Workspace.FindFirstChild("RoundStuff") as Folder | undefined;
  if (!folder) {
    folder = new Instance("Folder");
    folder.Name = "RoundStuff";
    folder.Parent = Workspace;
  }
  return folder;
}

export function rootOf(player: Player): BasePart | undefined {
  return player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
}

export function humanoidOf(player: Player) {
  return player.Character?.FindFirstChildOfClass("Humanoid");
}

export function isAlive(player: Player) {
  const humanoid = humanoidOf(player);
  return fighters.has(player) && humanoid !== undefined && humanoid.Health > 0;
}

export function canAct(player: Player) {
  const character = player.Character;
  if (!character || !isAlive(player)) return false;
  return !hasStatus(character, "Stun") && !hasStatus(character, "Ragdoll") && !hasStatus(character, "Helpless") && !hasStatus(character, "Rooted");
}

export function killerPlayers(): Player[] {
  const list: Player[] = [];
  for (const [player, def] of fighters) {
    if (def.side === "killer") list.push(player);
  }
  return list;
}

export function killerPlayer(): Player | undefined {
  return killerPlayers()[0];
}

export function survivors(): Player[] {
  const list: Player[] = [];
  for (const [player, def] of fighters) {
    if (def.side === "survivor" && isAlive(player)) list.push(player);
  }
  return list;
}

export function banner(text: string, target?: Player) {
  if (target) effects.FireClient(target, "banner", text);
  else effects.FireAllClients("banner", text);
}

// the settings slider turns this up and down on each client
export const sfx = (SoundService.FindFirstChild("SFX") as SoundGroup | undefined) ?? new Instance("SoundGroup");
sfx.Name = "SFX";
sfx.Parent = SoundService;

export function playSound(at: Instance, id: string, volume = 0.6, speed = 1) {
  const sound = new Instance("Sound");
  sound.SoundId = id;
  sound.Volume = volume;
  sound.PlaybackSpeed = speed;
  sound.RollOffMaxDistance = 90;
  sound.SoundGroup = sfx;
  sound.Parent = at;
  sound.Play();
  sound.Ended.Once(() => sound.Destroy());
}

export function defOf(player: Player) {
  return fighters.get(player) ?? getCharacter(player.GetAttribute("Pick"));
}

Players.PlayerRemoving.Connect((player) => fighters.delete(player));
