import { Combat } from "server/combat";
import type { AdminCommandModule } from "./types";

const ACTIONS = ["restart", "enable", "disable"];

export const combatCommand: AdminCommandModule = {
  spec: {
    id: "combat",
    name: "Combat System",
    permission: "admin",
    danger: true,
    description: "Hot-swap the fighting system (removes weapons already handed out)",
    options: {
      action: { type: "enum", label: "Action", choices: ACTIONS, defaultValue: "restart", required: true },
    },
  },
  execute: ({ args, log }) => {
    const action = tostring(args.action ?? "").lower();
    if (!ACTIONS.includes(action)) {
      log(`Unknown action "${action}"`, "error");
      return;
    }
    if (action !== "enable") Combat.stop();
    if (action !== "disable") Combat.start();
    log(`Combat ${Combat.isRunning() ? "running" : "stopped"}`, "success");
  },
};
