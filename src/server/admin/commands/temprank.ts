import { getRoleRank, resolveTargetPlayers, type AdminCommandModule, type RoleName } from "./types";

const ASSIGNABLE_ROLES: RoleName[] = ["user", "contributor", "playtester", "tester", "moderator", "admin", "buddy", "developer"];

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
  execute: ({ executor, executorRole, args, log, getRole, setTempRole }) => {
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
    if (executorRole !== "developer" && getRoleRank(rawRole) >= getRoleRank(executorRole)) {
      log(`You cannot grant a rank equal to or higher than your own ("${executorRole}").`, "warn");
      return;
    }

    const rawDuration = tonumber(args.duration);
    const duration = rawDuration !== undefined && rawDuration > 0 ? math.floor(rawDuration) : undefined;

    const updated: string[] = [];
    const skipped: string[] = [];

    for (const target of targets) {
      const targetRole = getRole(target);
      if (executorRole !== "developer" && getRoleRank(targetRole) >= getRoleRank(executorRole)) {
        skipped.push(`${target.Name} (${targetRole})`);
        continue;
      }
      setTempRole(target, rawRole, duration);
      updated.push(target.Name);
    }

    if (skipped.size() > 0) {
      log(`Skipped ${skipped.join(", ")} (rank equal to or higher than yours).`, "warn");
    }

    if (updated.size() > 0) {
      const suffix = duration !== undefined ? ` for ${duration}s` : " until they leave";
      log(`Gave ${updated.join(", ")} temp rank "${rawRole}"${suffix}.`, "success");
    }
  },
};