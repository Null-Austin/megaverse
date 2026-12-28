import { bringCommand } from "./bring";
import { fireworkCommand } from "./firework";
import { giveCommand } from "./give";
import { invisibleCommand } from "./invisible";
import { killCommand } from "./kill";
import { poisonCommand } from "./poison";
import { r15Command, r6Command } from "./rig-commands";
import { tempRankCommand } from "./temprank";
import type { AdminCommandModule } from "./types";

export const COMMAND_MODULES: AdminCommandModule[] = [
  killCommand,
  bringCommand,
  invisibleCommand,
  tempRankCommand,
  fireworkCommand,
  giveCommand,
  poisonCommand,
  r6Command,
  r15Command
];

export const COMMAND_MAP = new Map<string, AdminCommandModule>(
  COMMAND_MODULES.map((mod) => [mod.spec.id, mod]),
);

export * from "./types";
