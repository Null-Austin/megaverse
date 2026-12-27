import { resolveTargetPlayers, type AdminCommandModule } from "./types";

export const killCommand: AdminCommandModule = {
  spec: {
    id: "kill",
    name: "Kill",
    permission: "admin",
    danger: true,
    description: "Kill selected player(s)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
    },
  },
  execute: ({ executor, args, log }) => {
    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found for Kill.", "warn");
      return;
    }

    for (const target of targets) {
      const humanoid = target.Character?.FindFirstChildOfClass("Humanoid");
      if (humanoid) humanoid.Health = 0;
    }

    log(`Killed ${targets.map((p) => p.Name).join(", ")}`, "success");
  },
};