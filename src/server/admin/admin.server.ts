import { Players, ReplicatedStorage } from "@rbxts/services";
import {
  COMMAND_MAP,
  COMMAND_MODULES,
  getRoleRank,
  type CommandOptionSpec,
  type CommandSpec,
  type LogLevel,
  type RoleName,
} from "./commands";
import { getAvailableToolNames } from "./commands/give";
import { clearPlayerRoleState, getBaseRole, getRole, hasRole, isStaff, setTempRole } from "./roles";

// Remotes setup
const remotesFolder = new Instance("Folder");
remotesFolder.Name = "AdminRemotes";
remotesFolder.Parent = ReplicatedStorage;

const adminEvent = new Instance("RemoteEvent");
adminEvent.Name = "AdminCommandEvent";
adminEvent.Parent = remotesFolder;

const stateEvent = new Instance("RemoteEvent");
stateEvent.Name = "AdminStateEvent";
stateEvent.Parent = remotesFolder;

const devRoleEvent = new Instance("RemoteEvent");
devRoleEvent.Name = "DevSwitchRole";
devRoleEvent.Parent = remotesFolder;

const VALID_ROLES = new Set<string>(["user", "contributor", "playtester", "tester", "moderator", "admin", "buddy", "developer"]);


function getPlayerNames(): string[] {
  return Players.GetPlayers().map((p) => p.Name);
}

function buildCommandsForRole(role: RoleName): CommandSpec[] {
  const rawToolNames = getAvailableToolNames();
  const toolChoices = rawToolNames.size() > 0 ? ["All", ...rawToolNames] : [];
  const rank = getRoleRank(role);
  const playerNames = getPlayerNames();

  return COMMAND_MODULES.filter((mod) => rank >= getRoleRank(mod.spec.permission)).map((mod) => {
    const filteredOptions: Record<string, CommandOptionSpec> = {};
    for (const [key, opt] of pairs(mod.spec.options)) {
      if (opt.type === "players" || opt.type === "player") {
        filteredOptions[key] = { ...opt, choices: playerNames };
      } else if (key === "tool" || key === "tools") {
        filteredOptions[key] = { ...opt, choices: toolChoices };
      } else {
        filteredOptions[key] = { ...opt };
      }
    }

    return {
      id: mod.spec.id,
      name: mod.spec.name,
      permission: mod.spec.permission,
      description: mod.spec.description,
      danger: mod.spec.danger,
      category: mod.spec.category ?? "players",
      options: filteredOptions,
    };
  });
}

function sendInit(player: Player) {
  const role = getRole(player);
  player.SetAttribute("IsBaseDev", getBaseRole(player) === "developer");
  player.SetAttribute("CurrentRole", role);

  if (!isStaff(role)) {
    stateEvent.FireClient(player, "unauthorized", { role });
    return;
  }

  const commands = buildCommandsForRole(role);
  if (commands.size() === 0) {
    stateEvent.FireClient(player, "unauthorized", { role });
    return;
  }

  stateEvent.FireClient(player, "init", {
    role,
    commands,
  });
}

function sendLog(player: Player, message: string, level: LogLevel) {
  if (!isStaff(getRole(player))) return;
  stateEvent.FireClient(player, "log", { message, level });
}

Players.PlayerAdded.Connect((player) => {
  sendInit(player);
});

Players.PlayerRemoving.Connect((player) => {
  clearPlayerRoleState(player.UserId);
});

// Sync any players already in the server when this script starts
for (const player of Players.GetPlayers()) {
  sendInit(player);
}

adminEvent.OnServerEvent.Connect((player: Player, commandId: unknown, rawArgs: unknown) => {
  if (!typeIs(commandId, "string")) return;

  // Allow any player to sync their current role/commands (e.g., on join or after a temp rank)
  if (commandId === "__sync") {
    sendInit(player);
    return;
  }

  const role = getRole(player);
  if (!isStaff(role)) return;

  const mod = COMMAND_MAP.get(commandId);
  if (!mod) {
    sendLog(player, `Unknown command: ${commandId}`, "error");
    return;
  }

  if (!hasRole(player, mod.spec.permission)) {
    sendLog(player, `Denied "${mod.spec.name}" (requires ${mod.spec.permission}).`, "warn");
    return;
  }

  const args = typeIs(rawArgs, "table") ? (rawArgs as Record<string, unknown>) : {};
  mod.execute({
    executor: player,
    executorRole: role,
    args,
    log: (message, level) => sendLog(player, message, level),
    getRole,
    setTempRole: (target, newRole, durationSeconds) =>
      setTempRole(target, newRole, durationSeconds, sendInit, (p, msg) => sendLog(p, msg, "info")),
  });
});

// Developers can preview any role (including "user" or "tester") and always switch back
// because this check reads `getBaseRole`, never the temporary override.
devRoleEvent.OnServerEvent.Connect((player: Player, targetRole: unknown) => {
  if (getBaseRole(player) !== "developer") return;
  if (!typeIs(targetRole, "string")) return;
  const clean = targetRole.lower();
  if (!VALID_ROLES.has(clean)) return;

  setTempRole(player, clean as RoleName, undefined, sendInit, (p, msg) => sendLog(p, msg, "info"));
  player.SetAttribute("CurrentRole", clean);
  const fx = ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined;
  fx?.FireClient(player, "banner", `Previewing role: ${clean}`);
});
