import { DataStoreService, Players, ReplicatedStorage, RunService } from "@rbxts/services";
import { getCharacter } from "shared/game/characters";
import { getItem, ITEMS } from "shared/game/items";

// Saved stuff: points, characters you own / have equipped, items.
// Everything gets mirrored onto player attributes so the menu can just read them.
// Studio needs "Enable Studio Access to API Services" on or nothing saves.

const STORE_NAME = "megaverse_profiles_v1";
const STARTING_POINTS = 100;

export interface Profile {
  points: number;
  owned: string[];
  survivor: string;
  killer: string;
  items: { [id: string]: number };
  // the two you bring into a round, "" = empty
  slots: [string, string];
}

const profiles = new Map<Player, Profile>();
// only save profiles that actually loaded, or a bad load wipes the real one
const canSave = new Set<Player>();

const [gotStore, store] = pcall(() => DataStoreService.GetDataStore(STORE_NAME));
if (!gotStore) warn(`no datastore, nothing will save: ${store}`);

function fresh(): Profile {
  return { points: STARTING_POINTS, owned: [], survivor: "Haylo", killer: "DemoBot", items: {}, slots: ["", ""] };
}

// never trust whats in the store, older versions might have saved junk
function clean(raw: unknown): Profile {
  const profile = fresh();
  if (!typeIs(raw, "table")) return profile;
  const data = raw as Partial<Profile>;

  if (typeIs(data.points, "number") && data.points === data.points) profile.points = math.max(0, math.floor(data.points));
  if (typeIs(data.owned, "table")) profile.owned = data.owned.filter((id) => getCharacter(id) !== undefined);
  if (getCharacter(data.survivor)?.side === "survivor") profile.survivor = data.survivor as string;
  if (getCharacter(data.killer)?.side === "killer") profile.killer = data.killer as string;
  if (typeIs(data.items, "table")) {
    for (const item of ITEMS) {
      const count = (data.items as { [id: string]: unknown })[item.id];
      if (typeIs(count, "number")) profile.items[item.id] = math.max(0, math.floor(count));
    }
  }
  if (typeIs(data.slots, "table")) {
    for (const i of [0, 1]) {
      const id = (data.slots as string[])[i];
      if (getItem(id)) profile.slots[i] = id;
    }
  }
  return profile;
}

export function owns(profile: Profile, id: string) {
  const def = getCharacter(id);
  return def !== undefined && (def.price === 0 || profile.owned.includes(id));
}

function publish(player: Player) {
  const profile = profiles.get(player);
  if (!profile) return;
  player.SetAttribute("Points", profile.points);
  player.SetAttribute("Owned", profile.owned.join(","));
  player.SetAttribute("EquipSurvivor", profile.survivor);
  player.SetAttribute("EquipKiller", profile.killer);
  for (const item of ITEMS) player.SetAttribute(`Item_${item.id}`, profile.items[item.id] ?? 0);
  player.SetAttribute("Slot0", profile.slots[0]);
  player.SetAttribute("Slot1", profile.slots[1]);
}

export function getProfile(player: Player) {
  return profiles.get(player);
}

// all changes go through here so the attributes stay right
export function edit(player: Player, change: (profile: Profile) => void) {
  const profile = profiles.get(player);
  if (!profile) return;
  change(profile);
  publish(player);
}

export function award(player: Player, points: number) {
  edit(player, (profile) => (profile.points += points));
}

function load(player: Player) {
  let loaded = false;
  let raw: unknown;
  if (gotStore) {
    for (let attempt = 1; attempt <= 3 && !loaded; attempt++) {
      const [ok, result] = pcall(() => (store as DataStore).GetAsync(`p_${player.UserId}`)[0]);
      if (ok) {
        loaded = true;
        raw = result;
      } else {
        warn(`load failed for ${player.Name} (try ${attempt}): ${result}`);
        task.wait(attempt);
      }
    }
  }
  if (!player.Parent) return;
  profiles.set(player, clean(raw));
  if (loaded) canSave.add(player);
  publish(player);
}

function save(player: Player) {
  const profile = profiles.get(player);
  if (!profile || !gotStore || !canSave.has(player)) return;
  const [ok, err] = pcall(() => (store as DataStore).UpdateAsync(`p_${player.UserId}`, () => $tuple(profile)));
  if (!ok) warn(`save failed for ${player.Name}: ${err}`);
}

export function startProfiles() {
  let saving = 0;
  Players.PlayerAdded.Connect(load);
  for (const player of Players.GetPlayers()) task.spawn(load, player);

  Players.PlayerRemoving.Connect((player) => {
    saving++;
    save(player);
    saving--;
    profiles.delete(player);
    canSave.delete(player);
  });

  task.spawn(() => {
    while (true) {
      task.wait(120);
      for (const [player] of profiles) task.spawn(save, player);
    }
  });

  game.BindToClose(() => {
    for (const [player] of profiles) {
      saving++;
      task.spawn(() => {
        save(player);
        saving--;
      });
    }
    const deadline = os.clock() + 25;
    while (saving > 0 && os.clock() < deadline) task.wait(0.1);
  });

  // menu buttons
  const remote = new Instance("RemoteEvent");
  remote.Name = "Profile";
  const last = new Map<Player, number>();
  remote.OnServerEvent.Connect((player, ...args: unknown[]) => {
    const [kind, id, slot] = args as [unknown, unknown, unknown];
    if (os.clock() - (last.get(player) ?? 0) < 0.15) return;
    last.set(player, os.clock());

    edit(player, (profile) => {
      if (kind === "equip") {
        const def = getCharacter(id);
        if (!def || !owns(profile, def.id)) return;
        if (def.side === "killer") profile.killer = def.id;
        else profile.survivor = def.id;
      } else if (kind === "unlock") {
        const def = getCharacter(id);
        if (!def || owns(profile, def.id) || profile.points < def.price) return;
        profile.points -= def.price;
        profile.owned.push(def.id);
      } else if (kind === "buy") {
        const item = getItem(id);
        if (!item || profile.points < item.price || (profile.items[item.id] ?? 0) >= 99) return;
        profile.points -= item.price;
        profile.items[item.id] = (profile.items[item.id] ?? 0) + 1;
      } else if (kind === "slot" && (slot === 0 || slot === 1)) {
        const item = getItem(id);
        if (id !== "" && !item) return;
        // same item can't sit in both
        const other = slot === 0 ? 1 : 0;
        if (item && profile.slots[other] === item.id) profile.slots[other] = "";
        profile.slots[slot] = item?.id ?? "";
      }
    });
  });
  remote.Parent = ReplicatedStorage;

  if (RunService.IsStudio()) print("[profile] turn on API access in game settings if you want studio to save");
}
