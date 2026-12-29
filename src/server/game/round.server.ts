import { Players, ReplicatedStorage, StarterPlayer, Workspace } from "@rbxts/services";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { getActionRemote } from "shared/game/net";
import { SETTINGS } from "shared/game/settings";
import { getSlasherTeam, getSpectatorTeam, getSurvivorTeam } from "../Teams";
import { resetCooldowns, startAbilities } from "./abilities";
import { crashout, resetCrashout } from "./combat";
import { dress } from "./costumes";
import { resetTokens } from "./kits/bacon";
import { resetTraps } from "./kits/demobot";
import { fixTokens, loadMap, openExits, startTokens, unloadMap } from "./map";
import { confettiForAll, sacredCheese } from "./silly";
import { banner, debrisFolder, fighters, killerPlayer, match, rootOf, survivors } from "./state";

// poked by the admin commands
const control = new Instance("BindableEvent");
control.Name = "RoundControl";
control.Parent = ReplicatedStorage;

let forceStart = false;
let forceEnd = false;
let forcedKiller: Player | undefined;

control.Event.Connect((action: unknown, who: unknown, extra: unknown) => {
  const inRound = match.GetAttribute("Phase") === "round";

  if (action === "time" && inRound && typeIs(who, "number")) {
    match.SetAttribute("EndsAt", Workspace.GetServerTimeNow() + who);
  } else if (action === "tokens" && inRound) {
    fixTokens();
  } else if (action === "exits" && inRound) {
    openExits();
  } else if (action === "crashout" && inRound) {
    crashout();
  } else if (action === "become" && inRound && typeIs(who, "Instance") && who.IsA("Player")) {
    const def = getCharacter(extra);
    const root = rootOf(who);
    if (!def || !root) return;
    // swapping out the only killer would just end the round
    if (def.side !== "killer" && killerPlayer() === who && Players.GetPlayers().size() > 1) return;
    resetCooldowns(who);
    setRole(who, def.side);
    spawnFighter(who, def, root.CFrame);
  } else if (action === "start") {
    forceStart = true;
    forcedKiller = typeIs(who, "Instance") && who.IsA("Player") ? who : undefined;
  } else if (action === "end") {
    forceEnd = true;
  }
});

// higher = waited longer since last being killer
const waiting = new Map<Player, number>();

function setPhase(phase: string, seconds?: number) {
  match.SetAttribute("Phase", phase);
  match.SetAttribute("EndsAt", seconds !== undefined ? Workspace.GetServerTimeNow() + seconds : undefined);
}

function setRole(player: Player, role: Side | "spectator") {
  player.SetAttribute("Role", role);
  player.Team = role === "killer" ? getSlasherTeam() : role === "survivor" ? getSurvivorTeam() : getSpectatorTeam();
}

getActionRemote().OnServerEvent.Connect((player, ...args: unknown[]) => {
  const [kind, id] = args as [unknown, unknown];
  if (kind !== "pick" || match.GetAttribute("Phase") !== "select") return;
  const def = getCharacter(id);
  if (def && def.side === player.GetAttribute("Role")) player.SetAttribute("Pick", def.id);
});

function chooseKiller(list: Player[]): Player | undefined {
  if (forcedKiller && list.includes(forcedKiller)) return forcedKiller;
  // testing alone: you are a survivor unless you picked yourself
  if (list.size() < 2) return undefined;
  let best: Player[] = [];
  let top = -1;
  for (const player of list) {
    const score = waiting.get(player) ?? 0;
    if (score > top) {
      top = score;
      best = [player];
    } else if (score === top) {
      best.push(player);
    }
  }
  return best[math.random(0, best.size() - 1)];
}

// rigs live in StarterPlayer.CharacterRigs, edit them there
function buildBody(player: Player, def: CharacterDef, at: CFrame): Model | undefined {
  const rig = StarterPlayer.FindFirstChild("CharacterRigs")?.FindFirstChild(def.id);

  if (!rig || !rig.IsA("Model")) {
    // no rig (fresh rojo build), dress up their avatar instead
    player.LoadCharacterAsync();
    const character = player.Character;
    if (!character) return;
    const deadline = os.clock() + 4;
    while (!player.HasAppearanceLoaded() && os.clock() < deadline) task.wait(0.1);
    task.wait(0.2);
    dress(character, def.id);
    return character;
  }

  const character = rig.Clone();
  character.Name = player.Name;
  // roblox doesn't add these to a character you hand out yourself
  for (const starter of StarterPlayer.FindFirstChildOfClass("StarterCharacterScripts")?.GetChildren() ?? []) {
    starter.Clone().Parent = character;
  }
  character.PivotTo(at.add(new Vector3(0, 4, 0)));

  player.FindFirstChildOfClass("Backpack")?.ClearAllChildren();
  const old = player.Character;
  player.Character = character;
  character.Parent = Workspace;
  old?.Destroy();
  return character;
}

function spawnFighter(player: Player, def: CharacterDef, at: CFrame) {
  const character = buildBody(player, def, at);
  if (!character) return;
  const humanoid = character.WaitForChild("Humanoid", 5) as Humanoid | undefined;
  if (!humanoid) return;
  task.wait(0.2);

  humanoid.MaxHealth = def.health;
  humanoid.Health = def.health;
  // no passive regen, healing is what the abilities are for
  character.FindFirstChild("Health")?.Destroy();
  humanoid.DisplayName = def.side === "killer" ? def.name : `${player.DisplayName} (${def.name})`;

  character.SetAttribute("CharacterId", def.id);
  player.RequestStreamAroundAsync(at.Position);
  character.PivotTo(at.add(new Vector3(0, 4, 0)));

  fighters.set(player, def);
  // admin nametags would give survivors away from across the map
  const tag = character.FindFirstChild("Nametag") as BillboardGui | undefined;
  if (tag && def.side === "killer") tag.Destroy();
  else if (tag) {
    tag.AlwaysOnTop = false;
    tag.MaxDistance = 45;
  }
  resetCooldowns(player);

  humanoid.Died.Once(() => {
    if (!fighters.has(player)) return;
    fighters.delete(player);
    if (def.side === "survivor") banner(`${player.DisplayName} died`);
    task.delay(3, () => {
      if (!player.Parent || match.GetAttribute("Phase") !== "round") return;
      setRole(player, "spectator");
      player.LoadCharacterAsync();
    });
  });
}

function checkLms(startingSurvivors: number) {
  if (match.GetAttribute("LMS") === true || startingSurvivors < 2) return;
  const alive = survivors();
  if (alive.size() !== 1) return;

  const last = alive[0];
  const killer = killerPlayer();
  const special = fighters.get(last)?.id === "Haylo" && killer !== undefined && fighters.get(killer)?.id === "DemoBot";

  match.SetAttribute("LMS", true);
  match.SetAttribute("LMSName", special ? "DISASSEMBLY" : "THE HUNT : MEGA FINAL");
  match.SetAttribute("EndsAt", Workspace.GetServerTimeNow() + SETTINGS.lmsTime);
  banner(special ? "DISASSEMBLY" : "THE HUNT : MEGA FINAL");

  // highlight both so it actually ends
  for (const player of [last, killer]) {
    const character = player?.Character;
    if (!character) continue;
    const mark = new Instance("Highlight");
    mark.FillTransparency = 1;
    mark.OutlineColor = player === killer ? Color3.fromRGB(255, 50, 50) : Color3.fromRGB(90, 200, 255);
    mark.Parent = character;
    task.delay(6, () => mark.Destroy());
  }
}

function runRound(list: Player[]) {
  const killer = chooseKiller(list);
  forcedKiller = undefined;

  for (const player of list) {
    player.SetAttribute("Escaped", false);
    const side: Side = player === killer ? "killer" : "survivor";
    setRole(player, side);
    player.SetAttribute("Pick", charactersFor(side)[0].id);
    waiting.set(player, player === killer ? 0 : (waiting.get(player) ?? 0) + 1);
  }

  match.SetAttribute("Killer", killer?.DisplayName ?? "Nobody");
  setPhase("select", SETTINGS.selectTime);
  task.wait(SETTINGS.selectTime);

  const map = loadMap();
  if (!map || (killer && !killer.Parent)) return;

  setPhase("loading");
  match.SetAttribute("LMS", false);
  match.SetAttribute("Escaped", 0);
  resetCrashout();

  let pending = 0;
  let index = 0;
  for (const player of list) {
    if (!player.Parent) continue;
    const def = getCharacter(player.GetAttribute("Pick"))!;
    const spawns = def.side === "killer" ? map.killerSpawns : map.survivorSpawns;
    const spot = spawns[index++ % spawns.size()].CFrame;
    pending++;
    task.spawn(() => {
      const [ok, err] = pcall(() => spawnFighter(player, def, spot));
      if (!ok) warn(`couldn't spawn ${player.Name}: ${err}`);
      pending--;
    });
  }
  const deadline = os.clock() + 12;
  while (pending > 0 && os.clock() < deadline) task.wait(0.1);

  const startingSurvivors = survivors().size();
  // solo testing: don't end just because one side is empty
  const testing = list.size() < 2;

  const length = SETTINGS.baseTime + SETTINGS.perSurvivor * startingSurvivors;
  setPhase("round", length);
  startTokens(math.clamp(startingSurvivors + 1, 2, 4));

  let meterAt = os.clock() + SETTINGS.meterEvery;
  let openedSeen = false;
  forceEnd = false;

  while (!forceEnd) {
    task.wait(0.25);
    if (testing ? fighters.size() === 0 : !killerPlayer() || survivors().size() === 0) break;
    checkLms(startingSurvivors);

    if (!openedSeen && match.GetAttribute("ExitsOpen") === true) {
      openedSeen = true;
      const left = (match.GetAttribute("EndsAt") as number) - Workspace.GetServerTimeNow();
      if (left > SETTINGS.exitTime) match.SetAttribute("EndsAt", Workspace.GetServerTimeNow() + SETTINGS.exitTime);
    }

    if (os.clock() >= meterAt) {
      meterAt += SETTINGS.meterEvery;
      for (const player of survivors()) {
        const charges = (player.GetAttribute("Charges") as number | undefined) ?? 0;
        player.SetAttribute("Charges", math.min(SETTINGS.meterMax, charges + 1));
      }
    }

    if (Workspace.GetServerTimeNow() >= (match.GetAttribute("EndsAt") as number)) break;
  }

  const lived = survivors().size() + ((match.GetAttribute("Escaped") as number) ?? 0);
  const killerGone = killerPlayer() === undefined;
  setPhase("results", SETTINGS.resultsTime);
  banner(lived > 0 || killerGone ? "Survivors win" : `${match.GetAttribute("Killer")} got everyone`);
  if (lived > 0 && !killerGone) confettiForAll();
  task.wait(SETTINGS.resultsTime);
}

function cleanup() {
  const wasIn: Player[] = [];
  for (const [player] of fighters) wasIn.push(player);
  fighters.clear();

  unloadMap();
  resetTraps();
  resetTokens();
  debrisFolder().ClearAllChildren();
  match.SetAttribute("LMS", false);
  match.SetAttribute("Killer", undefined);

  for (const player of Players.GetPlayers()) {
    const needsRespawn = wasIn.includes(player) || player.GetAttribute("Role") === "killer";
    setRole(player, "spectator");
    resetCooldowns(player);
    if (needsRespawn) task.spawn(() => player.LoadCharacterAsync());
  }
}

Players.PlayerAdded.Connect((player) => setRole(player, "spectator"));
for (const player of Players.GetPlayers()) setRole(player, "spectator");
Players.PlayerRemoving.Connect((player) => waiting.delete(player));

startAbilities();
sacredCheese();

task.spawn(() => {
  while (true) {
    forceStart = false;
    setPhase("waiting");
    while (Players.GetPlayers().size() < SETTINGS.minPlayers && !forceStart) task.wait(1);

    setPhase("intermission", SETTINGS.intermission);
    const startAt = os.clock() + SETTINGS.intermission;
    while (os.clock() < startAt && !forceStart) task.wait(0.25);

    const list = Players.GetPlayers();
    if (list.size() < SETTINGS.minPlayers && !forceStart) continue;

    const [ok, err] = pcall(() => runRound(list));
    if (!ok) warn(`round broke: ${err}`);
    cleanup();
  }
});
