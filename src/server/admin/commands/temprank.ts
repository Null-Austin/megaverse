import { resolveTargetPlayers, type AdminCommandModule, type RoleName } from "./types";

const ASSIGNABLE_ROLES: RoleName[] = ["user", "moderator", "admin", "buddy"];

export const tempRankCommand: AdminCommandModule = {
  spec: {
    id: "temprank",
    name: "Temp Rank",
    permission: "buddy",
    description: "Temporarily give a player a rank (reverts automatically or on leave)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
      role: {
        type: "enum",
        label: "Rank",
        choices: ASSIGNABLE_ROLES,
        defaultValue: "moderator",
        required: true,
      },
      duration: {
        type: "number",
        label: "Duration (seconds, 0 = until leave)",
        defaultValue: 300,
      },
    },
  },
  execute: ({ executor, executorRole, args, log, setTempRole }) => {
    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found for Temp Rank.", "warn");
      return;
    }

    const rawRole = tostring(args.role ?? "").lower() as RoleName;
    if (!ASSIGNABLE_ROLES.includes(rawRole)) {
      log(`Invalid rank "${rawRole}". Choose: ${ASSIGNABLE_ROLES.join(", ")}`, "error");
      return;
    }

    // Prevent non-developers from assigning a rank equal to or higher than their own
    if (executorRole !== "developer" && rawRole === "buddy") {
      log("Only a developer can grant the buddy rank.", "warn");
      return;
    }

    const rawDuration = tonumber(args.duration);
    const duration = rawDuration !== undefined && rawDuration > 0 ? math.floor(rawDuration) : undefined;

    for (const target of targets) {
      setTempRole(target, rawRole, duration);
    }

    const suffix = duration !== undefined ? ` for ${duration}s` : " until they leave";
    log(`Gave ${targets.map((p) => p.Name).join(", ")} temp rank "${rawRole}"${suffix}.`, "success");
  },
};