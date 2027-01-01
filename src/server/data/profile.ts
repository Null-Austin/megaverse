import { DataStoreService, HttpService, Players, ReplicatedStorage, RunService } from "@rbxts/services";
import { CHARACTERS, getCharacter } from "shared/game/characters";
import { emoteById, freeEmotes, WHEEL_SIZE } from "shared/game/emote-shop";
import { getOption, OPTIONS } from "shared/game/options";
import { getSkin } from "shared/game/skins";
import { emotes } from "shared/animations";
import { decodeEnvelope, encodeEnvelope } from "./crypto";
import { mayClaim, transact, type LedgerEntry, type Lock } from "shared/economy/core";
import { getRole, hasRole } from "../admin/roles";

// Saved stuff: Blots (with history), malice, characters, skins, emotes, settings.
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
  // last few Blot movements, shown in the Blot Book
  ledger: LedgerEntry[];
  // developer product purchase ids already handed out
  receipts: string[];
  // day number of the last first-round-of-the-day bonus
  lastDaily: number;
  matches: number;
  kills: number;
  survivorWins: number;
  slasherWins: number;
  escapes: number;
  level: number;
  xp: number;
  characterLevels: { [character: string]: number };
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
    ledger: [],
    receipts: [],
    lastDaily: 0,
    matches: 0,
    kills: 0,
    survivorWins: 0,
    slasherWins: 0,
    escapes: 0,
    level: 1,
    xp: 0,
    characterLevels: {},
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
  if (typeIs(data.ledger, "table")) {
    for (const entry of data.ledger as unknown[]) {
      const e = entry as Partial<LedgerEntry>;
      if (typeIs(e, "table") && typeIs(e.amount, "number") && typeIs(e.why, "string") && typeIs(e.t, "number") && typeIs(e.balance, "number")) {
        profile.ledger.push({ t: e.t, amount: e.amount, why: e.why.sub(1, 40), balance: e.balance });
      }
    }
  }
  profile.receipts = unique(data.receipts, () => true);
  profile.lastDaily = whole(data.lastDaily, 0);
  profile.matches = whole(data.matches, 0);
  profile.kills = whole(data.kills, 0);
  profile.survivorWins = whole(data.survivorWins, 0);
  profile.slasherWins = whole(data.slasherWins, 0);
  profile.escapes = whole(data.escapes, 0);
  profile.level = math.max(1, whole(data.level, 1));
  profile.xp = whole(data.xp, 0);
  if (typeIs(data.characterLevels, "table")) {
    for (const [character, level] of pairs(data.characterLevels as { [k: string]: unknown })) {
      if (getCharacter(character) && typeIs(level, "number")) profile.characterLevels[character as string] = math.max(1, whole(level, 1));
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
  player.SetAttribute("Ledger", HttpService.JSONEncode(profile.ledger));
  player.SetAttribute("Malice", profile.malice);
  player.SetAttribute("Owned", profile.owned.join(","));
  player.SetAttribute("EquipSurvivor", profile.survivor);
  player.SetAttribute("EquipKiller", profile.killer);
  player.SetAttribute("Skins", profile.skins.join(","));
  const staffEmotes = hasRole(player, "admin");
  player.SetAttribute("Emotes", staffEmotes ? emotes.filter((e) => hasEmote(profile, e.id)).map((e) => e.id).join(",") : "");
  player.SetAttribute("Wheel", staffEmotes ? profile.wheel.join(",") : "");
  player.SetAttribute("StatMatches", profile.matches);
  player.SetAttribute("StatKills", profile.kills);
  player.SetAttribute("StatSurvivorWins", profile.survivorWins);
  player.SetAttribute("StatSlasherWins", profile.slasherWins);
  player.SetAttribute("StatEscapes", profile.escapes);
  player.SetAttribute("Level", profile.level);
  player.SetAttribute("XP", profile.xp);
  player.SetAttribute("CharacterLevels", HttpService.JSONEncode(profile.characterLevels));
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

export function award(player: Player, amount: number, why: string) {
  edit(player, (profile) => transact(profile, amount, why, os.time()));
}

export function awardXp(player: Player, amount: number, characterId?: string) {
  edit(player, (profile) => {
    profile.xp += math.max(0, math.floor(amount));
    let level = profile.level;
    while (profile.xp >= level * 1000) {
      profile.xp -= level * 1000;
      level++;
    }
    profile.level = level;
    if (characterId) {
      let charLevel = profile.characterLevels[characterId] ?? 1;
      let charXp = profile.characterLevels[`${characterId}_xp`] ?? 0;
      charXp += math.max(0, math.floor(amount));
      profile.characterLevels[`${characterId}_xp`] = charXp;
      while (charXp >= charLevel * 500) {
        charXp -= charLevel * 500;
        profile.characterLevels[`${characterId}_xp`] = charXp;
        charLevel++;
        profile.characterLevels[characterId] = charLevel;
      }
    }
  });
}

export function spend(profile: Profile, cost: number, why: string) {
  return transact(profile, -cost, why, os.time());
}

type Stored = { lock?: Lock };

function openRecord(raw: unknown): LuaTuple<[boolean, (Profile & Stored) | undefined]> {
  if (raw === undefined) return $tuple(true, undefined);
  const [ok, decoded] = decodeEnvelope<Profile & Stored>(raw);
  return $tuple(ok, decoded);
}

// false in the first result = the store didn't answer
export function readStored(userId: number): LuaTuple<[boolean, unknown]> {
  if (!gotStore) return $tuple(false, "no datastore");
  let problem: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const [ok, raw] = pcall(() => (store as DataStore).GetAsync(keyOf(userId))[0]);
    if (ok) {
      const [decOk, decoded] = openRecord(raw);
      if (decOk) return $tuple(true, decoded);
      return $tuple(false, "bad envelope");
    }
    problem = raw;
    warn(`load failed for ${userId} (try ${attempt}): ${raw}`);
    task.wait(attempt);
  }
  return $tuple(false, problem);
}

/** write, unless a different live server owns this record. keepLock=false lets go of it */
export function writeStored(userId: number, profile: Profile, keepLock = false): boolean {
  if (!gotStore) return false;
  let refused = false;
  const [ok, err] = pcall(() =>
    (store as DataStore).UpdateAsync(keyOf(userId), (old: unknown) => {
      const [decOk, current] = openRecord(old);
      refused = decOk && !mayClaim(current?.lock, game.JobId, os.time());
      if (refused) return $tuple(undefined as unknown as string);
      const lock = keepLock ? { job: game.JobId, at: os.time() } : undefined;
      return $tuple(encodeEnvelope({ ...profile, lock }));
    }),
  );
  if (!ok) warn(`save failed for ${userId}: ${err}`);
  if (refused) warn(`save refused for ${userId}: another server has their data`);
  return ok && !refused;
}

export function removeStored(userId: number): boolean {
  if (!gotStore) return false;
  const [ok] = pcall(() => (store as DataStore).RemoveAsync(keyOf(userId)));
  return ok;
}

export function save(player: Player): boolean {
  const profile = profiles.get(player);
  if (!profile || !canSave.has(player)) return false;
  return writeStored(player.UserId, profile, true);
}

export function didLoad(player: Player) {
  return canSave.has(player);
}

// data editor: swap the whole thing out
export function replaceProfile(player: Player, profile: Profile) {
  profiles.set(player, profile);
  publish(player);
}

// take the lock and read in one go. waits a while if the last server is still saving
function claim(userId: number): LuaTuple<[boolean, unknown]> {
  if (!gotStore) return $tuple(false, undefined);
  for (let attempt = 1; attempt <= 5; attempt++) {
    let busy = false;
    let bad = false;
    let loaded: unknown;
    const [ok, err] = pcall(() =>
      (store as DataStore).UpdateAsync(keyOf(userId), (old: unknown) => {
        const [decOk, current] = openRecord(old);
        bad = !decOk;
        // on the last try take it anyway: whoever had it can no longer write
        busy = decOk && attempt < 5 && !mayClaim(current?.lock, game.JobId, os.time());
        if (bad || busy) return $tuple(undefined as unknown as string);
        loaded = current;
        return $tuple(encodeEnvelope({ ...(current ?? freshProfile()), lock: { job: game.JobId, at: os.time() } }));
      }),
    );
    if (bad) return $tuple(false, undefined);
    if (ok && !busy) return $tuple(true, loaded);
    if (!ok) warn(`load failed for ${userId} (try ${attempt}): ${err}`);
    task.wait(attempt * 2);
  }
  return $tuple(false, undefined);
}

function load(player: Player) {
  const [loaded, raw] = claim(player.UserId);
  if (!player.Parent) {
    // they left while we were reading. hand the lock back or their next server waits on it
    if (loaded) writeStored(player.UserId, cleanProfile(raw), false);
    return;
  }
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
    if (!def || owns(profile, def.id) || !spend(profile, def.price, `Drew ${def.name}`)) return;
    profile.owned.push(def.id);
  } else if (kind === "buySkin") {
    const skin = getSkin(id);
    if (!skin || profile.skins.includes(skin.id) || !spend(profile, skin.price, `Skin: ${skin.name}`)) return;
    profile.skins.push(skin.id);
  } else if (kind === "wear" && typeIs(value, "string")) {
    // value = character, id = skin or "" for the normal look
    if (!getCharacter(value)) return;
    if (id === "") delete profile.wearing[value];
    else if (getSkin(id)?.character === value && profile.skins.includes(id as string)) profile.wearing[value] = id as string;
  } else if (kind === "buyEmote") {
    const emote = emoteById(id);
    if (!emote || hasEmote(profile, emote.id) || !spend(profile, emote.price, `Emote: ${emote.text}`)) return;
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
    const profile = profiles.get(player);
    // from here on nothing else (a late receipt) may save and re-take the lock
    const loaded = canSave.delete(player);
    if (profile && loaded) writeStored(player.UserId, profile, false);
    saving--;
    profiles.delete(player);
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
        const profile = profiles.get(player);
        if (profile && canSave.delete(player)) writeStored(player.UserId, profile, false);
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
