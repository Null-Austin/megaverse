import { Players, ReplicatedStorage, RunService, TeleportService } from "@rbxts/services";
import { COMMENDATION_KINDS, TESTING_WING, type ServerMood } from "shared/game/community";
import { getMatch } from "shared/game/net";
import { getRole } from "../admin/roles";
import { env } from "../env";

/**
 * Community Living World server module.
 * - Uses `src/server/env.ts` to detect dev vs prod experience automatically
 * - Publishes live server mood & creator/tester presence to `ReplicatedStorage.Match`
 * - Handles safe player commendations (peer recognition beyond just grinding PP)
 * - Handles optional R&D Wing teleport requests
 */

const match = getMatch();
const isDevExperience = tostring(game.GameId) === env.dev_experience || RunService.IsStudio();
match.SetAttribute("IsDevPlace", isDevExperience);
match.SetAttribute("EnvName", isDevExperience ? "DEV" : "PROD");

const remoteFolder = new Instance("Folder");
remoteFolder.Name = "CommunityRemotes";
remoteFolder.Parent = ReplicatedStorage;

const commendEvent = new Instance("RemoteEvent");
commendEvent.Name = "Commend";
commendEvent.Parent = remoteFolder;

const labEvent = new Instance("RemoteEvent");
labEvent.Name = "JoinLab";
labEvent.Parent = remoteFolder;

const validKinds = new Set<string>(COMMENDATION_KINDS.map((k) => k.id));
const sentCommend = new Map<string, number>();

function refreshServerPresence() {
  let staffHere = false;
  let creatorHere = false;
  let testerHere = false;

  for (const player of Players.GetPlayers()) {
    const role = getRole(player);
    if (role === "developer") {
      creatorHere = true;
      staffHere = true;
    } else if (role === "admin" || role === "moderator" || role === "buddy") {
      staffHere = true;
    } else if (role === "tester") {
      testerHere = true;
    }
  }

  match.SetAttribute("CreatorPresent", creatorHere);
  match.SetAttribute("StaffPresent", staffHere);
  match.SetAttribute("TesterPresent", testerHere);

  if (match.GetAttribute("ServerMood") === undefined) {
    const mood: ServerMood = isDevExperience || creatorHere ? "PLAYTEST" : "CLEAR";
    match.SetAttribute("ServerMood", mood);
  }
}

commendEvent.OnServerEvent.Connect((sender, targetName: unknown, kind: unknown) => {
  if (!typeIs(targetName, "string") || !typeIs(kind, "string")) return;
  if (!validKinds.has(kind)) return;

  const target = Players.FindFirstChild(targetName) as Player | undefined;
  if (!target || target === sender) return;

  const key = `${sender.UserId}->${target.UserId}`;
  const last = sentCommend.get(key) ?? 0;
  if (os.clock() - last < 90) return;
  sentCommend.set(key, os.clock());

  const current = (target.GetAttribute("Commendations") as number | undefined) ?? 0;
  target.SetAttribute("Commendations", current + 1);

  const label = COMMENDATION_KINDS.find((k) => k.id === kind)?.label ?? "Respect";
  const fx = match.FindFirstChild("Effect") as RemoteEvent | undefined;
  fx?.FireClient(target, "banner", `${sender.DisplayName} gave you ${label}`);
  fx?.FireClient(sender, "banner", `Commended ${target.DisplayName} (${label})`);
});

labEvent.OnServerEvent.Connect((player) => {
  const fx = match.FindFirstChild("Effect") as RemoteEvent | undefined;

  if (isDevExperience) {
    fx?.FireClient(player, "banner", "You're already in the dev / R&D experience.");
    return;
  }

  if (TESTING_WING.placeId <= 0) {
    fx?.FireClient(player, "banner", `R&D experience (${env.dev_experience}) needs its root PlaceId set in TESTING_WING.`);
    return;
  }

  const role = getRole(player);
  const canEnter =
    TESTING_WING.status === "OPEN_PUBLIC" ||
    (TESTING_WING.status === "CREATOR_SESSION" && role !== "user");

  if (!canEnter) {
    fx?.FireClient(player, "banner", `R&D Wing is currently closed: ${TESTING_WING.accessRule}`);
    return;
  }

  const [ok, err] = pcall(() => TeleportService.TeleportAsync(TESTING_WING.placeId, [player]));
  if (!ok) {
    warn(`[community] R&D Wing teleport failed for ${player.Name}: ${err}`);
    fx?.FireClient(player, "banner", "Couldn't jump to the R&D Wing right now.");
  }
});

Players.PlayerAdded.Connect(() => refreshServerPresence());
Players.PlayerRemoving.Connect(() => task.defer(refreshServerPresence));
refreshServerPresence();
