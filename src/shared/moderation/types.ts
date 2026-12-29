/**
 * Shared moderation types and first-party-ready backend interface.
 *
 * Today, moderation persists locally via `DataStoreService` (with an in-memory
 * fallback when Studio API access is off). When you later stand up a first-party
 * backend (REST/gRPC/WebSocket), swap the adapter in `server/moderation/service.ts`
 * without touching commands, UI panels, or remote contracts.
 */

export type RoleName = "user" | "tester" | "moderator" | "admin" | "buddy" | "developer";

export type Permission =
  | "player.view"
  | "player.warn"
  | "player.kick"
  | "player.ban"
  | "player.note"
  | "reports.triage"
  | "audit.view"
  | "round.control"
  | "fun.silly"
  | "staff.temprank"
  | "data.edit"
  | "lab.access";

export const ROLE_RANK: Record<RoleName, number> = {
  user: 0,
  tester: 1,
  moderator: 2,
  admin: 3,
  buddy: 4,
  developer: 5,
};

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  user: [],
  tester: ["lab.access"],
  moderator: ["lab.access", "player.view", "player.warn", "player.kick", "player.note", "reports.triage", "audit.view"],
  admin: [
    "lab.access",
    "player.view",
    "player.warn",
    "player.kick",
    "player.ban",
    "player.note",
    "reports.triage",
    "audit.view",
    "round.control",
    "fun.silly",
  ],
  buddy: [
    "lab.access",
    "player.view",
    "player.warn",
    "player.kick",
    "player.ban",
    "player.note",
    "reports.triage",
    "audit.view",
    "round.control",
    "fun.silly",
    "staff.temprank",
  ],
  developer: [
    "lab.access",
    "player.view",
    "player.warn",
    "player.kick",
    "player.ban",
    "player.note",
    "reports.triage",
    "audit.view",
    "round.control",
    "fun.silly",
    "staff.temprank",
    "data.edit",
  ],
};

export function hasPermission(role: RoleName, perm: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(perm);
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
  handledById?: number;
  handledByName?: string;
  resolutionNote?: string;
}

export type ModActionType = "warn" | "kick" | "ban" | "unban" | "note" | "report_resolve" | "report_dismiss" | "temprank" | "data_edit";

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
  expiresAt?: number; // undefined = permanent
  caseId: string;
}

/**
 * Clean persistence contract so a future first-party server API can replace
 * Roblox DataStores without changing staff UI or moderation logic.
 */
export interface ModerationBackendAdapter {
  readonly kind: "datastore" | "memory" | "first_party_http";
  appendCase(entry: ModerationCase): boolean;
  getHistory(userId: number): ModerationCase[];
  appendAudit(entry: AuditLogEntry): boolean;
  getRecentAudit(limit: number): AuditLogEntry[];
  saveReport(report: PlayerReport): boolean;
  getReports(): PlayerReport[];
  setBan(record: BanRecord): boolean;
  clearBan(userId: number): boolean;
  getBan(userId: number): BanRecord | undefined;
}
