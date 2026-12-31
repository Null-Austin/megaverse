import { allowTeleport } from "../anticheat/engine";
// Staff mode. The client only asks: every action is checked here against the caller's real role,
// whether they are on duty, and whether they outrank the person they are touching.
import { Players, ReplicatedStorage } from "@rbxts/services";
import { getProfile } from "../data/profile";
import { logStaffAction } from "../moderation/service";
import { getPlayerRank, getRole, hasRole } from "./roles";

const remote = new Instance("RemoteFunction");
remote.Name = "StaffMode";
remote.Parent = ReplicatedStorage;

const last = new Map<Player, number>();
const reply = (ok: boolean, message: string) => ({ ok, message });
const rootOf = (p: Player) => p.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
const fighting = (p: Player) => {
  const role = p.GetAttribute("Role");
  return role === "killer" || role === "survivor";
};

remote.OnServerInvoke = (caller: Player, action: unknown, targetId: unknown) => {
  if (!hasRole(caller, "moderator")) return reply(false, "Denied.");
  const now = os.clock();
  if (now - (last.get(caller) ?? 0) < 0.3) return reply(false, "Slow down.");
  last.set(caller, now);

  if (action === "duty") {
    const on = caller.GetAttribute("StaffMode") !== true;
    if (on && fighting(caller)) return reply(false, "Finish your round first.");
    caller.SetAttribute("StaffMode", on);
    logStaffAction(caller, on ? "staff.duty.on" : "staff.duty.off");
    return reply(true, on ? "On duty. Click a player." : "Off duty.");
  }

  if (!typeIs(targetId, "number")) return reply(false, "Who?");
  const target = Players.GetPlayerByUserId(targetId);
  if (!target) return reply(false, "They left.");

  if (action === "card") {
    const profile = getProfile(target);
    const humanoid = target.Character?.FindFirstChildOfClass("Humanoid");
    return {
      ok: true,
      message: "",
      name: target.Name,
      display: target.DisplayName,
      rank: getRole(target),
      age: target.AccountAge,
      role: (target.GetAttribute("Role") as string | undefined) ?? "spectator",
      health: humanoid ? math.ceil(humanoid.Health) : 0,
      blots: profile?.points ?? 0,
      malice: profile?.malice ?? 1,
      outranked: getPlayerRank(caller) > getPlayerRank(target),
    };
  }

  if (caller.GetAttribute("StaffMode") !== true) return reply(false, "Go on duty first.");
  const mine = rootOf(caller);
  const theirs = rootOf(target);
  if (!mine || !theirs) return reply(false, "Nobody to move.");

  if (action === "goto") {
    allowTeleport(caller);
    caller.Character?.PivotTo(theirs.CFrame.mul(new CFrame(0, 0, 5)));
  } else {
    if (getPlayerRank(caller) <= getPlayerRank(target)) return reply(false, "You don't outrank them.");
    if (action === "bring") {
      if (fighting(target)) return reply(false, "Not out of a live round.");
      allowTeleport(target);
      target.Character?.PivotTo(mine.CFrame.mul(new CFrame(0, 0, -5)));
    } else if (action === "freeze") {
      allowTeleport(target);
      theirs.Anchored = !theirs.Anchored;
    } else return reply(false, "Unknown action.");
  }
  logStaffAction(caller, `staff.${action}`, target);
  return reply(true, action === "freeze" ? (theirs.Anchored ? "Frozen." : "Thawed.") : "Done.");
};

Players.PlayerRemoving.Connect((p) => last.delete(p));
