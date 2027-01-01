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
  type: "players" | "player" | "boolean" | "number" | "string" | "enum" | "tools" | "assets";
  label: string;
  placeholder?: string;
  choices?: string[];
  required?: boolean;
  defaultValue?: boolean | number | string | string[];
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

function pushUnique(targets: Player[], seen: Set<Player>, player: Player) {
  if (!seen.has(player)) {
    seen.add(player);
    targets.push(player);
  }
}

function resolveToken(token: string, fallbackSender: Player, targets: Player[], seen: Set<Player>) {
  const trimmed = token.gsub("^%s+", "")[0].gsub("%s+$", "")[0];
  if (trimmed === "") return;
  const q = trimmed.lower();
  if (q === "me" || q === "@me") {
    pushUnique(targets, seen, fallbackSender);
    return;
  }
  if (q === "all" || q === "@all") {
    for (const p of Players.GetPlayers()) pushUnique(targets, seen, p);
    return;
  }
  if (q === "others" || q === "@others") {
    for (const p of Players.GetPlayers()) {
      if (p !== fallbackSender) pushUnique(targets, seen, p);
    }
    return;
  }
  const exact = Players.FindFirstChild(trimmed) as Player | undefined;
  if (exact) {
    pushUnique(targets, seen, exact);
    return;
  }
  const all = Players.GetPlayers();
  const match =
    all.find((p) => p.Name.lower() === q) ??
    all.find((p) => p.Name.lower().sub(1, q.size()) === q || p.DisplayName.lower().sub(1, q.size()) === q);
  if (match) pushUnique(targets, seen, match);
}

export function resolveTargetPlayers(rawWho: unknown, fallbackSender: Player): Player[] {
  const targets: Player[] = [];
  const seen = new Set<Player>();
  if (typeIs(rawWho, "table")) {
    for (const [, value] of pairs(rawWho as Record<string, unknown>)) {
      if (typeIs(value, "string")) {
        for (const part of value.split(",")) {
          resolveToken(part, fallbackSender, targets, seen);
        }
      }
    }
    return targets;
  }
  if (typeIs(rawWho, "string")) {
    for (const part of rawWho.split(",")) {
      resolveToken(part, fallbackSender, targets, seen);
    }
    return targets;
  }
  return [fallbackSender];
}