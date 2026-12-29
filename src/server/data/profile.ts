import { DataStoreService, Players, ReplicatedStorage, RunService } from "@rbxts/services";
import { CHARACTERS, getCharacter } from "shared/game/characters";
import { emoteById, freeEmotes, WHEEL_SIZE } from "shared/game/emote-shop";
import { getOption, OPTIONS } from "shared/game/options";
import { getSkin } from "shared/game/skins";
import { emotes } from "shared/animations";
import { decodeEnvelope, encodeEnvelope } from "./crypto";

// Saved stuff: points, malice, characters, skins, emotes, settings.
// Everything gets mirrored onto player attributes so the menu can just read them.
// Studio needs "Enable Studio Access to API Services" on or nothing saves.

const STORE_NAME = "megaverse_profiles_v1";
const STARTING_POINTS = 100;

export interface Profile {
  points: number;
  // characters you've unlocked
  owned: string[];
  survivor: string;
  killer: string;
  skins: string[];
  // character id -> skin id you have on
  wearing: { [character: string]: string };
  emotes: string[];
  // the ones on the emote wheel
  wheel: string[];
  // highest malice is the next killer
  malice: number;
  settings: { [id: string]: number };
}

const profiles = new Map<Player, Profile>();
// only save profiles that actually loaded, or a bad load wipes the real one
const canSave = new Set<Player>();

const [gotStore, store] = pcall(() => DataStoreService.GetDataStore(STORE_NAME));
if (!gotStore) warn(`no datastore, nothing will save: ${store}`);

const keyOf = (userId: number) => `p_${userId}`;

export function freshProfile(): Profile {
  return {
    points: STARTING_POINTS,
    owned: [],
    survivor: "Haylo",
    killer: "DemoBot",
    skins: [],
    wearing: {},
    emotes: [],
    wheel: freeEmotes(),
    malice: 1,
    settings: {},
  };
}

function whole(value: unknown, fallback: number) {
  return typeIs(value, "number") && value === value ? math.clamp(math.floor(value), 0, 1e9) : fallback;
}

function unique(list: unknown, ok: (id: string) => boolean): string[] {
  const out: string[] = [];
  if (!typeIs(list, "table")) return out;
  for (const id of list as unknown[]) {
    if (typeIs(id, "string") && ok(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

// never trust whats in the store (or whats coming from the data editor)
export function cleanProfile(raw: unknown): Profile {
  const profile = freshProfile();
  if (!typeIs(raw, "table")) return profile;
  const data = raw as Partial<Profile>;

  profile.points = whole(data.points, profile.points);
  profile.malice = math.max(1, whole(data.malice, 1));
  profile.owned = unique(data.owned, (id) => getCharacter(id) !== undefined);
  if (getCharacter(data.survivor)?.side === "survivor") profile.survivor = data.survivor as string;
  if (getCharacter(data.killer)?.side === "killer") profile.killer = data.killer as string;
  profile.skins = unique(data.skins, (id) => getSkin(id) !== undefined);
  profile.emotes = unique(data.emotes, (id) => emoteById(id) !== undefined);

  if (typeIs(data.wearing, "table")) {
    for (const [character, skin] of pairs(data.wearing as { [k: string]: string })) {
      if (getSkin(skin)?.character === character && profile.skins.includes(skin)) profile.wearing[character as string] = skin;
    }
  }
  if (typeIs(data.wheel, "table")) {
    profile.wheel = unique(data.wheel, (id) => hasEmote(profile, id));
    while (profile.wheel.size() > WHEEL_SIZE) profile.wheel.pop();
  }
  if (typeIs(data.settings, "table")) {
    for (const option of OPTIONS) {
      const value = (data.settings as { [k: string]: unknown })[option.id];
      if (typeIs(value, "number") && value === value) profile.settings[option.id] = math.clamp(value, 0, 1);
    }
  }
  return profile;
}

export function owns(profile: Profile, id: string) {
  const def = getCharacter(id);
  return def !== undefined && (def.price === 0 || profile.owned.includes(id));
}

export function hasEmote(profile: Profile, id: string) {
  const emote = emoteById(id);
  return emote !== undefined && (emote.price === 0 || profile.emotes.includes(id));
}

function publish(player: Player) {
  const profile = profiles.get(player);
  if (!profile) return;
  player.SetAttribute("Points", profile.points);
  player.SetAttribute("Malice", profile.malice);
  player.SetAttribute("Owned", profile.owned.join(","));
  player.SetAttribute("EquipSurvivor", profile.survivor);
  player.SetAttribute("EquipKiller", profile.killer);
  player.SetAttribute("Skins", profile.skins.join(","));
  player.SetAttribute("Emotes", emotes.filter((e) => hasEmote(profile, e.id)).map((e) => e.id).join(","));
  player.SetAttribute("Wheel", profile.wheel.join(","));
  for (const def of CHARACTERS) player.SetAttribute(`Wearing_${def.id}`, profile.wearing[def.id]);
  for (const option of OPTIONS) player.SetAttribute(`Cfg_${option.id}`, profile.settings[option.id] ?? option.def);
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

// false in the first result = the store didn't answer
export function readStored(userId: number): LuaTuple<[boolean, unknown]> {
  if (!gotStore) return $tuple(false, "no datastore");
  let problem: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const [ok, raw] = pcall(() => (store as DataStore).GetAsync(keyOf(userId))[0]);
    if (ok) {
      if (raw === undefined) return $tuple(true, undefined);
      const [decOk, decoded] = decodeEnvelope(raw);
      if (decOk) return $tuple(true, decoded);
      return $tuple(false, "bad envelope");
    }
    problem = raw;
    warn(`load failed for ${userId} (try ${attempt}): ${raw}`);
    task.wait(attempt);
  }
  return $tuple(false, problem);
}

export function writeStored(userId: number, profile: Profile): boolean {
  if (!gotStore) return false;
  const [ok, err] = pcall(() => (store as DataStore).UpdateAsync(keyOf(userId), () => $tuple(encodeEnvelope(profile))));
  if (!ok) warn(`save failed for ${userId}: ${err}`);
  return ok;
}

export function removeStored(userId: number): boolean {
  if (!gotStore) return false;
  const [ok] = pcall(() => (store as DataStore).RemoveAsync(keyOf(userId)));
  return ok;
}

export function save(player: Player): boolean {
  const profile = profiles.get(player);
  if (!profile || !canSave.has(player)) return false;
  return writeStored(player.UserId, profile);
}

export function didLoad(player: Player) {
  return canSave.has(player);
}

// data editor: swap the whole thing out
export function replaceProfile(player: Player, profile: Profile) {
  profiles.set(player, profile);
  publish(player);
}

function load(player: Player) {
  const [loaded, raw] = readStored(player.UserId);
  if (!player.Parent) return;
  profiles.set(player, cleanProfile(loaded ? raw : undefined));
  if (loaded) canSave.add(player);
  publish(player);
}

// everything the menu buttons can do
function handle(profile: Profile, kind: unknown, id: unknown, value: unknown) {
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
  } else if (kind === "buySkin") {
    const skin = getSkin(id);
    if (!skin || profile.skins.includes(skin.id) || profile.points < skin.price) return;
    profile.points -= skin.price;
    profile.skins.push(skin.id);
  } else if (kind === "wear" && typeIs(value, "string")) {
    // value = character, id = skin or "" for the normal look
    if (!getCharacter(value)) return;
    if (id === "") delete profile.wearing[value];
    else if (getSkin(id)?.character === value && profile.skins.includes(id as string)) profile.wearing[value] = id as string;
  } else if (kind === "buyEmote") {
    const emote = emoteById(id);
    if (!emote || hasEmote(profile, emote.id) || profile.points < emote.price) return;
    profile.points -= emote.price;
    profile.emotes.push(emote.id);
  } else if (kind === "wheel" && typeIs(id, "string")) {
    const at = profile.wheel.indexOf(id);
    if (at >= 0) profile.wheel.remove(at);
    else if (hasEmote(profile, id) && profile.wheel.size() < WHEEL_SIZE) profile.wheel.push(id);
  } else if (kind === "setting" && typeIs(value, "number") && value === value) {
    const option = getOption(id);
    if (option) profile.settings[option.id] = math.clamp(value, 0, 1);
  }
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
  // a few quick clicks are fine, hammering it isn't
  const budget = new Map<Player, [number, number]>();
  remote.OnServerEvent.Connect((player, ...args: unknown[]) => {
    const [kind, id, value] = args as [unknown, unknown, unknown];
    let [left, at] = budget.get(player) ?? [8, os.clock()];
    left = math.min(8, left + (os.clock() - at) * 6);
    if (left < 1) return;
    budget.set(player, [left - 1, os.clock()]);

    edit(player, (profile) => handle(profile, kind, id, value));
  });
  remote.Parent = ReplicatedStorage;
  Players.PlayerRemoving.Connect((player) => budget.delete(player));

  if (RunService.IsStudio()) print("[profile] turn on API access in game settings if you want studio to save");
}
