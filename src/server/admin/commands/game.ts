import { allowTeleport } from "../../anticheat/engine";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { CHARACTERS } from "shared/game/characters";
import { SETTINGS } from "shared/game/settings";
import { num, rootOf, whoOption } from "./util";
import { resolveTargetPlayers, type AdminCommandModule, type CommandContext, type CommandOptionSpec, type RoleName } from "./types";
import { addStatus } from "../../game/status";

function control() {
  return ReplicatedStorage.FindFirstChild("RoundControl") as BindableEvent | undefined;
}

function inRound(log: CommandContext["log"]) {
  if (ReplicatedStorage.FindFirstChild("Match")?.GetAttribute("Phase") === "round") return true;
  log("No round running.", "warn");
  return false;
}

// most of these are "do X to each picked player"
function each(
  id: string,
  name: string,
  description: string,
  permission: RoleName,
  extra: Record<string, CommandOptionSpec>,
  run: (target: Player, args: Record<string, unknown>) => void,
): AdminCommandModule {
  return {
    spec: { id, name, description, permission, category: "game", options: { who: whoOption, ...extra } },
    execute: ({ executor, args, log }) => {
      const targets = resolveTargetPlayers(args.who, executor);
      if (targets.size() === 0) {
        log("Pick someone first.", "warn");
        return;
      }
      for (const target of targets) run(target, args);
      log(`${name}: ${targets.map((p) => p.Name).join(", ")}`, "success");
    },
  };
}

function roundOnly(
  id: string,
  name: string,
  description: string,
  options: Record<string, CommandOptionSpec>,
  run: (args: Record<string, unknown>) => void,
): AdminCommandModule {
  return {
    spec: { id, name, description, permission: "admin", category: "round", options },
    execute: ({ args, log }) => {
      if (!inRound(log)) return;
      run(args);
      log(name, "success");
    },
  };
}

const humanoidOf = (p: Player) => p.Character?.FindFirstChildOfClass("Humanoid");

export const gameCommands: AdminCommandModule[] = [
  each("heal", "Heal", "Back to full HP.", "moderator", {}, (target) => {
    const humanoid = humanoidOf(target);
    if (humanoid) humanoid.Health = humanoid.MaxHealth;
  }),
  each(
    "sethp",
    "Set HP",
    "Sets max and current HP.",
    "admin",
    { hp: { type: "number", label: "HP", defaultValue: 100 } },
    (target, args) => {
      const humanoid = humanoidOf(target);
      if (!humanoid) return;
      humanoid.MaxHealth = num(args.hp, 100, -1000000, 1000000);
      humanoid.Health = humanoid.MaxHealth;
    },
  ),
  each(
    "speed",
    "Speed",
    "1 is normal. Lasts until they respawn.",
    "admin",
    { mult: { type: "number", label: "Multiplier", defaultValue: 2 } },
    (target, args) => target.Character?.SetAttribute("AdminSpeed", num(args.mult, 1, 0, math.huge)),
  ),
  each(
    "weakness",
    "Weakness",
    "Makes 50% more damage apply to the target.",
    "admin",
    {
      duration: { type: "number", label: "Duration", defaultValue: 30 },
    },
    (target, args) => {
      const character = target.Character;
      if (character) addStatus(character, "Weakness", num(args.duration, 30, 1, 3600));
    },
  ),
  each(
    "jumpheight",
    "Jump Height",
    "Override a character's jump height.",
    "admin",
    { height: { type: "number", label: "Height", defaultValue: 7.2 } },
    (target, args) => target.Character?.SetAttribute("AdminJumpHeight", num(args.height, 7.2, 0, 100)),
  ),
  each(
    "doublejump",
    "Double Jump",
    "Set how many extra jumps a player gets.",
    "admin",
    { jumps: { type: "number", label: "Extra Jumps", defaultValue: 1 } },
    (target, args) => target.Character?.SetAttribute("DoubleJumpCount", math.floor(num(args.jumps, 1, 0, 10))),
  ),
  each(
    "vault",
    "Vault Settings",
    "Enable or disable vaulting and set the maximum height.",
    "admin",
    {
      enabled: { type: "boolean", label: "Enabled", defaultValue: true },
      height: { type: "number", label: "Max Height", defaultValue: 12.5 },
    },
    (target, args) => {
      const character = target.Character;
      if (!character) return;
      character.SetAttribute("VaultEnabled", args.enabled !== false);
      character.SetAttribute("MaxVaultHeight", num(args.height, 12.5, 0, 100));
    },
  ),
  each(
    "god",
    "God Mode",
    "Round attacks do nothing to them.",
    "admin",
    { on: { type: "boolean", label: "On", defaultValue: true } },
    (target, args) => target.Character?.SetAttribute("God", args.on === true),
  ),
  each(
    "freeze",
    "Freeze",
    "Stuck in place.",
    "moderator",
    { on: { type: "boolean", label: "Frozen", defaultValue: true } },
    (target, args) => {
      const root = rootOf(target);
      if (root) root.Anchored = args.on === true;
    },
  ),
  {
    spec: {
      id: "goto",
      name: "Go To",
      description: "Teleport yourself to someone.",
      permission: "moderator",
      category: "game",
      options: { who: whoOption },
    },
    execute: ({ executor, args, log }) => {
      const target = resolveTargetPlayers(args.who, executor)[0];
      const there = target ? rootOf(target) : undefined;
      const here = rootOf(executor);
      if (!there || !here) {
        log("Can't get there.", "warn");
        return;
      }
      allowTeleport(executor);
      here.CFrame = there.CFrame.add(new Vector3(3, 1, 0));
      log(`Went to ${target.Name}`, "success");
    },
  },
  {
    spec: {
      id: "become",
      name: "Become Character",
      description: "Swap character in the middle of a round.",
      permission: "admin",
      category: "round",
      options: {
        who: whoOption,
        character: { type: "enum", label: "Character", choices: CHARACTERS.map((c) => c.id), defaultValue: "DemoBot" },
      },
    },
    execute: ({ executor, args, log }) => {
      if (!inRound(log)) return;
      for (const target of resolveTargetPlayers(args.who, executor)) {
        control()?.Fire("become", target, args.character);
      }
      log("Swapping (the only killer can't turn survivor).", "success");
    },
  },
  roundOnly("settime", "Set Timer", "Seconds left in the round.",
    { seconds: { type: "number", label: "Seconds", defaultValue: 120 } },
    (args) => control()?.Fire("time", num(args.seconds, 120, 5, math.huge))),
  roundOnly("timetween", "Tween Time", "Accelerate Lighting day/night cycles until disabled.",
    { enabled: { type: "boolean", label: "Enabled", defaultValue: true } },
    (args) => control()?.Fire("timeTween", args.enabled === true)),
  roundOnly("friendlyfire", "Friendly Fire", "Toggle damage between players on the same side.",
    { enabled: { type: "boolean", label: "Enabled", defaultValue: false } },
    (args) => {
      const match = ReplicatedStorage.FindFirstChild("Match");
      match?.SetAttribute("FriendlyFire", args.enabled === true);
    }),
  roundOnly("cooldown", "Global Cooldown", "Multiply every ability cooldown for the server.",
    { multiplier: { type: "number", label: "Multiplier", defaultValue: 1 } },
    (args) => {
      const match = ReplicatedStorage.FindFirstChild("Match");
      match?.SetAttribute("CooldownMultiplier", num(args.multiplier, 1, 0.05, 100));
    }),
  roundOnly("fixtokens", "Fix All Tokens", "Every Mega Token, done.", {}, () => control()?.Fire("tokens")),
  roundOnly("openexits", "Open Exits", "Skip straight to running away.", {}, () => control()?.Fire("exits")),
  roundOnly("crashout", "Force Crashout", "Make the killer lose it.", {}, () => control()?.Fire("crashout")),
  {
    spec: {
      id: "refill",
      name: "Refill",
      description: "Resets cooldowns and fills Bacon's meter.",
      permission: "admin",
      category: "round",
      options: { who: whoOption },
    },
    execute: ({ executor, args, log }) => {
      const targets = resolveTargetPlayers(args.who, executor).filter((p) => Players.GetPlayers().includes(p));
      for (const target of targets) {
        for (let i = 0; i < 4; i++) target.SetAttribute(`Cd${i}`, undefined);
        target.SetAttribute("Charges", SETTINGS.meterMax);
      }
      log(`Refilled ${targets.size()}`, "success");
    },
  },
];
