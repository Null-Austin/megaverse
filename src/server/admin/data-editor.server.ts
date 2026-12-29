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
import { getBaseRole } from "./roles";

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
    print(`[data] ${admin.Name} (${admin.UserId}) edited ${userId}`);
    if (target) {
      replaceProfile(target, profile);
      return reply(save(target), "saved", { profile });
    }
    const ok = writeStored(userId, profile);
    return reply(ok, ok ? "saved" : "save failed, check output", { profile });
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
