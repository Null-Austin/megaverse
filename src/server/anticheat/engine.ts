import { HttpService, Players, RunService, Workspace } from "@rbxts/services";
import { isProtectedRole, type AntiCheatFlag, type RoleName } from "shared/moderation/types";
import { getRole } from "../admin/roles";

/**
 * Modular, behavior-first, evidence-accumulating Anti-Cheat engine.
 *
 * Design principles:
 *   - Behavior over detection: validates actual physics/movement envelopes
 *   - Evidence-based: every flag stores check name, confidence, and evidence string
 *   - Protected/loyal bypass: anyone with a non-"user" role bypasses flags/bans,
 *     while extreme teleport/desync rubberbanding stays available for sanity
 *   - Combined evidence + ban-wave queue: never permabans on a single isolated event
 *   - Per-server developer toggle: `setAcEnabled(false)` disables checks on this server
 */

export interface PlayerSimState {
  lastPos: Vector3;
  lastTime: number;
  airSeconds: number;
  graceUntil: number;
  remoteWindowStart: number;
  remoteCount: number;
}

export interface CheckContext {
  player: Player;
  root: BasePart;
  humanoid: Humanoid;
  state: PlayerSimState;
  dt: number;
  dist: number;
  horizSpeed: number;
  maxAllowedSpeed: number;
  protectedUser: boolean;
}

export type AcCheckFn = (ctx: CheckContext) => {
  flag?: Omit<AntiCheatFlag, "id" | "userId" | "userName" | "timestamp" | "serverId">;
  rubberband?: boolean;
};

let acEnabled = true;
const simStates = new Map<Player, PlayerSimState>();
const flagLogs = new Map<number, AntiCheatFlag[]>();
const confidenceScores = new Map<number, number>();
const banWaveQueue = new Map<number, { userName: string; score: number; reasons: string[]; queuedAt: number }>();

let onFlagCallback: ((flag: AntiCheatFlag) => void) | undefined;

export function setOnAcFlag(cb: (flag: AntiCheatFlag) => void) {
  onFlagCallback = cb;
}

export function isAcEnabled(): boolean {
  return acEnabled;
}

export function setAcEnabled(enabled: boolean) {
  acEnabled = enabled;
}

export function grantMovementGrace(player: Player, seconds: number) {
  const st = simStates.get(player);
  if (st) st.graceUntil = math.max(st.graceUntil, os.clock() + seconds);
}

export function getPlayerFlags(userId: number): AntiCheatFlag[] {
  return flagLogs.get(userId) ?? [];
}

export function getBanWaveQueue() {
  const out: { userId: number; userName: string; score: number; reasons: string[]; queuedAt: number }[] = [];
  for (const [userId, entry] of banWaveQueue) {
    out.push({ userId, ...entry });
  }
  return out;
}

export function clearBanWaveEntry(userId: number) {
  banWaveQueue.delete(userId);
}

const checks = new Map<string, AcCheckFn>();

export function registerCheck(name: string, fn: AcCheckFn) {
  checks.set(name, fn);
}

function recordFlag(
  player: Player,
  payload: Omit<AntiCheatFlag, "id" | "userId" | "userName" | "timestamp" | "serverId">,
) {
  const flag: AntiCheatFlag = {
    ...payload,
    id: `ac_${HttpService.GenerateGUID(false).sub(1, 8)}`,
    userId: player.UserId,
    userName: player.Name,
    timestamp: os.time(),
    serverId: game.JobId.size() > 0 ? game.JobId.sub(1, 8) : "studio",
  };

  const list = flagLogs.get(player.UserId) ?? [];
  list.insert(0, flag);
  while (list.size() > 40) list.pop();
  flagLogs.set(player.UserId, list);

  const prevScore = confidenceScores.get(player.UserId) ?? 0;
  const totalScore = prevScore + flag.confidence;
  confidenceScores.set(player.UserId, totalScore);

  // Queue into ban wave ONLY after combined multi-flag confidence exceeds threshold
  if (flag.category !== "visual" && list.size() >= 3 && totalScore >= 120) {
    const existing = banWaveQueue.get(player.UserId) ?? {
      userName: player.Name,
      score: 0,
      reasons: [],
      queuedAt: os.time(),
    };
    existing.score = totalScore;
    if (!existing.reasons.includes(flag.check)) existing.reasons.push(flag.check);
    banWaveQueue.set(player.UserId, existing);
  }

  onFlagCallback?.(flag);
}

// ---------------------------------------------------------------- default modular checks

registerCheck("speed_envelope", (ctx) => {
  if (ctx.horizSpeed > ctx.maxAllowedSpeed * 1.8 && ctx.dist > 14) {
    return {
      rubberband: true,
      flag: {
        check: "speed_envelope",
        category: "movement",
        confidence: ctx.horizSpeed > ctx.maxAllowedSpeed * 2.2 ? 45 : 22,
        evidence: `horiz=${math.round(ctx.horizSpeed)} max=${math.round(ctx.maxAllowedSpeed)}`,
      },
    };
  }
  return {};
});

registerCheck("teleport_delta", (ctx) => {
  const maxStep = math.max(70, ctx.maxAllowedSpeed * ctx.dt * 4);
  if (ctx.dist > maxStep) {
    return {
      rubberband: true,
      flag: {
        check: "teleport_delta",
        category: "movement",
        confidence: 40,
        evidence: `moved=${math.round(ctx.dist)}st in ${string.format("%.2f", ctx.dt)}s`,
      },
    };
  }
  return {};
});

registerCheck("cframe_fly", (ctx) => {
  const expected = ctx.horizSpeed * ctx.dt;
  const velocity = ctx.root.AssemblyLinearVelocity;
  const velocitySpeed = new Vector3(velocity.X, 0, velocity.Z).Magnitude;
  if (ctx.state.airSeconds > 1.2 && ctx.dist > 8 && velocitySpeed < expected * 0.25) {
    return {
      rubberband: true,
      flag: {
        check: "cframe_fly",
        category: "movement",
        confidence: 55,
        evidence: `pos_delta=${math.round(ctx.dist)} velocity=${math.round(velocitySpeed)}`,
      },
    };
  }
  return {};
});

registerCheck("sustained_air", (ctx) => {
  if (ctx.state.airSeconds > 6 && ctx.root.AssemblyLinearVelocity.Y >= -1.5) {
    return {
      flag: {
        check: "sustained_air",
        category: "movement",
        confidence: 30,
        evidence: `air=${string.format("%.1f", ctx.state.airSeconds)}s vy=${math.round(ctx.root.AssemblyLinearVelocity.Y)}`,
      },
    };
  }
  return {};
});

export function recordRemotePulse(player: Player, remoteName: string) {
  if (!acEnabled) return;
  const role = getRole(player) as RoleName;
  if (isProtectedRole(role)) return;

  const st = simStates.get(player);
  if (!st) return;

  const now = os.clock();
  if (now - st.remoteWindowStart > 2) {
    st.remoteWindowStart = now;
    st.remoteCount = 1;
    return;
  }
  st.remoteCount++;
  if (st.remoteCount > 35) {
    recordFlag(player, {
      check: "remote_rate",
      category: "remote",
      confidence: 20,
      evidence: `${st.remoteCount} calls/2s on ${remoteName}`,
    });
    st.remoteCount = 0;
  }
}

// Call right before the server moves someone on purpose (spawns, admin teleports, knockback),
// otherwise the move looks like a teleport hack and gets undone.
const exemptUntil = new Map<Player, number>();
export function allowTeleport(who: Player | Instance | undefined, seconds = 2.5) {
  if (!who) return;
  const player = who.IsA("Player") ? who : Players.GetPlayerFromCharacter(who);
  if (player) exemptUntil.set(player, os.clock() + seconds);
}

const strikes = new Map<Player, number>();
const lastBody = new Map<Player, Model>();

export function startAntiCheat() {
  Players.PlayerRemoving.Connect((p) => {
    simStates.delete(p);
    exemptUntil.delete(p);
    strikes.delete(p);
    lastBody.delete(p);
  });

  let acc = 0;
  RunService.Heartbeat.Connect((dt) => {
    acc += dt;
    if (acc < 0.35) return;
    const stepDt = acc;
    acc = 0;

    for (const player of Players.GetPlayers()) {
      const char = player.Character;
      const root = char?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
      const hum = char?.FindFirstChildOfClass("Humanoid");
      if (!char || !root || !hum || hum.Health <= 0) {
        simStates.delete(player);
        continue;
      }

      // a new body starts somewhere else, that isn't movement
      if (lastBody.get(player) !== char) {
        lastBody.set(player, char);
        simStates.delete(player);
        strikes.delete(player);
      }

      const now = os.clock();
      const prev = simStates.get(player);
      if (!prev) {
        simStates.set(player, {
          lastPos: root.Position,
          lastTime: now,
          airSeconds: 0,
          graceUntil: now + 3,
          remoteWindowStart: now,
          remoteCount: 0,
        });
        continue;
      }

      const role = getRole(player) as RoleName;
      const protectedUser = isProtectedRole(role);

      const delta = root.Position.sub(prev.lastPos);
      const horizDist = new Vector3(delta.X, 0, delta.Z).Magnitude;
      const horizSpeed = horizDist / math.max(stepDt, 0.05);
      const maxAllowed = math.max(hum.WalkSpeed, 30) * (char.GetAttribute("Fx_Speed") !== undefined ? 1.45 : 1.0) + 6;

      if (hum.FloorMaterial === Enum.Material.Air) prev.airSeconds += stepDt;
      else prev.airSeconds = 0;

      if (acEnabled && now >= prev.graceUntil && now >= (exemptUntil.get(player) ?? 0)) {
        const ctx: CheckContext = {
          player,
          root,
          humanoid: hum,
          state: prev,
          dt: stepDt,
          dist: delta.Magnitude,
          horizSpeed,
          maxAllowedSpeed: maxAllowed,
          protectedUser,
        };

        let shouldRubberband = false;
        for (const [, fn] of checks) {
          const res = fn(ctx);
          if (res.rubberband) shouldRubberband = true;
          if (res.flag && !protectedUser && (!res.rubberband || (strikes.get(player) ?? 0) >= 1 || delta.Magnitude > 120)) {
            recordFlag(player, res.flag);
          }
        }

        // one odd sample is usually lag. only a huge jump, or two in a row, gets pulled back
        const count = shouldRubberband ? (strikes.get(player) ?? 0) + 1 : 0;
        strikes.set(player, count);
        if (shouldRubberband && !protectedUser && (count >= 2 || delta.Magnitude > 120)) {
          root.CFrame = new CFrame(prev.lastPos);
          root.AssemblyLinearVelocity = Vector3.zero;
          continue;
        }
      }

      prev.lastPos = root.Position;
      prev.lastTime = now;
    }
  });
}
