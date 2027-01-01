import { allowTeleport } from "../anticheat/engine";
import { Lighting, Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { SETTINGS } from "shared/game/settings";
import { getSlasherTeam, getSpectatorTeam, getSurvivorTeam } from "../Teams";
import { resetCooldowns, startAbilities } from "./abilities";
import { crashout, resetCrashout } from "./combat";
import { loadCharacterBody } from "./character-loader";
import { resetTokens as resetHeldTokens } from "./kits/bacon";
import { resetTraps } from "./kits/demobot";
import { clearItems, dropAll, scatterItems, startItems } from "./items";
import { startDebug } from "./debug";
import { clearTokens, fixTokens, startTokens } from "./tokens";
import { addStatus } from "./status";
import { startTnt } from "./tnt";
import { award, awardXp, edit, getProfile, startProfiles } from "../data/profile";
import { startPranks } from "../economy/pranks";
import { payRound } from "../economy/rewards";
import { startShop } from "../economy/shop";
import { startSplats } from "../economy/splats";
import { exitSpots, loadMap, openExits, unloadMap } from "./map";
import { afterKill, madeIt, survivorsWin } from "shared/game/rules";
import { confettiForAll } from "./silly";
import { banner, debrisFolder, effects, fighters, isAlive, killerPlayer, killerPlayers, match, rootOf, survivors } from "./state";

// poked by the admin commands
const control = new Instance("BindableEvent");
control.Name = "RoundControl";
control.Parent = ReplicatedStorage;

let forceStart = false;
let forceEnd = false;
let forcedKillers: Player[] = [];
let timeTweenToken = 0;
Workspace.Gravity = 205;
Lighting.LightingStyle = Enum.LightingStyle.Realistic;
Lighting.GlobalShadows = true;
Lighting.PrioritizeLightingQuality = true;

control.Event.Connect((action: unknown, who: unknown, extra: unknown) => {
  const inRound = match.GetAttribute("Phase") === "round";

  if (action === "time" && inRound && typeIs(who, "number")) {
    match.SetAttribute("EndsAt", Workspace.GetServerTimeNow() + who);
  } else if (action === "timeTween" && inRound) {
    const enabled = who === true;
    match.SetAttribute("TimeTween", enabled);
    const token = ++timeTweenToken;
    if (enabled) {
      task.spawn(() => {
        let direction = 1;
        while (match.GetAttribute("TimeTween") === true && token === timeTweenToken) {
          Lighting.ClockTime = (Lighting.ClockTime + direction * 0.12) % 24;
          if (Lighting.ClockTime >= 23.5) direction = -1;
          if (Lighting.ClockTime <= 0.5) direction = 1;
          task.wait(0.05);
        }
      });
    }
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
    if (def.side !== "killer" && fighters.get(who)?.side === "killer" && killerPlayers().size() <= 1 && Players.GetPlayers().size() > 1) return;
    resetCooldowns(who);
    setRole(who, def.side);
    spawnFighter(who, def, root.CFrame);
  } else if (action === "start") {
    forceStart = true;
    if (typeIs(who, "table")) {
      const picked: Player[] = [];
      for (const [, value] of pairs(who as Record<string, unknown>)) {
        if (typeIs(value, "Instance") && value.IsA("Player")) picked.push(value);
      }
      forcedKillers = picked;
    } else if (typeIs(who, "Instance") && who.IsA("Player")) {
      forcedKillers = [who];
    } else {
      forcedKillers = [];
    }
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

// staff on duty sit rounds out
function playing() {
  return Players.GetPlayers().filter((p) => p.GetAttribute("StaffMode") !== true);
}

function chooseKillers(list: Player[]): Player[] {
  const seen = new Set<Player>();
  const forced: Player[] = [];
  for (const player of forcedKillers) {
    if (list.includes(player) && !seen.has(player)) {
      seen.add(player);
      forced.push(player);
    }
  }
  if (forced.size() > 0) return forced;
  // testing alone: you are a survivor unless you picked yourself
  if (list.size() < 2) return [];
  // most malice goes next, ties are random (normal rounds only pick one killer)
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
  return [best[math.random(0, best.size() - 1)]];
}


// Track the body each fighter is currently meant to be in
const bodies = new Map<Player, Model>();

function addKillTime() {
  if (match.GetAttribute("Phase") !== "round" || match.GetAttribute("LastChance") === true) return;
  const endsAt = match.GetAttribute("EndsAt") as number;
  const longest = match.GetAttribute("MaxRoundTime") as number;
  match.SetAttribute("EndsAt", afterKill(endsAt, Workspace.GetServerTimeNow(), SETTINGS.killTime, longest));
}

function spawnFighter(player: Player, def: CharacterDef, at: CFrame) {
  // so the old body being swapped out doesn't count as dying
  bodies.delete(player);
  const character = loadCharacterBody(player, def);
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
  allowTeleport(player, 4);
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
        allowTeleport(player);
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
      for (const killer of killerPlayers()) award(killer, 20, `Erased ${player.DisplayName}`);
      for (const killer of killerPlayers()) edit(killer, (profile) => profile.kills++);
      addKillTime();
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
  if (match.GetAttribute("LMS") === true || startingSurvivors < 1 || killerPlayers().size() === 0) return;
  const alive = survivors();
  if (alive.size() !== 1) return;

  const last = alive[0];
  const killer = killerPlayer();
  const special = fighters.get(last)?.id === "Haylo" && killer !== undefined && fighters.get(killer)?.id === "DemoBot";

  match.SetAttribute("LMS", true);
  match.SetAttribute("LMSName", special ? "DISASSEMBLY" : "THE HUNT : MEGA FINAL");
  // a one on one starts in last-man-standing, so it keeps its full clock
  if (startingSurvivors > 1) match.SetAttribute("EndsAt", Workspace.GetServerTimeNow() + SETTINGS.lmsTime);
  banner(special ? "DISASSEMBLY" : "THE HUNT : MEGA FINAL");

  // highlight the survivor and killers so it actually ends
  for (const player of [last, ...killerPlayers()]) {
    const character = player?.Character;
    if (!character) continue;
    const mark = new Instance("Highlight");
    mark.FillTransparency = 1;
    mark.OutlineColor = player === killer ? Color3.fromRGB(255, 50, 50) : Color3.fromRGB(90, 200, 255);
    mark.Parent = character;
    task.delay(6, () => mark.Destroy());
  }
}

// the clock ran out: open the doors and make them run for it
function createExitFire(position: Vector3): BasePart {
  const fire = new Instance("Part");
  fire.Name = "ExitFire";
  fire.Size = new Vector3(2, 1, 2);
  fire.Position = position.add(new Vector3(0, 0.4, 0));
  fire.Anchored = true;
  fire.CanCollide = false;
  fire.CanTouch = false;
  fire.CanQuery = false;
  fire.Transparency = 1;
  fire.Parent = Workspace;

  const flames = new Instance("ParticleEmitter");
  flames.Texture = "rbxasset://textures/particles/fire_main.dds";
  flames.Rate = 34;
  flames.Lifetime = new NumberRange(0.45, 0.9);
  flames.Speed = new NumberRange(3, 7);
  flames.SpreadAngle = new Vector2(18, 18);
  flames.LightEmission = 0.8;
  flames.Color = new ColorSequence(Color3.fromRGB(255, 224, 122), Color3.fromRGB(236, 58, 24));
  flames.Size = new NumberSequence([new NumberSequenceKeypoint(0, 1.8), new NumberSequenceKeypoint(1, 0.1)]);
  flames.Transparency = new NumberSequence([new NumberSequenceKeypoint(0, 0.1), new NumberSequenceKeypoint(1, 1)]);
  flames.Parent = fire;

  const smoke = new Instance("Smoke");
  smoke.Color = Color3.fromRGB(72, 62, 58);
  smoke.Opacity = 0.25;
  smoke.RiseVelocity = 5;
  smoke.Size = 6;
  smoke.Parent = fire;

  const light = new Instance("PointLight");
  light.Color = Color3.fromRGB(255, 115, 40);
  light.Brightness = 2.2;
  light.Range = 16;
  light.Shadows = true;
  light.Parent = fire;
  task.spawn(() => {
    while (fire.Parent) {
      light.Brightness = math.random(16, 25) / 10;
      task.wait(math.random(8, 18) / 20);
    }
  });
  task.delay(SETTINGS.exitTime + 5, () => fire.Destroy());
  return fire;
}

function spreadExitFire(spawns: BasePart[]) {
  const exits = exitSpots();
  if (exits.size() === 0 || spawns.size() === 0) return;
  const exit = exits[0];
  const start = spawns.reduce((farthest, spawn) =>
    spawn.Position.sub(exit).Magnitude > farthest.Position.sub(exit).Magnitude ? spawn : farthest,
  ).Position;
  const distance = start.sub(exit).Magnitude;
  const steps = distance < 1 ? 0 : math.ceil(distance / 14);
  const interval = SETTINGS.exitTime / math.max(steps, 1);
  const fires: BasePart[] = [];

  task.spawn(() => {
    for (let step = 0; step <= steps; step++) {
      if (match.GetAttribute("LastChance") !== true || match.GetAttribute("Phase") !== "round") return;
      const progress = steps === 0 ? 0 : step / steps;
      const point = start.Lerp(exit, progress);
      const params = new RaycastParams();
      params.FilterType = Enum.RaycastFilterType.Exclude;
      const characters: Instance[] = [];
      for (const player of Players.GetPlayers()) {
        const character = player.Character;
        if (character) characters.push(character);
      }
      params.FilterDescendantsInstances = characters;
      const floor = Workspace.Raycast(point.add(new Vector3(0, 200, 0)), new Vector3(0, -400, 0), params);
      fires.push(createExitFire(floor?.Position ?? point));
      if (step < steps) task.wait(interval);
    }
  });

  task.spawn(() => {
    while (match.GetAttribute("LastChance") === true && match.GetAttribute("Phase") === "round") {
      for (const player of Players.GetPlayers()) {
        if (!isAlive(player)) continue;
        const root = rootOf(player);
        const humanoid = player.Character?.FindFirstChildOfClass("Humanoid");
        if (!root || !humanoid || humanoid.Health <= 0) continue;
        if (fires.some((fire) => fire.Parent && fire.Position.sub(root.Position).Magnitude < 7)) humanoid.TakeDamage(7);
      }
      task.wait(1);
    }
  });
}

function startLastChance(spawns: BasePart[]) {
  match.SetAttribute("LastChance", true);
  openExits();
  spreadExitFire(spawns);
  match.SetAttribute("EndsAt", Workspace.GetServerTimeNow() + SETTINGS.exitTime);
  banner("LAST CHANCE. Get out or get erased.");
}

// the killer gets told where the last one is, the survivors get told where the door is
function ping() {
  if (match.GetAttribute("LastChance") === true) {
    const spots = exitSpots();
    for (const player of survivors()) {
      for (const spot of spots) effects.FireClient(player, "ping", spot, "exit");
    }
  }
  const alive = survivors();
  if (match.GetAttribute("LMS") === true && alive.size() === 1) {
    const at = rootOf(alive[0])?.Position;
    if (at) for (const killer of killerPlayers()) effects.FireClient(killer, "ping", at, "prey");
  }
}

function runRound(list: Player[]) {
  const chosenKillers = chooseKillers(list);
  forcedKillers = [];
  const killerSet = new Set<Player>(chosenKillers);
  match.SetAttribute(
    "ChaseMusic",
    math.random(1, 100) === 1 ? SETTINGS.music.chaseRare : SETTINGS.music.chase,
  );

  for (const player of list) {
    player.SetAttribute("Escaped", false);
    const side: Side = killerSet.has(player) ? "killer" : "survivor";
    setRole(player, side);
    const profile = getProfile(player);
    const equipped = side === "killer" ? profile?.killer : profile?.survivor;
    player.SetAttribute("Pick", equipped ?? charactersFor(side)[0].id);
  }

  match.SetAttribute("Killer", chosenKillers.size() > 0 ? chosenKillers.map((k) => k.DisplayName).join(", ") : "Nobody");
  match.SetAttribute("KillerAs", chosenKillers[0]?.GetAttribute("Pick") as string | undefined);
  setPhase("intro", SETTINGS.introTime);
  task.wait(SETTINGS.introTime);

  const map = loadMap();
  if (!map || (chosenKillers.size() > 0 && chosenKillers.every((k) => !k.Parent))) return;

  setPhase("loading");
  match.SetAttribute("LMS", false);
  match.SetAttribute("LastChance", false);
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
  const allKillers = chosenKillers.size() > 0 && chosenKillers.size() >= list.size();
  if (fighters.size() === 0 || (!solo && !allKillers && (!killerPlayer() || survivors().size() === 0))) {
    warn("round cancelled: somebody didn't spawn, check the warnings above");
    banner("Round cancelled, spawning broke");
    return;
  }

  const startingSurvivors = survivors().size();
  // your turn is used up
  for (const killer of chosenKillers) edit(killer, (profile) => (profile.malice = 1));
  const pointsBefore = new Map<Player, number>();
  for (const player of list) pointsBefore.set(player, getProfile(player)?.points ?? 0);

  const matchPlayers = math.max(1, list.size());
  const length = SETTINGS.baseTime + SETTINGS.perSurvivor * startingSurvivors;
  const tokenCap = math.max(8, matchPlayers + 3);
  const cutPerToken = length / SETTINGS.tokensToZero;
  setPhase("round", length);
  match.SetAttribute("MaxRoundTime", length);
  match.SetAttribute("TokenTimeCut", math.round(cutPerToken));
  match.SetAttribute("ExitsOpen", false);
  startTokens(
    map.tokens,
    tokenCap,
    openExits,
    () => {
      // the last chance is a fixed window, a late repair can't shorten it
      if (match.GetAttribute("LastChance") === true) return;
      const now = Workspace.GetServerTimeNow();
      const endsAt = (match.GetAttribute("EndsAt") as number | undefined) ?? now;
      match.SetAttribute("EndsAt", math.max(now, endsAt - cutPerToken));
      banner(`Token fixed (-${math.round(cutPerToken)}s)`);
    },
  );
  scatterItems(map.itemSpots, math.clamp(startingSurvivors + 3, 4, 7));

  let meterAt = os.clock() + SETTINGS.meterEvery;
  let openedSeen = false;
  forceEnd = false;
  let timedOut = false;
  let pingAt = os.clock() + SETTINGS.pingEvery;

  while (!forceEnd) {
    task.wait(0.25);
    if (solo ? fighters.size() === 0 : !killerPlayer() || (!allKillers && survivors().size() === 0)) break;
    checkLms(startingSurvivors);

    if (!openedSeen && match.GetAttribute("ExitsOpen") === true) {
      openedSeen = true;
      banner("All tokens fixed — exits open");
    }

    if (os.clock() >= meterAt) {
      meterAt += SETTINGS.meterEvery;
      for (const player of survivors()) {
        const charges = (player.GetAttribute("Charges") as number | undefined) ?? 0;
        player.SetAttribute("Charges", math.min(SETTINGS.meterMax, charges + 1));
      }
    }

    if (os.clock() >= pingAt) {
      pingAt += SETTINGS.pingEvery;
      ping();
    }

    if (Workspace.GetServerTimeNow() >= (match.GetAttribute("EndsAt") as number)) {
      if (match.GetAttribute("LastChance") !== true && survivors().size() > 0) {
        startLastChance(map.survivorSpawns);
        pingAt = os.clock() + 1;
        continue;
      }
      timedOut = true;
      break;
    }
  }

  const alive = survivors().size();
  const escaped = (match.GetAttribute("Escaped") as number) ?? 0;
  const killerGone = chosenKillers.size() === 0 || killerPlayer() === undefined;
  setPhase("results", SETTINGS.resultsTime);

  const survivorsWon = survivorsWin({ escaped, alive, killerGone, timedOut });
  const headline = solo ? "Test round over" : survivorsWon ? "Survivors win" : `${match.GetAttribute("Killer")} got everyone`;

  for (const player of list) {
    if (!player.Parent) continue;
    const isKiller = killerSet.has(player);
    // 10 for playing, 40 more for making it
    const made = !isKiller && madeIt(player.GetAttribute("Escaped") === true, isAlive(player), timedOut && !killerGone);
    let malice = 0;
    if (!solo) {
      payRound(player, made);
      if (!isKiller) {
        malice = made ? 3 : 2;
        edit(player, (profile) => (profile.malice += malice));
      }
    }
    edit(player, (profile) => {
      profile.matches++;
      if (isKiller) {
        if (survivorsWon === false) profile.slasherWins++;
      } else if (survivorsWon) {
        profile.survivorWins++;
      }
    });
    const characterId = player.GetAttribute("Pick") as string | undefined;
    awardXp(player, isKiller ? 150 : made ? 300 : 100, characterId);
    const profile = getProfile(player);
    effects.FireClient(player, "results", {
      headline,
      won: solo ? made : isKiller ? !survivorsWon : survivorsWon,
      points: (profile?.points ?? 0) - (pointsBefore.get(player) ?? 0),
      malice: profile?.malice ?? 1,
      gained: malice,
    });
  }

  if (survivorsWon && alive + escaped > 0 && !killerGone) confettiForAll();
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
  match.SetAttribute("LastChance", false);
  match.SetAttribute("Killer", undefined);
  match.SetAttribute("KillerAs", undefined);
  match.SetAttribute("MaxRoundTime", undefined);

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
startShop();
startSplats();
startPranks();
startTnt();
startAbilities();
startItems();
startDebug();

task.spawn(() => {
  while (true) {
    forceStart = false;
    setPhase("waiting");
    while (playing().size() < SETTINGS.minPlayers && !forceStart) task.wait(1);

    setPhase("intermission", SETTINGS.intermission);
    const startAt = os.clock() + SETTINGS.intermission;
    while (os.clock() < startAt && !forceStart) task.wait(0.25);

    const list = playing();
    if (list.size() === 0 || (list.size() < SETTINGS.minPlayers && !forceStart)) continue;

    const [ok, err] = pcall(() => runRound(list));
    if (!ok) warn(`round broke: ${err}`);
    cleanup();
  }
});
