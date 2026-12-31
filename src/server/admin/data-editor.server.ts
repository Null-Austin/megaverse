import { Players, ReplicatedStorage } from "@rbxts/services";
import {
  cleanProfile,
  didLoad,
  freshProfile,
  getProfile,
  readStored,
  removeStored,
  replaceProfile,
  save,
  writeStored,
} from "../data/profile";
import { transact } from "shared/economy/core";
import { getBaseRole } from "./roles";
import { clearBanRecord, getBanRecord, setBanRecord } from "../moderation/service";

// look at and change anyone's saved data, online or not.
// developers only. base role on purpose, a temp rank doesn't get you in here

const remote = new Instance("RemoteFunction");
remote.Name = "DataEditor";
remote.Parent = ReplicatedStorage;

const last = new Map<Player, number>();

function findUser(query: string): LuaTuple<[number?, string?]> {
  const id = tonumber(query);
  if (id !== undefined && id > 0 && id % 1 === 0) {
    const [ok, name] = pcall(() => Players.GetNameFromUserIdAsync(id as unknown as User));
    return $tuple(id, ok ? name : `user ${id}`);
  }
  const online = Players.GetPlayers().find((p) => p.Name.lower() === query.lower());
  if (online) return $tuple(online.UserId, online.Name);
  const [ok, found] = pcall(() => Players.GetUserIdFromNameAsync(query));
  if (!ok) return $tuple(undefined, undefined);
  return $tuple(found, query);
}

function reply(ok: boolean, message: string, extra: object = {}) {
  return { ...extra, ok, message };
}

function handle(admin: Player, action: unknown, query: unknown, data: unknown) {
  if (action === "load") {
    if (!typeIs(query, "string") || query.size() === 0 || query.size() > 30) return reply(false, "type a username or user id");
    const [userId, name] = findUser(query);
    if (userId === undefined) return reply(false, "no user called that");

    const target = Players.GetPlayerByUserId(userId);
    if (target) {
      const profile = getProfile(target);
      if (!profile) return reply(false, "still loading, try again");
      return reply(true, didLoad(target) ? "online in this server" : "online, but their data never loaded (won't save)", { userId, name, profile });
    }
    const [ok, raw] = readStored(userId);
    if (!ok) return reply(false, "datastore didn't answer");
    return reply(true, raw === undefined ? "offline, no saved data yet" : "offline", { userId, name, profile: cleanProfile(raw) });
  }

  if (!typeIs(query, "number")) return reply(false, "load someone first");
  const userId = query;
  const target = Players.GetPlayerByUserId(userId);
  if (target && !didLoad(target)) return reply(false, "their data never loaded, not touching it");

  if (action === "save") {
    const profile = cleanProfile(data);
    // history and receipts are not the editor's to rewrite
    let raw: unknown = target ? getProfile(target) : undefined;
    let readOk = true;
    if (!target) [readOk, raw] = readStored(userId);
    if (!readOk) return reply(false, "datastore didn't answer");
    const before = cleanProfile(raw);
    profile.receipts = before.receipts;
    profile.ledger = before.ledger;
    const wanted = profile.points;
    profile.points = before.points;
    transact(profile, wanted - before.points, `Staff edit by ${admin.Name}`, os.time());
    print(`[data] ${admin.Name} (${admin.UserId}) edited ${userId}`);
    if (target) {
      replaceProfile(target, profile);
      return reply(save(target), "saved", { profile });
    }
    const ok = writeStored(userId, profile);
    return reply(ok, ok ? "saved" : "save failed (are they in another server?)", { profile });
  }

  if (action === "ban") {
    const req = typeIs(data, "table") ? (data as { reason?: string; durationSeconds?: number }) : {};
    const reason = typeIs(req.reason, "string") && req.reason.size() > 0 ? req.reason : "Banned via DataEditor";
    const expiresAt = req.durationSeconds && req.durationSeconds > 0 ? os.time() + req.durationSeconds : undefined;
    setBanRecord({ userId, reason, actorId: admin.UserId, actorName: admin.Name, createdAt: os.time(), expiresAt, caseId: `de_${os.time()}` });
    if (target) target.Kick(`Banned\nReason: ${reason}`);
    return reply(true, "banned");
  }

  if (action === "unban") {
    clearBanRecord(userId);
    return reply(true, "unbanned");
  }

  if (action === "ban_status") {
    return reply(true, "ok", { ban: getBanRecord(userId) });
  }

  if (action === "wipe") {
    print(`[data] ${admin.Name} (${admin.UserId}) wiped ${userId}`);
    const ok = removeStored(userId);
    if (ok && target) replaceProfile(target, freshProfile());
    return reply(ok, ok ? "wiped" : "wipe failed", { profile: freshProfile() });
  }

  return reply(false, "?");
}

remote.OnServerInvoke = (player, action, query, data) => {
  if (getBaseRole(player) !== "developer") return reply(false, "developers only");
  if (os.clock() - (last.get(player) ?? 0) < 0.5) return reply(false, "slow down");
  last.set(player, os.clock());
  return handle(player, action, query, data);
};

Players.PlayerRemoving.Connect((player) => last.delete(player));
