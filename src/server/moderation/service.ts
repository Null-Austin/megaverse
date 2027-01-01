import { DataStoreService, HttpService, MessagingService, Players, ReplicatedStorage, TeleportService } from "@rbxts/services";
import {
  hasPermission,
  type Permission,
  isProtectedRole,
  type AntiCheatFlag,
  type AuditLogEntry,
  type BanRecord,
  type ModActionType,
  type ModerationCase,
  type PlayerReport,
  type ReportCategory,
  type RoleName,
} from "shared/moderation/types";
import { getRole, outranks } from "../admin/roles";
import { filterText } from "../text-filter";
import {
  clearBanWaveEntry,
  getBanWaveQueue,
  getPlayerFlags,
  isAcEnabled,
  setAcEnabled,
  setOnAcFlag,
  startAntiCheat,
} from "../anticheat/engine";
import { decodeEnvelope, encodeEnvelope } from "../data/crypto";

const STORE_BANS = "mv_mod_bans_v2";
const STORE_LOGS = "mv_mod_logs_v2";
const STORE_AUDIT = "mv_mod_audit_v2";
const ANNOUNCE_TOPIC = "mv_global_announce_v1";

function newId(prefix: string): string {
  return `${prefix}_${HttpService.GenerateGUID(false).sub(1, 8)}`;
}

function srvId(): string {
  return game.JobId.size() > 0 ? game.JobId.sub(1, 8) : "studio";
}

const memHistory = new Map<number, ModerationCase[]>();
const memAudit: AuditLogEntry[] = [];
const memReports: PlayerReport[] = [];
const sessionBans = new Map<number, string>();
const memBans = new Map<number, BanRecord>();

const [okBans, bansStore] = pcall(() => DataStoreService.GetDataStore(STORE_BANS));
const [okLogs, logsStore] = pcall(() => DataStoreService.GetDataStore(STORE_LOGS));
const [okAudit, auditStore] = pcall(() => DataStoreService.GetDataStore(STORE_AUDIT));
const useStore = okBans && okLogs && okAudit;

function appendCase(entry: ModerationCase) {
  const list = memHistory.get(entry.targetId) ?? [];
  list.insert(0, entry);
  while (list.size() > 80) list.pop();
  memHistory.set(entry.targetId, list);
  if (!useStore) return;

  pcall(() =>
    (logsStore as DataStore).UpdateAsync(`u_${entry.targetId}`, (old) => {
      const [ok, dec] = decodeEnvelope<ModerationCase[]>(old);
      const arr = ok && dec ? dec : [];
      arr.insert(0, entry);
      while (arr.size() > 80) arr.pop();
      return $tuple(encodeEnvelope(arr));
    }),
  );
}

function getHistory(userId: number): ModerationCase[] {
  if (useStore) {
    const [ok, raw] = pcall(() => (logsStore as DataStore).GetAsync(`u_${userId}`)[0]);
    if (ok && raw !== undefined) {
      const [decOk, arr] = decodeEnvelope<ModerationCase[]>(raw);
      if (decOk && arr) return arr;
    }
  }
  return memHistory.get(userId) ?? [];
}

function appendAudit(entry: AuditLogEntry) {
  memAudit.insert(0, entry);
  while (memAudit.size() > 120) memAudit.pop();
  if (!useStore) return;
  pcall(() =>
    (auditStore as DataStore).UpdateAsync("recent", (old) => {
      const [ok, dec] = decodeEnvelope<AuditLogEntry[]>(old);
      const arr = ok && dec ? dec : [];
      arr.insert(0, entry);
      while (arr.size() > 120) arr.pop();
      return $tuple(encodeEnvelope(arr));
    }),
  );
}

function getRecentAudit(limit: number): AuditLogEntry[] {
  let src = memAudit;
  if (useStore) {
    const [ok, raw] = pcall(() => (auditStore as DataStore).GetAsync("recent")[0]);
    if (ok && raw !== undefined) {
      const [decOk, arr] = decodeEnvelope<AuditLogEntry[]>(raw);
      if (decOk && arr) src = arr;
    }
  }
  const out: AuditLogEntry[] = [];
  for (let i = 0; i < math.min(limit, src.size()); i++) out.push(src[i]);
  return out;
}

export function setBanRecord(record: BanRecord) {
  memBans.set(record.userId, record);
  if (!useStore) return;
  pcall(() => (bansStore as DataStore).SetAsync(`b_${record.userId}`, encodeEnvelope(record)));
}

export function clearBanRecord(userId: number) {
  memBans.delete(userId);
  if (!useStore) return;
  pcall(() => (bansStore as DataStore).RemoveAsync(`b_${userId}`));
}

export function getBanRecord(userId: number): BanRecord | undefined {
  if (useStore) {
    const [ok, raw] = pcall(() => (bansStore as DataStore).GetAsync(`b_${userId}`)[0]);
    if (ok && raw !== undefined) {
      const [decOk, rec] = decodeEnvelope<BanRecord>(raw);
      if (decOk && rec) {
        if (rec.expiresAt !== undefined && os.time() > rec.expiresAt) {
          clearBanRecord(userId);
          return undefined;
        }
        return rec;
      }
    }
  }
  const localBan = memBans.get(userId);
  if (localBan && localBan.expiresAt !== undefined && os.time() > localBan.expiresAt) {
    memBans.delete(userId);
    return undefined;
  }
  return localBan;
}

function recordCase(
  actor: Player,
  targetId: number,
  targetName: string,
  action: ModActionType,
  reason: string,
  durationSeconds?: number,
): ModerationCase {
  const entry: ModerationCase = {
    id: newId("c"),
    targetId,
    targetName,
    actorId: actor.UserId,
    actorName: actor.Name,
    actorRole: getRole(actor) as RoleName,
    action,
    reason,
    durationSeconds,
    createdAt: os.time(),
    serverId: srvId(),
  };
  appendCase(entry);
  appendAudit({
    id: newId("a"),
    timestamp: os.time(),
    serverId: srvId(),
    actorId: actor.UserId,
    actorName: actor.Name,
    actorRole: entry.actorRole,
    action,
    targetId,
    targetName,
    detail: reason,
    caseId: entry.id,
  });
  return entry;
}

function broadcastLocal(text: string) {
  const fx = ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined;
  fx?.FireAllClients("banner", text);
}

/** staff mode tools write into the same audit trail as the desk */
export function logStaffAction(actor: Player, action: string, target?: Player) {
  appendAudit({
    id: newId("a"),
    timestamp: os.time(),
    serverId: game.JobId,
    actorId: actor.UserId,
    actorName: actor.Name,
    actorRole: getRole(actor) as RoleName,
    action,
    targetId: target?.UserId,
    targetName: target?.Name,
    detail: action,
  });
}

const ACTION_PERMISSION = new Map<ModActionType, Permission>([
  ["warn", "player.warn"],
  ["kick", "player.kick"],
  ["ban", "player.ban"],
  ["tempban", "player.ban"],
  ["unban", "player.ban"],
  ["note", "player.note"],
]);

export function startModerationService() {
  const folder = new Instance("Folder");
  folder.Name = "ModerationRemotes";
  folder.Parent = ReplicatedStorage;

  const submitReport = new Instance("RemoteFunction");
  submitReport.Name = "SubmitReport";
  submitReport.Parent = folder;

  const submitModcall = new Instance("RemoteFunction");
  submitModcall.Name = "SubmitModcall";
  submitModcall.Parent = folder;

  const staffQuery = new Instance("RemoteFunction");
  staffQuery.Name = "StaffQuery";
  staffQuery.Parent = folder;

  // Hook AC flags into per-user dossiers automatically
  setOnAcFlag((flag: AntiCheatFlag) => {
    appendCase({
      id: flag.id,
      targetId: flag.userId,
      targetName: flag.userName,
      actorId: 0,
      actorName: "AC",
      actorRole: "developer",
      action: "ac_flag",
      reason: `[${flag.check} ${flag.confidence}%] ${flag.evidence}`,
      createdAt: flag.timestamp,
      serverId: flag.serverId,
    });
  });
  startAntiCheat();

  // Cross-server global announcements
  pcall(() =>
    MessagingService.SubscribeAsync(ANNOUNCE_TOPIC, (msg) => {
      if (typeIs(msg.Data, "string")) broadcastLocal(msg.Data);
    }),
  );

  // Enforce active bans on join (both session-only server bans and persisted bans)
  Players.PlayerAdded.Connect((player) => {
    const srvReason = sessionBans.get(player.UserId);
    if (srvReason !== undefined) {
      player.Kick(`Removed from this server\nReason: ${srvReason}`);
      return;
    }
    const ban = getBanRecord(player.UserId);
    if (!ban) return;
    const expiresLabel = ban.expiresAt ? os.date("%Y-%m-%d %H:%M UTC", ban.expiresAt) : "Permanent";
    player.Kick(`Removed from game\nReason: ${ban.reason}\nExpires: ${expiresLabel}\nRef: ${ban.caseId}`);
  });

  const cooldown = new Map<Player, number>();
  Players.PlayerRemoving.Connect((p) => cooldown.delete(p));
  const validCats = new Set<string>(["griefing", "exploiting", "harassment", "bug", "other"]);

  submitReport.OnServerInvoke = (reporter, targetName: unknown, category: unknown, note: unknown) => {
    if (os.clock() - (cooldown.get(reporter) ?? 0) < 15) return { ok: false, message: "Wait a moment." };
    if (!typeIs(targetName, "string") || !typeIs(category, "string") || !validCats.has(category)) {
      return { ok: false, message: "Invalid input." };
    }
    cooldown.set(reporter, os.clock());
    const target = Players.FindFirstChild(targetName) as Player | undefined;
    const phase = (ReplicatedStorage.FindFirstChild("Match")?.GetAttribute("Phase") as string | undefined) ?? "lobby";
    const rep: PlayerReport = {
      id: newId("r"),
      createdAt: os.time(),
      serverId: srvId(),
      reporterId: reporter.UserId,
      reporterName: reporter.Name,
      targetId: target ? target.UserId : 0,
      targetName: target ? target.Name : targetName.sub(1, 20),
      category: category as ReportCategory,
      note: typeIs(note, "string") ? (filterText(note.sub(1, 240), reporter.UserId) ?? "(couldn't be filtered)") : "",
      contextPhase: phase,
      status: "open",
      kind: "report",
    };
    memReports.insert(0, rep);
    while (memReports.size() > 80) memReports.pop();
    return { ok: true, message: `Sent (${rep.id}).` };
  };

  submitModcall.OnServerInvoke = (caller, reason: unknown) => {
    if (os.clock() - (cooldown.get(caller) ?? 0) < 30) return { ok: false, message: "Wait before calling again." };
    cooldown.set(caller, os.clock());
    const text =
      typeIs(reason, "string") && reason.size() > 0
        ? (filterText(reason.sub(1, 200), caller.UserId) ?? "(message couldn't be filtered)")
        : "Assistance requested";
    const phase = (ReplicatedStorage.FindFirstChild("Match")?.GetAttribute("Phase") as string | undefined) ?? "lobby";
    const call: PlayerReport = {
      id: newId("mc"),
      createdAt: os.time(),
      serverId: srvId(),
      reporterId: caller.UserId,
      reporterName: caller.Name,
      targetId: caller.UserId,
      targetName: caller.Name,
      category: "other",
      note: text,
      contextPhase: phase,
      status: "open",
      kind: "modcall",
    };
    memReports.insert(0, call);
    while (memReports.size() > 80) memReports.pop();

    // Silently notify online staff only
    const fx = ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined;
    for (const p of Players.GetPlayers()) {
      if (hasPermission(getRole(p) as RoleName, "modcall.receive")) {
        fx?.FireClient(p, "banner", `[ModCall] ${caller.Name}: ${text}`);
      }
    }
    return { ok: true, message: `Modcall sent (${call.id}).` };
  };

  staffQuery.OnServerInvoke = (staff, action: unknown, payload: unknown) => {
    const role = getRole(staff) as RoleName;
    if (!hasPermission(role, "player.view")) return { ok: false, message: "Denied." };

    if (action === "overview") {
      return {
        ok: true,
        backend: useStore ? "encrypted-ds" : "memory",
        acEnabled: isAcEnabled(),
        reports: hasPermission(role, "reports.triage") ? [...memReports] : [],
        audit: hasPermission(role, "audit.view") ? getRecentAudit(40) : [],
        banWave: hasPermission(role, "ac.manage") ? getBanWaveQueue() : [],
      };
    }

    if (action === "dossier" && typeIs(payload, "number")) {
      const targetPlayer = Players.GetPlayerByUserId(payload);
      const targetRole = targetPlayer ? (getRole(targetPlayer) as RoleName) : "user";
      return {
        ok: true,
        userId: payload,
        protectedUser: isProtectedRole(targetRole),
        ban: getBanRecord(payload),
        history: getHistory(payload),
        flags: getPlayerFlags(payload),
      };
    }

    if (action === "act" && typeIs(payload, "table")) {
      const req = payload as {
        targetId?: number;
        targetName?: string;
        kind?: ModActionType;
        reason?: string;
        durationSeconds?: number;
        hideAdmin?: boolean;
        announce?: boolean;
        serverOnly?: boolean;
      };
      if (!typeIs(req.targetId, "number") || !typeIs(req.targetName, "string") || !typeIs(req.kind, "string")) {
        return { ok: false, message: "Missing fields." };
      }
      if (!ACTION_PERMISSION.has(req.kind)) return { ok: false, message: "Unknown action." };
      if (!hasPermission(role, ACTION_PERMISSION.get(req.kind)!)) return { ok: false, message: "Denied." };
      if (req.kind !== "note" && !outranks(staff, req.targetId)) {
        return { ok: false, message: "You don't outrank them." };
      }
      // a temp ban with no length would quietly be a permanent one
      if (req.kind === "tempban" && !(typeIs(req.durationSeconds, "number") && req.durationSeconds > 0)) {
        return { ok: false, message: "Pick how long." };
      }
      const targetName = Players.GetPlayerByUserId(req.targetId)?.Name ?? req.targetName.sub(1, 20);
      const typed = typeIs(req.reason, "string") && req.reason.size() > 0 ? req.reason.sub(1, 200) : "No reason";
      const reason = filterText(typed, staff.UserId) ?? "No reason";
      const hideAdmin = req.hideAdmin === true;
      const actorLabel = hideAdmin ? "Staff" : staff.Name;

      const entry = recordCase(staff, req.targetId, targetName, req.kind, reason, req.durationSeconds);
      const online = Players.GetPlayerByUserId(req.targetId);
      const fx = ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined;

      if (req.kind === "warn" && online) {
        fx?.FireClient(online, "banner", `Warning: ${reason}`);
      } else if (req.kind === "kick" && online) {
        online.Kick(`Kicked\nBy: ${actorLabel}\nReason: ${reason}\nRef: ${entry.id}`);
      } else if (req.kind === "ban" || req.kind === "tempban") {
        const expiresAt =
          req.kind === "tempban" && req.durationSeconds && req.durationSeconds > 0
            ? os.time() + req.durationSeconds
            : undefined;
        if (req.serverOnly === true) {
          sessionBans.set(req.targetId, reason);
        } else {
          setBanRecord({
            userId: req.targetId,
            reason,
            actorId: staff.UserId,
            actorName: staff.Name,
            createdAt: os.time(),
            expiresAt,
            caseId: entry.id,
          });
        }
        if (online) {
          const scope = req.serverOnly === true ? "Server-Banned" : "Banned";
          online.Kick(`${scope}\nBy: ${actorLabel}\nReason: ${reason}\nRef: ${entry.id}`);
        }
      } else if (req.kind === "unban") {
        sessionBans.delete(req.targetId);
        clearBanRecord(req.targetId);
      }

      if (req.announce === true && (req.kind === "warn" || req.kind === "kick" || req.kind === "ban" || req.kind === "tempban")) {
        const verb = req.kind === "warn" ? "warned" : req.kind === "kick" ? "kicked" : "banned";
        broadcastLocal(`${targetName} was ${verb}${hideAdmin ? "" : ` by ${staff.Name}`}.`);
      }

      return { ok: true, message: `${req.kind} logged (${entry.id}).`, entry };
    }

    if (action === "triage" && typeIs(payload, "table")) {
      if (!hasPermission(role, "reports.triage")) return { ok: false, message: "Denied." };
      const req = payload as { reportId?: string; status?: "resolved" | "dismissed" };
      const found = memReports.find((r) => r.id === req.reportId);
      if (!found || (req.status !== "resolved" && req.status !== "dismissed")) return { ok: false, message: "Not found." };
      found.status = req.status;
      found.handledByName = staff.Name;
      return { ok: true, message: `Marked ${req.status}.` };
    }

    if (action === "toggle_ac" && typeIs(payload, "boolean")) {
      if (!hasPermission(role, "ac.manage")) return { ok: false, message: "Denied." };
      setAcEnabled(payload);
      appendAudit({
        id: newId("a"),
        timestamp: os.time(),
        serverId: srvId(),
        actorId: staff.UserId,
        actorName: staff.Name,
        actorRole: role,
        action: payload ? "ac_enable" : "ac_disable",
        detail: `Anti-cheat ${payload ? "enabled" : "disabled"} for this server.`,
      });
      return { ok: true, acEnabled: isAcEnabled(), message: `AC ${payload ? "ON" : "OFF"}` };
    }

    if (action === "execute_wave") {
      if (!hasPermission(role, "ac.manage")) return { ok: false, message: "Denied." };
      const queue = getBanWaveQueue();
      for (const item of queue) {
        const reason = `AC Wave (${item.reasons.join(", ")})`;
        const entry = recordCase(staff, item.userId, item.userName, "ac_wave_ban", reason, 86400 * 7);
        setBanRecord({
          userId: item.userId,
          reason,
          actorId: staff.UserId,
          actorName: "AC Wave",
          createdAt: os.time(),
          expiresAt: os.time() + 86400 * 7,
          caseId: entry.id,
        });
        const online = Players.GetPlayerByUserId(item.userId);
        if (online) online.Kick(`Suspended (7d)\nRef: ${entry.id}`);
        clearBanWaveEntry(item.userId);
      }
      return { ok: true, message: `Executed wave (${queue.size()} accounts).` };
    }

    if (action === "announce" && typeIs(payload, "table")) {
      if (!hasPermission(role, "server.announce")) return { ok: false, message: "Denied." };
      const req = payload as { text?: string; global?: boolean };
      if (!req.text || req.text.size() === 0) return { ok: false, message: "Empty text." };
      const clean = filterText(req.text.sub(1, 180), staff.UserId);
      if (clean === undefined) return { ok: false, message: "Couldn't filter that, not sent." };
      if (req.global) {
        const [ok] = pcall(() => MessagingService.PublishAsync(ANNOUNCE_TOPIC, clean));
        if (!ok) broadcastLocal(clean);
      } else {
        broadcastLocal(clean);
      }
      appendAudit({
        id: newId("a"),
        timestamp: os.time(),
        serverId: srvId(),
        actorId: staff.UserId,
        actorName: staff.Name,
        actorRole: role,
        action: req.global ? "announce_global" : "announce_local",
        detail: clean,
      });
      return { ok: true, message: req.global ? "Broadcast sent." : "Server banner sent." };
    }

    if (action === "join_user" && typeIs(payload, "string")) {
      if (!hasPermission(role, "server.join_any")) return { ok: false, message: "Denied." };
      let targetId = tonumber(payload);
      if (targetId === undefined) {
        const [ok, id] = pcall(() => Players.GetUserIdFromNameAsync(payload));
        if (!ok) return { ok: false, message: "User not found." };
        targetId = id;
      }
      const [ok, cur, , placeId, jobId] = pcall(() => TeleportService.GetPlayerPlaceInstanceAsync(targetId!));
      if (!ok || !jobId || placeId === undefined) return { ok: false, message: "User not in an active server." };
      if (cur) return { ok: false, message: "Already in this server." };
      pcall(() => TeleportService.TeleportToPlaceInstance(placeId, jobId, staff));
      return { ok: true, message: `Teleporting to ${payload}...` };
    }

    return { ok: false, message: "Unknown action." };
  };
}
