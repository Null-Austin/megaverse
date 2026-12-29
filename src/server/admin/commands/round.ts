import { ReplicatedStorage } from "@rbxts/services";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

function control() {
  return ReplicatedStorage.FindFirstChild("RoundControl") as BindableEvent | undefined;
}

export const startRoundCommand: AdminCommandModule = {
  spec: {
    id: "startround",
    name: "Start Round",
    category: "round",
    permission: "admin",
    description: "Skip the intermission. Works alone for testing. Pick someone to be the killer.",
    options: {
      killer: { type: "players", label: "Killer", choices: [] },
    },
  },
  execute: ({ executor, args, log }) => {
    const killer = args.killer !== undefined ? resolveTargetPlayers(args.killer, executor)[0] : undefined;
    control()?.Fire("start", killer);
    log("Starting a round.", "success");
  },
};

export const endRoundCommand: AdminCommandModule = {
  spec: {
    id: "endround",
    name: "End Round",
    category: "round",
    permission: "admin",
    danger: true,
    description: "Ends the current round.",
    options: {},
  },
  execute: ({ log }) => {
    control()?.Fire("end");
    log("Ending the round.", "success");
  },
};
