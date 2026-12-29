import { MarketplaceService, Players, ReplicatedStorage, RunService, TeleportService } from "@rbxts/services";
import { COMMENDATION_KINDS } from "shared/game/community";
import { DONATE_TIERS } from "shared/game/donate";
import { getMatch } from "shared/game/net";
import { env } from "../env";

/**
 * Community server module.
 * Staff presence is intentionally NOT broadcast publicly so players cannot
 * fingerprint who is staff/creator from client attributes.
 */

const match = getMatch();
const isDevExperience = tostring(game.GameId) === env.dev_experience || RunService.IsStudio();
match.SetAttribute("EnvName", isDevExperience ? "DEV" : "PROD");

const remoteFolder = new Instance("Folder");
remoteFolder.Name = "CommunityRemotes";
remoteFolder.Parent = ReplicatedStorage;

const commendEvent = new Instance("RemoteEvent");
commendEvent.Name = "Commend";
commendEvent.Parent = remoteFolder;

const donateEvent = new Instance("RemoteEvent");
donateEvent.Name = "Donate";
donateEvent.Parent = remoteFolder;

const validKinds = new Set<string>(COMMENDATION_KINDS.map((k) => k.id));
const sentCommend = new Map<string, number>();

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
  fx?.FireClient(target, "banner", `${sender.DisplayName}: ${label}`);
});

donateEvent.OnServerEvent.Connect((player, tierId: unknown) => {
  if (!typeIs(tierId, "string")) return;
  const tier = DONATE_TIERS.find((t) => t.id === tierId);
  const fx = match.FindFirstChild("Effect") as RemoteEvent | undefined;
  if (!tier || tier.productId <= 0) {
    fx?.FireClient(player, "banner", "Donation product IDs aren't set yet.");
    return;
  }
  pcall(() => MarketplaceService.PromptProductPurchase(player, tier.productId));
});
