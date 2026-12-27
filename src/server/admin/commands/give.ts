import { ServerStorage } from "@rbxts/services";
import { Combat } from "server/combat";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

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
    if (child.IsA("Tool") || (Combat.isRunning() && Combat.isWeapon(child))) {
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
    description: "Give one, multiple, or ALL tools from ServerStorage.Tools to player(s)",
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
      log("ServerStorage.Tools folder not found.", "error");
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
        if (!template || !(template.IsA("Tool") || Combat.isWeapon(template))) {
          log(`Tool "${toolName}" not found in ServerStorage.Tools.`, "warn");
          continue;
        }

        const alreadyHas =
          !allowDuplicates &&
          ((backpack && backpack.FindFirstChild(toolName) !== undefined) ||
            (character && character.FindFirstChild(toolName) !== undefined));

        if (alreadyHas) continue;

        if (template.IsA("Tool")) {
          const clone = template.Clone();
          clone.Parent = backpack ?? character;
          if (clone.Parent) givenCount += 1;
        } else if (Combat.give(target, toolName)) {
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
