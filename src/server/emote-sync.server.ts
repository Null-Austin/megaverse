

import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { findEmote } from "shared/animations";
import { getProfile, hasEmote } from "./data/profile";

const MAX_DISTANCE = 10;

const remote = new Instance("RemoteEvent");
remote.Name = "EmoteSync";
remote.Parent = ReplicatedStorage;

interface ActiveEmote {
  animationId: string;
  startedAt: number;
}

const activeEmotes = new Map<Player, ActiveEmote>();
// Cancels a pending onStart, or runs onEnd if the emote already started
const cleanups = new Map<Player, () => void>();

function endEmote(player: Player) {
  activeEmotes.delete(player);

  const cleanup = cleanups.get(player);
  cleanups.delete(player);
  cleanup?.();
}

function runHooks(player: Player, animationId: string, startedAt: number) {
  const emote = findEmote(animationId);
  const character = player.Character;
  if (!emote || !character) return;

  let started = false;
  const delay = math.max(0, startedAt - Workspace.GetServerTimeNow());

  const pending = task.delay(delay, () => {
    started = true;
    if (emote.onStart) task.spawn(emote.onStart, player, character);
  });

  cleanups.set(player, () => {
    if (!started) {
      task.cancel(pending);
    } else if (emote.onEnd) {
      task.spawn(emote.onEnd, player, character);
    }
  });
}

function getRoot(player: Player): BasePart | undefined {
  const character = player.Character;
  if (!character) return undefined;

  return character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
}

function areNearby(a: Player, b: Player): boolean {
  const rootA = getRoot(a);
  const rootB = getRoot(b);

  if (!rootA || !rootB) return false;

  return rootA.Position.sub(rootB.Position).Magnitude <= MAX_DISTANCE;
}

const lastRequest = new Map<Player, number>();
Players.PlayerRemoving.Connect((player) => lastRequest.delete(player));

remote.OnServerEvent.Connect((player, ...args: unknown[]) => {
  // every request fans out to the whole server, so no spamming it
  const now = os.clock();
  if (now - (lastRequest.get(player) ?? 0) < 0.2) return;
  lastRequest.set(player, now);
  const action = args[0];
  const animationId = args[1];

  if (typeIs(action, "string") && action === "stop") {
    endEmote(player);
    remote.FireAllClients("stop", player);
    return;
  }

  if (action !== "play" || !typeIs(animationId, "string")) return;
  const wanted = findEmote(animationId);
  if (!wanted) return;
  // have to actually own it
  const profile = getProfile(player);
  if (wanted.price > 0 && (!profile || !hasEmote(profile, wanted.id))) return;

  // Replacing an emote ends the old one first
  endEmote(player);

  let startedAt = Workspace.GetServerTimeNow() + 0.35;

  for (const [otherPlayer, emote] of activeEmotes) {
    if (otherPlayer === player) continue;
    if (emote.animationId !== animationId) continue;
    if (!areNearby(player, otherPlayer)) continue;

    startedAt = emote.startedAt;
    break;
  }

  activeEmotes.set(player, {
    animationId,
    startedAt,
  });

  runHooks(player, animationId, startedAt);
  remote.FireAllClients("play", player, animationId, startedAt);
});

function stopEmote(player: Player) {
  endEmote(player);
  remote.FireAllClients("stop", player);
}

function watchCharacter(player: Player, character: Model) {
  const humanoid = character.WaitForChild("Humanoid") as Humanoid;
  humanoid.Died.Connect(() => stopEmote(player));
}

function watchPlayer(player: Player) {
  player.CharacterAdded.Connect((character) => watchCharacter(player, character));
  player.CharacterRemoving.Connect(() => stopEmote(player));

  const character = player.Character;
  if (character) task.spawn(watchCharacter, player, character);
}

Players.PlayerRemoving.Connect(stopEmote);
Players.PlayerAdded.Connect(watchPlayer);
for (const player of Players.GetPlayers()) watchPlayer(player);
