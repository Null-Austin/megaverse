import { Players, RunService } from "@rbxts/services";
import type { RoleName } from "./commands";
export type { RoleName };

export const ROLE_RANK: Record<RoleName, number> = {
  user: 0,
  moderator: 1,
  admin: 2,
  buddy: 3,
  developer: 4, // Max role
};

const DEVELOPER_IDS = new Set<number>([1583562257, 125122179]);
const BUDDY_IDS = new Set<number>([4812594508, 5251759102, 1668382014, 9990080253]);

// Override / temp role storage (managed by admin.server.ts)
const playerRoles = new Map<number, RoleName>();
const tempRoleTokens = new Map<number, number>();

export function getRole(player: Player): RoleName {
  if (
    RunService.IsStudio() ||
    (game.CreatorId > 0 && player.UserId === game.CreatorId) ||
    DEVELOPER_IDS.has(player.UserId)
  ) {
    return "developer";
  }

  if (BUDDY_IDS.has(player.UserId)) {
    return "buddy";
  }

  return playerRoles.get(player.UserId) ?? "user";
}

export function getRank(role: string): number {
  return ROLE_RANK[role.lower() as RoleName] ?? 0;
}

/** Pull a player's numeric rank directly. */
export function getPlayerRank(player: Player): number {
  return getRank(getRole(player));
}

export function hasRole(player: Player, required: RoleName): boolean {
  return getPlayerRank(player) >= getRank(required);
}

export function isStaff(role: RoleName): boolean {
  return getRank(role) >= getRank("moderator");
}

export function setStoredRole(userId: number, role: RoleName) {
  playerRoles.set(userId, role);
}

export function clearPlayerRoleState(userId: number) {
  playerRoles.delete(userId);
  tempRoleTokens.delete(userId);
}

export function setTempRole(
  target: Player,
  role: RoleName,
  durationSeconds: number | undefined,
  onSync: (player: Player) => void,
  onExpireLog: (player: Player, message: string) => void,
) {
  const userId = target.UserId;
  const token = (tempRoleTokens.get(userId) ?? 0) + 1;
  tempRoleTokens.set(userId, token);

  playerRoles.set(userId, role);
  onSync(target);

  if (durationSeconds !== undefined && durationSeconds > 0) {
    task.delay(durationSeconds, () => {
      if (tempRoleTokens.get(userId) !== token) return;
      if (!target.IsDescendantOf(Players)) return;

      playerRoles.delete(userId);
      tempRoleTokens.delete(userId);
      onSync(target);
      onExpireLog(target, "Your temporary rank has expired.");
    });
  }
}

export function getRoleTag(player: Player): string {
  const role = getRole(player);
  if (role === "developer") return "Developer";
  if (role === "buddy") return "Buddy";
  if (role === "admin") return "Admin";
  if (role === "moderator") return "Mod";
  return "Player";
}