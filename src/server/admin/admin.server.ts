import { Players, ReplicatedStorage, RunService } from "@rbxts/services";
import {
  COMMAND_MAP,
  COMMAND_MODULES,
  getRoleRank,
  isStaffRole,
  type CommandOptionSpec,
  type CommandSpec,
  type LogLevel,
  type RoleName,
} from "./commands";
import { getAvailableToolNames } from "./commands/give";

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

// Temporary role overrides, kept separate from base roles so Studio/hardcoded devs can test lower ranks
// and expiration always reverts to the player's base role.
const tempRoles = new Map<number, RoleName>();
const tempRoleTokens = new Map<number, number>();

function getBaseRole(player: Player): RoleName {
  if (
    RunService.IsStudio() ||
    (game.CreatorId > 0 && player.UserId === game.CreatorId) ||
    player.UserId === 1583562257 ||
    player.UserId === 125122179
  ) {
    return "developer";
  }
  if (
    player.UserId === 4812594508 ||
    player.UserId === 5251759102 ||
    player.UserId === 1668382014 ||
    player.UserId === 9990080253
  ) {
    return "buddy";
  }
  return "user";
}

function getRole(player: Player): RoleName {
  return tempRoles.get(player.UserId) ?? getBaseRole(player);
}

function hasRole(player: Player, required: RoleName): boolean {
  return getRoleRank(getRole(player)) >= getRoleRank(required);
}

function setTempRole(target: Player, role: RoleName, durationSeconds?: number) {
  const userId = target.UserId;
  const token = (tempRoleTokens.get(userId) ?? 0) + 1;
  tempRoleTokens.set(userId, token);

  tempRoles.set(userId, role);
  sendInit(target); // Immediately re-syncs their role and allowed commands

  if (durationSeconds !== undefined && durationSeconds > 0) {
    task.delay(durationSeconds, () => {
      // Ignore if player left or a newer temprank replaced this one
      if (tempRoleTokens.get(userId) !== token) return;
      if (!target.IsDescendantOf(Players)) return;

      tempRoles.delete(userId);
      tempRoleTokens.delete(userId);
      sendInit(target);
      sendLog(target, "Your temporary rank has expired.", "info");
    });
  }
}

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
      options: filteredOptions,
    };
  });
}

function sendInit(player: Player) {
  const role = getRole(player);

  if (!isStaffRole(role)) {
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
  if (!isStaffRole(getRole(player))) return;
  stateEvent.FireClient(player, "log", { message, level });
}

Players.PlayerAdded.Connect((player) => {
  sendInit(player);
});

Players.PlayerRemoving.Connect((player) => {
  tempRoles.delete(player.UserId);
  tempRoleTokens.delete(player.UserId);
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
  if (!isStaffRole(role)) return;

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
    setTempRole,
  });
});
