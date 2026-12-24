
import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";

const MAX_DISTANCE = 10;

const ALLOWED_EMOTES = new Set([
  "rbxassetid://131026370659346",
  "rbxassetid://87181199258565",
  "rbxassetid://108703655499958",
  "rbxassetid://88061279235432",
  "rbxassetid://103183456307810",

]);

const remote = new Instance("RemoteEvent");
remote.Name = "EmoteSync";
remote.Parent = ReplicatedStorage;

interface ActiveEmote {
  animationId: string;
  startedAt: number;
}

const activeEmotes = new Map<Player, ActiveEmote>();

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

remote.OnServerEvent.Connect((player, ...args: unknown[]) => {
  const action = args[0];
  const animationId = args[1];

  if (typeIs(action, "string") && action === "stop") {
    activeEmotes.delete(player);
    remote.FireAllClients("stop", player);
    return;
  }

  if (action !== "play" || !typeIs(animationId, "string")) return;
  if (!ALLOWED_EMOTES.has(animationId)) return;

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

  remote.FireAllClients("play", player, animationId, startedAt);
});

Players.PlayerRemoving.Connect((player) => {
  activeEmotes.delete(player);
  remote.FireAllClients("stop", player);
});

Players.PlayerAdded.Connect((player) => {
  player.CharacterRemoving.Connect(() => {
    activeEmotes.delete(player);
    remote.FireAllClients("stop", player);
  });
});
