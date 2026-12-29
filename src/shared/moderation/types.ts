/**
 * Shared moderation, role, and anti-cheat types.
 * Roles distinguish external `playtester` (community testing place) from
 * internal `tester` (super/internal testing), plus `contributor`.
 */

export type RoleName =
  | "user"
  | "contributor"
  | "playtester"
  | "tester"
  | "moderator"
  | "admin"
  | "buddy"
  | "developer";

export type Permission =
  | "player.view"
  | "player.warn"
  | "player.kick"
  | "player.ban"
  | "player.note"
  | "reports.triage"
  | "modcall.receive"
  | "audit.view"
  | "round.control"
  | "fun.silly"
  | "staff.temprank"
  | "data.edit"
  | "server.announce"
  | "server.join_any"
  | "ac.manage"
  | "ac.bypass"
  | "lab.access";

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

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  user: [],
  contributor: ["ac.bypass"],
  playtester: ["ac.bypass"],
  tester: ["lab.access", "ac.bypass"],
  moderator: [
    "lab.access",
    "ac.bypass",
    "player.view",
    "player.warn",
    "player.kick",
    "player.note",
    "reports.triage",
    "modcall.receive",
    "audit.view",
    "server.join_any",
  ],
  admin: [
    "lab.access",
    "ac.bypass",
    "player.view",
    "player.warn",
    "player.kick",
    "player.ban",
    "player.note",
    "reports.triage",
    "modcall.receive",
    "audit.view",
    "round.control",
    "fun.silly",
    "server.announce",
    "server.join_any",
  ],
  buddy: [
    "lab.access",
    "ac.bypass",
    "player.view",
    "player.warn",
    "player.kick",
    "player.ban",
    "player.note",
    "reports.triage",
    "modcall.receive",
    "audit.view",
    "round.control",
    "fun.silly",
    "staff.temprank",
    "server.announce",
    "server.join_any",
  ],
  developer: [
    "lab.access",
    "ac.bypass",
    "player.view",
    "player.warn",
    "player.kick",
    "player.ban",
    "player.note",
    "reports.triage",
    "modcall.receive",
    "audit.view",
    "round.control",
    "fun.silly",
    "staff.temprank",
    "data.edit",
    "server.announce",
    "server.join_any",
    "ac.manage",
  ],
};

export function hasPermission(role: RoleName, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(perm);
}

export function isProtectedRole(role: RoleName): boolean {
  return role !== "user";
}

export type ReportCategory = "griefing" | "exploiting" | "harassment" | "bug" | "other";
export type ReportStatus = "open" | "reviewing" | "resolved" | "dismissed";

export interface PlayerReport {
  id: string;
  createdAt: number;
  serverId: string;
  reporterId: number;
  reporterName: string;
  targetId: number;
  targetName: string;
  category: ReportCategory;
  note: string;
  contextPhase: string;
  status: ReportStatus;
  kind?: "report" | "modcall";
  handledByName?: string;
}

export type ModActionType =
  | "warn"
  | "kick"
  | "ban"
  | "tempban"
  | "unban"
  | "note"
  | "server_note"
  | "ac_flag"
  | "ac_wave_ban"
  | "temprank"
  | "data_edit";

export interface ModerationCase {
  id: string;
  targetId: number;
  targetName: string;
  actorId: number;
  actorName: string;
  actorRole: RoleName;
  action: ModActionType;
  reason: string;
  durationSeconds?: number;
  createdAt: number;
  serverId: string;
}

export interface AntiCheatFlag {
  id: string;
  userId: number;
  userName: string;
  check: string;
  category: "movement" | "visual" | "injection" | "remote";
  confidence: number; // 0..100
  evidence: string;
  timestamp: number;
  serverId: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  serverId: string;
  actorId: number;
  actorName: string;
  actorRole: RoleName;
  action: string;
  targetId?: number;
  targetName?: string;
  detail: string;
  caseId?: string;
}

export interface BanRecord {
  userId: number;
  reason: string;
  actorId: number;
  actorName: string;
  createdAt: number;
  expiresAt?: number;
  caseId: string;
}
