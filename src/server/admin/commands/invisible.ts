import { resolveTargetPlayers, type AdminCommandModule } from "./types";

const ORIGINAL = "OriginalTransparency";

function setCharacterInvisible(character: Model, invisible: boolean) {
  for (const desc of character.GetDescendants()) {
    if (!desc.IsA("BasePart") && !desc.IsA("Decal")) continue;
    if (desc.Name === "HumanoidRootPart") continue;

    const original = desc.GetAttribute(ORIGINAL) as number | undefined;

    if (invisible) {
      if (original === undefined) desc.SetAttribute(ORIGINAL, desc.Transparency);
      desc.Transparency = 1;
    } else if (original !== undefined) {
      desc.Transparency = original;
      desc.SetAttribute(ORIGINAL, undefined);
    }
  }
}

export const invisibleCommand: AdminCommandModule = {
  spec: {
    id: "invisible",
    name: "Invisible",
    permission: "moderator",
    description: "Toggle character visibility for player(s)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
      enabled: { type: "boolean", label: "Invisible", defaultValue: true },
    },
  },
  execute: ({ executor, args, log }) => {
    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found for Invisible.", "warn");
      return;
    }

    const enabled = args.enabled === true;
    for (const target of targets) {
      if (target.Character) {
        setCharacterInvisible(target.Character, enabled);
      }
    }

    log(`Set invisible=${enabled} for ${targets.map((p) => p.Name).join(", ")}`, "success");
  },
};
