import { bringCommand } from "./bring";
import { invisibleCommand } from "./invisible";
import { killCommand } from "./kill";
import { tempRankCommand } from "./temprank";
import type { AdminCommandModule } from "./types";
import { fireworkCommand } from "./firework";

export const COMMAND_MODULES: AdminCommandModule[] = [
  killCommand,
  bringCommand,
  invisibleCommand,
  tempRankCommand,
  fireworkCommand
];

export const COMMAND_MAP = new Map<string, AdminCommandModule>(
  COMMAND_MODULES.map((mod) => [mod.spec.id, mod]),
);

export * from "./types";