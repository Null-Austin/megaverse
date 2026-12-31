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
    description: "Skip the intermission. Works alone for testing. Pick one or more players to be killers.",
    options: {
      killer: { type: "players", label: "Killers", choices: [] },
    },
  },
  execute: ({ executor, args, log }) => {
    const killers = args.killer !== undefined ? resolveTargetPlayers(args.killer, executor) : [];
    control()?.Fire("start", killers);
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
