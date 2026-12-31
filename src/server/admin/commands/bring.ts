import { allowTeleport } from "../../anticheat/engine";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

export const bringCommand: AdminCommandModule = {
  spec: {
    id: "bring",
    name: "Bring",
    permission: "moderator",
    description: "Teleport selected player(s) to you",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
    },
  },
  execute: ({ executor, args, log }) => {
    const senderRoot = executor.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (!senderRoot) {
      log("Your character has no HumanoidRootPart.", "error");
      return;
    }

    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found for Bring.", "warn");
      return;
    }

    for (const target of targets) {
      const targetRoot = target.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
      if (targetRoot) {
        allowTeleport(target);
        targetRoot.CFrame = senderRoot.CFrame.add(new Vector3(3, 0, 0));
      }
    }

    log(`Brought ${targets.map((p) => p.Name).join(", ")}`, "success");
  },
};
