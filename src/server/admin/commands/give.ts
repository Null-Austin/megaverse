import { InsertService, ServerStorage } from "@rbxts/services";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";
import { whoOption } from "./util";

const ALL_TOOLS_TOKEN = "ALL";

function getToolsFolder(): Folder | undefined {
  const exact = ServerStorage.FindFirstChild("tools");
  if (exact && exact.IsA("Folder")) return exact;

  const fallback = ServerStorage.FindFirstChild("Tools");
  if (fallback && fallback.IsA("Folder")) return fallback;

  return undefined;
}

export function getAvailableToolNames(): string[] {
  const folder = getToolsFolder();
  if (!folder) return [];

  const names: string[] = [];
  for (const child of folder.GetChildren()) {
    if (child.IsA("Tool")) {
      names.push(child.Name);
    }
  }
  names.sort((a, b) => a < b);
  return names;
}

function collectSelectedTools(raw: unknown, available: string[]): string[] {
  const picked: string[] = [];

  const addValue = (val: unknown) => {
    if (!typeIs(val, "string") || val.size() === 0) return;
    if (val.upper() === ALL_TOOLS_TOKEN) {
      for (const name of available) {
        if (!picked.includes(name)) picked.push(name);
      }
      return;
    }
    if (!picked.includes(val)) {
      picked.push(val);
    }
  };

  if (typeIs(raw, "table")) {
    for (const [, value] of pairs(raw as Record<string, unknown>)) {
      addValue(value);
    }
  } else {
    addValue(raw);
  }

  return picked;
}

export const giveCommand: AdminCommandModule = {
  spec: {
    id: "give",
    name: "Give Tool",
    permission: "admin",
    description: "Give one, multiple, or ALL tools from ServerStorage.tools to player(s)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
      tools: { type: "tools", label: "Tools", choices: [], required: true },
      stack: {
        type: "boolean",
        label: "Allow Duplicates",
        defaultValue: false,
      },
    },
  },
  execute: ({ executor, args, log }) => {
    const folder = getToolsFolder();
    if (!folder) {
      log("ServerStorage.tools folder not found.", "error");
      return;
    }

    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found for Give Tool.", "warn");
      return;
    }

    const availableTools = getAvailableToolNames();
    const requestedTools = collectSelectedTools(args.tools, availableTools);

    if (requestedTools.size() === 0) {
      log("Select at least one tool (or All) to give.", "warn");
      return;
    }

    const allowDuplicates = args.stack === true;
    let givenCount = 0;

    for (const target of targets) {
      const backpack = target.FindFirstChildOfClass("Backpack");
      const character = target.Character;

      for (const toolName of requestedTools) {
        const template = folder.FindFirstChild(toolName);
        if (!template || !template.IsA("Tool")) {
          log(`Tool "${toolName}" not found in ServerStorage.tools.`, "warn");
          continue;
        }

        const alreadyHas =
          !allowDuplicates &&
          ((backpack && backpack.FindFirstChild(toolName) !== undefined) ||
            (character && character.FindFirstChild(toolName) !== undefined));

        if (alreadyHas) continue;

        const clone = template.Clone();
        clone.Parent = backpack ?? character;
        if (clone.Parent) {
          givenCount += 1;
        }
      }
    }

    if (givenCount === 0) {
      log("No tools were given (check duplicates or target backpack).", "warn");
      return;
    }

    log(
      `Gave ${requestedTools.size()} tool(s) to ${targets.map((p) => p.Name).join(", ")}.`,
      "success",
    );
  },
};

function giveMarketplaceTool(player: Player, assetId: number, name: string): boolean {
  const [ok, loaded] = pcall(() => InsertService.LoadAsset(assetId));
  if (!ok || !loaded.IsA("Instance")) return false;
  const tool = loaded.FindFirstChildOfClass("Tool") ?? loaded.FindFirstChildWhichIsA("Tool", true);
  if (!tool) {
    loaded.Destroy();
    return false;
  }
  const clone = tool.Clone();
  clone.Name = name;
  clone.Parent = player.FindFirstChildOfClass("Backpack") ?? player.Character;
  loaded.Destroy();
  return clone.Parent !== undefined;
}

export const swordCommand: AdminCommandModule = {
  spec: {
    id: "sword",
    name: "Give Sword or Launcher",
    permission: "admin",
    description: "Give Sword (47433) or Rocket Launcher (47637).",
    options: {
      who: whoOption,
      weapon: { type: "enum", label: "Weapon", choices: ["Sword", "RocketLauncher"], defaultValue: "Sword" },
    },
  },
  execute: ({ executor, args, log }) => {
    const targets = resolveTargetPlayers(args.who, executor);
    const weapon = args.weapon === "RocketLauncher" ? "RocketLauncher" : "Sword";
    const assetId = weapon === "Sword" ? 47433 : 47637;
    let given = 0;
    for (const target of targets) if (giveMarketplaceTool(target, assetId, weapon)) given++;
    log(given > 0 ? `Gave ${weapon} to ${given} player(s).` : "Could not load that asset.", given > 0 ? "success" : "error");
  },
};

export const randomToolCommand: AdminCommandModule = {
  spec: {
    id: "randomtool",
    name: "Give Random Tool",
    permission: "admin",
    description: "Give each target a random tool from ServerStorage.tools.",
    options: { who: whoOption },
  },
  execute: ({ executor, args, log }) => {
    const folder = getToolsFolder();
    if (!folder) {
      log("ServerStorage.tools folder not found.", "error");
      return;
    }
    const tools = getAvailableToolNames();
    if (tools.size() === 0) {
      log("No tools are available.", "warn");
      return;
    }
    let given = 0;
    for (const target of resolveTargetPlayers(args.who, executor)) {
      const tool = folder.FindFirstChild(tools[math.random(0, tools.size() - 1)]);
      if (!tool || !tool.IsA("Tool")) continue;
      const clone = tool.Clone();
      clone.Parent = target.FindFirstChildOfClass("Backpack") ?? target.Character;
      if (clone.Parent) given++;
    }
    log(given > 0 ? `Gave a random tool to ${given} player(s).` : "No tools were given.", given > 0 ? "success" : "warn");
  },
};
