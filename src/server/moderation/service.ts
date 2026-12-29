import { DataStoreService, HttpService, Players, ReplicatedStorage } from "@rbxts/services";
import {
  hasPermission,
  type AuditLogEntry,
  type BanRecord,
  type ModActionType,
  type ModerationBackendAdapter,
  type ModerationCase,
  type PlayerReport,
  type ReportCategory,
  type RoleName,
} from "shared/moderation/types";
import { getRole } from "../admin/roles";

/**
 * Moderation Service with clean adapter boundary.
 * Swap `createDefaultAdapter()` with a first-party HTTP adapter when ready —
 * commands, UI, reports, history, and audit logging stay unchanged.
 */

const STORE_BANS = "megaverse_mod_bans_v1";
const STORE_HISTORY = "megaverse_mod_history_v1";
const STORE_AUDIT = "megaverse_mod_audit_v1";

function newId(prefix: string): string {
  return `${prefix}_${HttpService.GenerateGUID(false).sub(1, 8)}`;
}

function serverId(): string {
  return game.JobId.size() > 0 ? game.JobId.sub(1, 8) : "studio";
}

function createDefaultAdapter(): ModerationBackendAdapter {
  const memHistory = new Map<number, ModerationCase[]>();
  const memAudit: AuditLogEntry[] = [];
  const memReports: PlayerReport[] = [];
  const memBans = new Map<number, BanRecord>();

  const [okBans, bansStore] = pcall(() => DataStoreService.GetDataStore(STORE_BANS));
  const [okHist, histStore] = pcall(() => DataStoreService.GetDataStore(STORE_HISTORY));
  const [okAudit, auditStore] = pcall(() => DataStoreService.GetDataStore(STORE_AUDIT));

  const useStore = okBans && okHist && okAudit;
  if (!useStore) {
    warn("[moderation] DataStore unavailable — running in-memory fallback for this session.");
  }

  return {
    kind: useStore ? "datastore" : "memory",

    appendCase(entry: ModerationCase) {
      const list = memHistory.get(entry.targetId) ?? [];
      list.insert(0, entry);
      while (list.size() > 50) list.pop();
      memHistory.set(entry.targetId, list);

      if (!useStore) return true;
      const [ok] = pcall(() =>
        (histStore as DataStore).UpdateAsync(`u_${entry.targetId}`, (old) => {
          const arr = typeIs(old, "table") ? (old as ModerationCase[]) : [];
          arr.insert(0, entry);
          while (arr.size() > 50) arr.pop();
          return $tuple(arr);
        }),
      );
      return ok;
    },

    getHistory(userId: number) {
      if (useStore) {
        const [ok, raw] = pcall(() => (histStore as DataStore).GetAsync(`u_${userId}`)[0]);
        if (ok && typeIs(raw, "table")) return raw as ModerationCase[];
      }
      return memHistory.get(userId) ?? [];
    },

    appendAudit(entry: AuditLogEntry) {
      memAudit.insert(0, entry);
      while (memAudit.size() > 100) memAudit.pop();

      if (!useStore) return true;
      const [ok] = pcall(() =>
        (auditStore as DataStore).UpdateAsync("recent", (old) => {
          const arr = typeIs(old, "table") ? (old as AuditLogEntry[]) : [];
          arr.insert(0, entry);
          while (arr.size() > 100) arr.pop();
          return $tuple(arr);
        }),
      );
      return ok;
    },

    getRecentAudit(limit: number) {
      let source = memAudit;
      if (useStore) {
        const [ok, raw] = pcall(() => (auditStore as DataStore).GetAsync("recent")[0]);
        if (ok && typeIs(raw, "table")) source = raw as AuditLogEntry[];
      }
      const out: AuditLogEntry[] = [];
      for (let i = 0; i < math.min(limit, source.size()); i++) out.push(source[i]);
      return out;
    },

    saveReport(report: PlayerReport) {
      const idx = memReports.findIndex((r) => r.id === report.id);
      if (idx >= 0) memReports[idx] = report;
      else memReports.insert(0, report);
      while (memReports.size() > 60) memReports.pop();
      return true;
    },

    getReports() {
      return [...memReports];
    },

    setBan(record: BanRecord) {
      memBans.set(record.userId, record);
      if (!useStore) return true;
      const [ok] = pcall(() => (bansStore as DataStore).SetAsync(`b_${record.userId}`, record));
      return ok;
    },

    clearBan(userId: number) {
      memBans.delete(userId);
      if (!useStore) return true;
      const [ok] = pcall(() => (bansStore as DataStore).RemoveAsync(`b_${userId}`));
      return ok;
    },

    getBan(userId: number) {
      if (useStore) {
        const [ok, raw] = pcall(() => (bansStore as DataStore).GetAsync(`b_${userId}`)[0]);
        if (ok && typeIs(raw, "table")) {
          const rec = raw as BanRecord;
          if (rec.expiresAt !== undefined && os.time() > rec.expiresAt) {
            this.clearBan(userId);
            return undefined;
          }
          return rec;
        }
      }
      const localBan = memBans.get(userId);
      if (localBan && localBan.expiresAt !== undefined && os.time() > localBan.expiresAt) {
        memBans.delete(userId);
        return undefined;
      }
      return localBan;
    },
  };
}

let adapter: ModerationBackendAdapter = createDefaultAdapter();

export function setModerationAdapter(nextAdapter: ModerationBackendAdapter) {
  adapter = nextAdapter;
}

export function getModerationAdapterKind() {
  return adapter.kind;
}

export function logAudit(
  actor: Player,
  action: string,
  detail: string,
  target?: { id: number; name: string },
  caseId?: string,
) {
  adapter.appendAudit({
    id: newId("aud"),
    timestamp: os.time(),
    serverId: serverId(),
    actorId: actor.UserId,
    actorName: actor.Name,
    actorRole: getRole(actor) as RoleName,
    action,
    targetId: target?.id,
    targetName: target?.name,
    detail,
    caseId,
  });
}

export function recordCase(
  actor: Player,
  targetId: number,
  targetName: string,
  action: ModActionType,
  reason: string,
  durationSeconds?: number,
): ModerationCase {
  const entry: ModerationCase = {
    id: newId("case"),
    targetId,
    targetName,
    actorId: actor.UserId,
    actorName: actor.Name,
    actorRole: getRole(actor) as RoleName,
    action,
    reason,
    durationSeconds,
    createdAt: os.time(),
    serverId: serverId(),
  };
  adapter.appendCase(entry);
  logAudit(actor, action, reason, { id: targetId, name: targetName }, entry.id);
  return entry;
}

export function startModerationService() {
  const folder = new Instance("Folder");
  folder.Name = "ModerationRemotes";
  folder.Parent = ReplicatedStorage;

  const submitReport = new Instance("RemoteFunction");
  submitReport.Name = "SubmitReport";
  submitReport.Parent = folder;

  const staffQuery = new Instance("RemoteFunction");
  staffQuery.Name = "StaffQuery";
  staffQuery.Parent = folder;

  const reportCooldown = new Map<Player, number>();

  // Enforce active bans on join
  Players.PlayerAdded.Connect((player) => {
    const ban = adapter.getBan(player.UserId);
    if (!ban) return;
    const expiresLabel = ban.expiresAt ? os.date("%Y-%m-%d %H:%M UTC", ban.expiresAt) : "Permanent";
    player.Kick(`Megaverse — Removed from server\nReason: ${ban.reason}\nExpires: ${expiresLabel}\nCase: ${ban.caseId}`);
  });

  Players.PlayerRemoving.Connect((p) => reportCooldown.delete(p));

  const validCats = new Set<string>(["griefing", "exploiting", "harassment", "bug", "other"]);

  submitReport.OnServerInvoke = (reporter, targetName: unknown, category: unknown, note: unknown) => {
    if (os.clock() - (reportCooldown.get(reporter) ?? 0) < 20) {
      return { ok: false, message: "Wait a moment before sending another report." };
    }
    if (!typeIs(targetName, "string") || !typeIs(category, "string") || !validCats.has(category)) {
      return { ok: false, message: "Pick a valid player and category." };
    }
    const cleanNote = typeIs(note, "string") ? note.sub(1, 240) : "";
    const target = Players.FindFirstChild(targetName) as Player | undefined;
    const phase = (ReplicatedStorage.FindFirstChild("Match")?.GetAttribute("Phase") as string | undefined) ?? "lobby";

    const report: PlayerReport = {
      id: newId("rep"),
      createdAt: os.time(),
      serverId: serverId(),
      reporterId: reporter.UserId,
      reporterName: reporter.Name,
      targetId: target ? target.UserId : 0,
      targetName: target ? target.Name : targetName,
      category: category as ReportCategory,
      note: cleanNote,
      contextPhase: phase,
      status: "open",
    };
    adapter.saveReport(report);
    reportCooldown.set(reporter, os.clock());
    return { ok: true, message: `Report logged (${report.id}). Staff can see it now.` };
  };

  staffQuery.OnServerInvoke = (staff, action: unknown, payload: unknown) => {
    const role = getRole(staff) as RoleName;
    if (action === "overview") {
      if (!hasPermission(role, "player.view")) return { ok: false, message: "Staff only." };
      return {
        ok: true,
        backend: adapter.kind,
        reports: hasPermission(role, "reports.triage") ? adapter.getReports() : [],
        audit: hasPermission(role, "audit.view") ? adapter.getRecentAudit(30) : [],
      };
    }

    if (action === "history" && typeIs(payload, "number")) {
      if (!hasPermission(role, "player.view")) return { ok: false, message: "Staff only." };
      return { ok: true, history: adapter.getHistory(payload) };
    }

    if (action === "act" && typeIs(payload, "table")) {
      const req = payload as {
        targetId?: number;
        targetName?: string;
        kind?: ModActionType;
        reason?: string;
        durationSeconds?: number;
      };
      if (!req.targetId || !req.targetName || !req.kind) {
        return { ok: false, message: "Missing target or action." };
      }
      const reason = typeIs(req.reason, "string") && req.reason.size() > 0 ? req.reason.sub(1, 200) : "No reason given";

      if (req.kind === "warn" && !hasPermission(role, "player.warn")) return { ok: false, message: "No warn permission." };
      if (req.kind === "kick" && !hasPermission(role, "player.kick")) return { ok: false, message: "No kick permission." };
      if ((req.kind === "ban" || req.kind === "unban") && !hasPermission(role, "player.ban")) {
        return { ok: false, message: "No ban permission." };
      }
      if (req.kind === "note" && !hasPermission(role, "player.note")) return { ok: false, message: "No note permission." };

      const entry = recordCase(staff, req.targetId, req.targetName, req.kind, reason, req.durationSeconds);
      const online = Players.GetPlayerByUserId(req.targetId);

      if (req.kind === "warn" && online) {
        const fx = ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined;
        fx?.FireClient(online, "banner", `Staff warning: ${reason}`);
      } else if (req.kind === "kick" && online) {
        online.Kick(`Removed by staff\nReason: ${reason}\nCase: ${entry.id}`);
      } else if (req.kind === "ban") {
        const expiresAt = req.durationSeconds && req.durationSeconds > 0 ? os.time() + req.durationSeconds : undefined;
        adapter.setBan({
          userId: req.targetId,
          reason,
          actorId: staff.UserId,
          actorName: staff.Name,
          createdAt: os.time(),
          expiresAt,
          caseId: entry.id,
        });
        if (online) online.Kick(`Banned by staff\nReason: ${reason}\nCase: ${entry.id}`);
      } else if (req.kind === "unban") {
        adapter.clearBan(req.targetId);
      }

      return { ok: true, message: `Logged ${req.kind} (${entry.id}).`, entry };
    }

    if (action === "triage" && typeIs(payload, "table")) {
      if (!hasPermission(role, "reports.triage")) return { ok: false, message: "No triage permission." };
      const req = payload as { reportId?: string; status?: "resolved" | "dismissed"; note?: string };
      const found = adapter.getReports().find((r) => r.id === req.reportId);
      if (!found || (req.status !== "resolved" && req.status !== "dismissed")) {
        return { ok: false, message: "Report not found." };
      }
      found.status = req.status;
      found.handledById = staff.UserId;
      found.handledByName = staff.Name;
      found.resolutionNote = req.note;
      adapter.saveReport(found);
      logAudit(staff, req.status === "resolved" ? "report_resolve" : "report_dismiss", found.note, {
        id: found.targetId,
        name: found.targetName,
      });
      return { ok: true, message: `Marked ${req.status}.` };
    }

    return { ok: false, message: "Unknown action." };
  };
}
