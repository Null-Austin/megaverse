import { Players } from "@rbxts/services";

export type RoleName = "user" | "contributor" | "playtester" | "tester" | "moderator" | "admin" | "buddy" | "developer";

export const ROLE_RANK: Record<RoleName, number> = {
  user: 0,
  contributor: 1,
  playtester: 2,
  tester: 3,
  moderator: 4,
  admin: 5,
  buddy: 6,
  developer: 7,
};

export function getRoleRank(role: string): number {
  return ROLE_RANK[role.lower() as RoleName] ?? 0;
}

export function isStaffRole(role: RoleName): boolean {
  return getRoleRank(role) >= getRoleRank("moderator");
}

export type LogLevel = "info" | "success" | "warn" | "error";

export interface CommandOptionSpec {
  type: "players" | "player" | "boolean" | "number" | "string" | "enum" | "tools";
  label: string;
  choices?: string[];
  required?: boolean;
  defaultValue?: boolean | number | string;
}

export interface CommandSpec {
  id: string;
  name: string;
  permission: RoleName;
  description: string;
  danger?: boolean;
  category?: string;
  options: Record<string, CommandOptionSpec>;
}

export interface CommandContext {
  executor: Player;
  executorRole: RoleName;
  args: Record<string, unknown>;
  log: (message: string, level: LogLevel) => void;
  getRole: (player: Player) => RoleName;
  setTempRole: (target: Player, role: RoleName, durationSeconds?: number) => void;
}

export interface AdminCommandModule {
  spec: CommandSpec;
  execute: (ctx: CommandContext) => void;
}

export function resolveTargetPlayers(rawWho: unknown, fallbackSender: Player): Player[] {
  if (typeIs(rawWho, "table")) {
    const targets: Player[] = [];
    for (const [, value] of pairs(rawWho as Record<string, unknown>)) {
      if (typeIs(value, "string")) {
        const found = Players.FindFirstChild(value) as Player | undefined;
        if (found) targets.push(found);
      }
    }
    return targets;
  }
  if (typeIs(rawWho, "string")) {
    const found = Players.FindFirstChild(rawWho) as Player | undefined;
    return found ? [found] : [];
  }
  return [fallbackSender];
}