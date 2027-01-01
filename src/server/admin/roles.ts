import { Players, RunService } from "@rbxts/services";
import { getRoleRank, isStaffRole, ROLE_RANK, type RoleName } from "./commands/types";

export type { RoleName };
export { ROLE_RANK };

const DEVELOPER_IDS = new Set<number>([1583562257, 125122179]);
const BUDDY_IDS = new Set<number>([4812594508, 5251759102, 1668382014, 9990080253]);

// Temporary role overrides, kept separate from base roles so Studio/hardcoded devs can test lower ranks
// and expiration always reverts to the player's base role.
const tempRoles = new Map<number, RoleName>();
const tempRoleTokens = new Map<number, number>();

export function getBaseRole(player: Player): RoleName {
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

  return "user";
}

/** the rank of somebody who may not even be in this server */
export function getRoleByUserId(userId: number): RoleName {
  const online = Players.GetPlayerByUserId(userId);
  if (online) return getBaseRole(online);
  if ((game.CreatorId > 0 && userId === game.CreatorId) || DEVELOPER_IDS.has(userId)) return "developer";
  return BUDDY_IDS.has(userId) ? "buddy" : "user";
}

/** staff can only punish people below them. developers can punish anyone but other developers */
export function outranks(actor: Player, targetId: number): boolean {
  if (actor.UserId === targetId) return false;
  const online = Players.GetPlayerByUserId(targetId);
  // a temp rank protects, and so does the real one underneath it
  const theirs = math.max(
    getRoleRank(getRoleByUserId(targetId)),
    online ? getRoleRank(getRole(online)) : 0,
  );
  return getPlayerRank(actor) > theirs;
}

export function getRole(player: Player): RoleName {
  return tempRoles.get(player.UserId) ?? getBaseRole(player);
}

export function getRank(role: string): number {
  return getRoleRank(role);
}

/** Pull a player's numeric rank directly. */
export function getPlayerRank(player: Player): number {
  return getRoleRank(getRole(player));
}

export function hasRole(player: Player, required: RoleName): boolean {
  return getPlayerRank(player) >= getRoleRank(required);
}

export function isStaff(role: RoleName): boolean {
  return isStaffRole(role);
}

export function clearPlayerRoleState(userId: number) {
  tempRoles.delete(userId);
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

  tempRoles.set(userId, role);
  onSync(target);

  if (durationSeconds !== undefined && durationSeconds > 0) {
    task.delay(durationSeconds, () => {
      if (tempRoleTokens.get(userId) !== token) return;
      if (!target.IsDescendantOf(Players)) return;

      tempRoles.delete(userId);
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
  if (role === "tester") return "Tester";
  if (role === "playtester") return "Playtester";
  if (role === "contributor") return "Contributor";
  return "Player";
}