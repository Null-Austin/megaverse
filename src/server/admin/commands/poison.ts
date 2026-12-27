import { applyPoison } from "server/gameplay/poison";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

export const poisonCommand: AdminCommandModule = {
  spec: {
    id: "poison",
    name: "Poison",
    permission: "admin",
    danger: true,
    description: "Poison selected player(s)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
    },
  },
  execute: ({ executor, args, log }) => {
    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found to poison.", "warn");
      return;
    }

    for (const target of targets) {
      const humanoid = target.Character?.FindFirstChildOfClass("Humanoid");
      if (humanoid) applyPoison(humanoid);
    }

    log(`Poisoned ${targets.map((p) => p.Name).join(", ")}`, "success");
  },
};