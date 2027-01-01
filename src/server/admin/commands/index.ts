import { bringCommand } from "./bring";
import { fireworkCommand } from "./firework";
import { giveCommand, randomToolCommand, swordCommand } from "./give";
import { invisibleCommand } from "./invisible";
import { killCommand } from "./kill";
import { poisonCommand } from "./poison";
import { gameCommands } from "./game";
import { sillyCommands } from "./silly";
import { endRoundCommand, startRoundCommand } from "./round";
import { r15Command, r6Command } from "./rig-commands";
import { tempRankCommand } from "./temprank";
import type { AdminCommandModule } from "./types";
import { loadModuleCommand } from "./iy";
import { insertCommand } from "./insert";

export const COMMAND_MODULES: AdminCommandModule[] = [
  killCommand,
  bringCommand,
  invisibleCommand,
  tempRankCommand,
  fireworkCommand,
  giveCommand,
  swordCommand,
  randomToolCommand,
  poisonCommand,
  r6Command,
  r15Command,
  startRoundCommand,
  endRoundCommand,
  ...gameCommands,
  ...sillyCommands,
  loadModuleCommand,
  insertCommand
];

export const COMMAND_MAP = new Map<string, AdminCommandModule>(
  COMMAND_MODULES.map((mod) => [mod.spec.id, mod]),
);

export * from "./types";
