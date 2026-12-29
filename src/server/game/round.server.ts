import { Players, ReplicatedStorage, StarterPlayer, Workspace } from "@rbxts/services";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { SETTINGS } from "shared/game/settings";
import { getSlasherTeam, getSpectatorTeam, getSurvivorTeam } from "../Teams";
import { resetCooldowns, startAbilities } from "./abilities";
import { crashout, resetCrashout } from "./combat";
import { dress } from "./costumes";
import { resetTokens as resetHeldTokens } from "./kits/bacon";
import { resetTraps } from "./kits/demobot";
import { clearItems, dropAll, scatterItems, startItems } from "./items";
import { startDebug } from "./debug";
import { clearTokens, fixTokens, startTokens } from "./tokens";
import { addStatus } from "./status";
import { award, edit, getProfile, startProfiles } from "../data/profile";
import { loadMap, openExits, unloadMap } from "./map";
import { applySkin } from "shared/game/skins";
import { confettiForAll, sacredCheese } from "./silly";
import { banner, debrisFolder, effects, fighters, killerPlayer, match, rootOf, survivors } from "./state";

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

function setPhase(phase: string, seconds?: number) {
  match.SetAttribute("Phase", phase);
  match.SetAttribute("EndsAt", seconds !== undefined ? Workspace.GetServerTimeNow() + seconds : undefined);
}

function setRole(player: Player, role: Side | "spectator") {
  player.SetAttribute("Role", role);
  player.Team = role === "killer" ? getSlasherTeam() : role === "survivor" ? getSurvivorTeam() : getSpectatorTeam();
}

function chooseKiller(list: Player[]): Player | undefined {
  if (forcedKiller && list.includes(forcedKiller)) return forcedKiller;
  // testing alone: you are a survivor unless you picked yourself
  if (list.size() < 2) return undefined;
  // most malice goes next, ties are random
  let best: Player[] = [];
  let top = -1;
  for (const player of list) {
    const malice = getProfile(player)?.malice ?? 1;
    if (malice > top) {
      top = malice;
      best = [player];
    } else if (malice === top) {
      best.push(player);
    }
  }
  return best[math.random(0, best.size() - 1)];
}

// Rigs live in StarterPlayer.CharacterRigs. The rig gets borrowed as the
// StarterCharacter for one LoadCharacter, so roblox does the camera, scripts etc
// like any normal spawn. One at a time or people get each others body.
let spawning = false;
// the body each fighter is meant to be in right now
const bodies = new Map<Player, Model>();

function loadBody(player: Player, def: CharacterDef): Model | undefined {
  while (spawning) task.wait();
  spawning = true;

  const rig = StarterPlayer.FindFirstChild("CharacterRigs")?.FindFirstChild(def.id);
  let body: Instance | undefined;
  const [ok, err] = pcall(() => {
    if (rig) {
      body = rig.Clone();
      body.Name = "StarterCharacter";
      body.Parent = StarterPlayer;
    }
    player.LoadCharacterAsync();
  });
  body?.Destroy();
  spawning = false;
  if (!ok) warn(`LoadCharacter failed for ${player.Name}: ${err}`);

  const character = player.Character;
  if (ok && character && !rig) {
    // no rig (fresh rojo build), paint over their avatar instead
    const deadline = os.clock() + 4;
    while (!player.HasAppearanceLoaded() && os.clock() < deadline) task.wait(0.1);
    dress(character, def.id);
  }
  if (character) applySkin(character, player.GetAttribute(`Wearing_${def.id}`));
  return ok ? character : undefined;
}

function spawnFighter(player: Player, def: CharacterDef, at: CFrame) {
  // so the old body being swapped out doesn't count as dying
  bodies.delete(player);
  const character = loadBody(player, def);
  const humanoid = character?.WaitForChild("Humanoid", 5) as Humanoid | undefined;
  const root = character?.WaitForChild("HumanoidRootPart", 5) as BasePart | undefined;
  if (!character || !humanoid || !root) {
    warn(`${player.Name} spawned without a body (${def.id})`);
    return;
  }
  // roblox puts you on a SpawnLocation a moment after loading, move after that
  task.wait(0.3);

  humanoid.MaxHealth = def.health;
  humanoid.Health = def.health;
  // no passive regen, healing is what the abilities are for
  character.FindFirstChild("Health")?.Destroy();
  humanoid.DisplayName = def.side === "killer" ? def.name : `${player.DisplayName} (${def.name})`;
  character.SetAttribute("CharacterId", def.id);

  const spot = at.add(new Vector3(0, 4, 0));
  character.PivotTo(spot);
  root.AssemblyLinearVelocity = Vector3.zero;
  // a few seconds where nothing can touch you
  addStatus(character, "Invincible", 4);

  fighters.set(player, def);
  bodies.set(player, character);
  // admin nametags would give survivors away from across the map
  const tag = character.FindFirstChild("Nametag") as BillboardGui | undefined;
  if (tag && def.side === "killer") tag.Destroy();
  else if (tag) {
    tag.AlwaysOnTop = false;
    tag.MaxDistance = 45;
  }
  resetCooldowns(player);
  clearItems(player);

  // if they somehow end up under the map in the first few seconds, put them back
  task.spawn(() => {
    for (let i = 0; i < 20 && character.Parent; i++) {
      task.wait(0.25);
      if (root.Position.Y < at.Position.Y - 25) {
        character.PivotTo(spot);
        root.AssemblyLinearVelocity = Vector3.zero;
      }
    }
  });

  let gone = false;
  const out = () => {
    if (gone || bodies.get(player) !== character || !fighters.has(player) || player.GetAttribute("Escaped") === true) return;
    gone = true;
    fighters.delete(player);
    if (def.side === "survivor") {
      if (root.Parent) dropAll(player, root.Position);
      else clearItems(player);
      banner(`${player.DisplayName} died`);
      const killer = killerPlayer();
      if (killer) award(killer, 20);
    }
    task.delay(Players.RespawnTime, () => {
      if (player.Parent && !fighters.has(player)) setRole(player, "spectator");
    });
  };
  humanoid.Died.Once(out);
  // reset button, respawns, anything that swaps the body counts as out
  const swapped = player.CharacterAdded.Connect((other) => {
    if (other === character) return;
    swapped.Disconnect();
    out();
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
    const profile = getProfile(player);
    const equipped = side === "killer" ? profile?.killer : profile?.survivor;
    player.SetAttribute("Pick", equipped ?? charactersFor(side)[0].id);
  }

  match.SetAttribute("Killer", killer?.DisplayName ?? "Nobody");
  match.SetAttribute("KillerAs", killer?.GetAttribute("Pick") as string | undefined);
  setPhase("intro", SETTINGS.introTime);
  task.wait(SETTINGS.introTime);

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

  // don't start a round that already has a winner
  const solo = list.size() < 2;
  if (fighters.size() === 0 || (!solo && (!killerPlayer() || survivors().size() === 0))) {
    warn("round cancelled: somebody didn't spawn, check the warnings above");
    banner("Round cancelled, spawning broke");
    return;
  }

  const startingSurvivors = survivors().size();
  // your turn is used up
  if (killer) edit(killer, (profile) => (profile.malice = 1));
  const pointsBefore = new Map<Player, number>();
  for (const player of list) pointsBefore.set(player, getProfile(player)?.points ?? 0);

  const length = SETTINGS.baseTime + SETTINGS.perSurvivor * startingSurvivors;
  setPhase("round", length);
  match.SetAttribute("ExitsOpen", false);
  startTokens(map.tokens, math.clamp(startingSurvivors + 2, 3, 6), openExits);
  scatterItems(map.itemSpots, math.clamp(startingSurvivors + 3, 4, 7));

  let meterAt = os.clock() + SETTINGS.meterEvery;
  let openedSeen = false;
  forceEnd = false;

  while (!forceEnd) {
    task.wait(0.25);
    if (solo ? fighters.size() === 0 : !killerPlayer() || survivors().size() === 0) break;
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
  const killerGone = killer === undefined || killerPlayer() === undefined;
  setPhase("results", SETTINGS.resultsTime);

  const survivorsWon = lived > 0 || killerGone;
  const headline = solo ? "Test round over" : survivorsWon ? "Survivors win" : `${match.GetAttribute("Killer")} got everyone`;

  for (const player of list) {
    if (!player.Parent) continue;
    const isKiller = player === killer;
    // 10 for playing, 40 more for making it
    const made = player.GetAttribute("Escaped") === true || (fighters.has(player) && !isKiller);
    let malice = 0;
    if (!solo) {
      award(player, made ? 50 : 10);
      if (!isKiller) {
        malice = made ? 3 : 2;
        edit(player, (profile) => (profile.malice += malice));
      }
    }
    const profile = getProfile(player);
    effects.FireClient(player, "results", {
      headline,
      won: solo ? made : isKiller ? !survivorsWon : survivorsWon,
      points: (profile?.points ?? 0) - (pointsBefore.get(player) ?? 0),
      malice: profile?.malice ?? 1,
      gained: malice,
    });
  }

  if (survivorsWon && lived > 0 && !killerGone) confettiForAll();
  task.wait(SETTINGS.resultsTime);
}

function cleanup() {
  const wasIn: Player[] = [];
  for (const [player] of fighters) wasIn.push(player);
  fighters.clear();
  bodies.clear();

  clearTokens();
  unloadMap();
  resetTraps();
  resetHeldTokens();
  debrisFolder().ClearAllChildren();
  match.SetAttribute("LMS", false);
  match.SetAttribute("Killer", undefined);
  match.SetAttribute("KillerAs", undefined);

  for (const player of Players.GetPlayers()) {
    const needsRespawn = wasIn.includes(player) || player.GetAttribute("Role") === "killer";
    setRole(player, "spectator");
    resetCooldowns(player);
    clearItems(player);
    if (needsRespawn) task.spawn(() => player.LoadCharacterAsync());
  }
}

Players.PlayerAdded.Connect((player) => setRole(player, "spectator"));
for (const player of Players.GetPlayers()) setRole(player, "spectator");
startProfiles();
startAbilities();
startItems();
startDebug();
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
