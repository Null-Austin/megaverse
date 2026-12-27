import { Players, ReplicatedStorage, RunService } from "@rbxts/services";

type RoleName = "user" | "moderator" | "admin" | "developer";

interface CommandOptionSpec {
  type: "players" | "player" | "boolean" | "number" | "string";
  label: string;
  choices?: string[];
  required?: boolean;
  defaultValue?: boolean | number | string;
}

interface CommandSpec {
  id: string;
  name: string;
  permission: RoleName;
  description: string;
  danger?: boolean;
  options: Record<string, CommandOptionSpec>;
}

const ROLE_RANK: Record<RoleName, number> = {
  user: 0,
  moderator: 1,
  admin: 2,
  developer: 3, // Max role
};

const COMMANDS: CommandSpec[] = [
  {
    id: "kill",
    name: "Kill",
    permission: "admin",
    danger: true,
    description: "Kill selected player(s)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
    },
  },
  {
    id: "bring",
    name: "Bring",
    permission: "moderator",
    description: "Teleport selected player(s) to you",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
    },
  },
  {
    id: "invisible",
    name: "Invisible",
    permission: "moderator",
    description: "Toggle character visibility for player(s)",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
      enabled: { type: "boolean", label: "Invisible", defaultValue: true },
    },
  },
];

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

// Role assignment: in Studio everyone is "developer"; in live servers only place owner defaults to "developer"
const playerRoles = new Map<number, RoleName>();

function getRole(player: Player): RoleName {
  if (RunService.IsStudio()) {
    return "developer";
  }
  if (game.CreatorId > 0 && player.UserId === game.CreatorId) {
    return "developer";
  }
  return playerRoles.get(player.UserId) ?? "user";
}

// Normalize role checks so casing can never break rank lookup
function getRank(role: string): number {
  return ROLE_RANK[role.lower() as RoleName] ?? 0;
}

function hasRole(player: Player, required: RoleName): boolean {
  return getRank(getRole(player)) >= getRank(required);
}

function isStaff(role: RoleName): boolean {
  return ROLE_RANK[role] >= ROLE_RANK.moderator;
}

function getPlayerNames(): string[] {
  return Players.GetPlayers().map((p) => p.Name);
}

function buildCommandsForRole(role: RoleName): CommandSpec[] {
  const rank = ROLE_RANK[role];
  const names = getPlayerNames();

  return COMMANDS.filter((cmd) => rank >= ROLE_RANK[cmd.permission]).map((cmd) => {
    const filteredOptions: Record<string, CommandOptionSpec> = {};
    for (const [key, opt] of pairs(cmd.options)) {
      if (opt.type === "players" || opt.type === "player") {
        filteredOptions[key] = { ...opt, choices: names };
      } else {
        filteredOptions[key] = { ...opt };
      }
    }

    return {
      id: cmd.id,
      name: cmd.name,
      permission: cmd.permission,
      description: cmd.description,
      danger: cmd.danger,
      options: filteredOptions,
    };
  });
}

function sendInit(player: Player) {
  const role = getRole(player);
  playerRoles.set(player.UserId, role);

  if (!isStaff(role)) {
    stateEvent.FireClient(player, "unauthorized", {});
    return;
  }

  const commands = buildCommandsForRole(role);
  if (commands.size() === 0) {
    stateEvent.FireClient(player, "unauthorized", {});
    return;
  }

  stateEvent.FireClient(player, "init", {
    role,
    commands,
  });
}

function sendLog(player: Player, message: string, level: "info" | "success" | "warn" | "error") {
  if (!isStaff(getRole(player))) return;
  stateEvent.FireClient(player, "log", { message, level });
}

function resolveTargets(rawWho: unknown, fallbackSender: Player): Player[] {
  if (typeIs(rawWho, "table")) {
    const targets: Player[] = [];
    for (const [, value] of pairs(rawWho as Record<string, unknown>)) {
      if (typeIs(value, "string")) {
        const found = Players.FindFirstChild(value) as Player | undefined;
        if (found) targets.push(found);
      }
    }
    return targets;
  }
  if (typeIs(rawWho, "string")) {
    const found = Players.FindFirstChild(rawWho) as Player | undefined;
    return found ? [found] : [];
  }
  return [fallbackSender];
}

function setCharacterInvisible(character: Model, invisible: boolean) {
  for (const desc of character.GetDescendants()) {
    if (desc.IsA("BasePart")) {
      if (desc.Name !== "HumanoidRootPart") {
        desc.LocalTransparencyModifier = 0;
        desc.Transparency = invisible ? 1 : 0;
      }
    } else if (desc.IsA("Decal") || desc.IsA("Texture")) {
      desc.Transparency = invisible ? 1 : 0;
    }
  }
}

Players.PlayerAdded.Connect((player) => {
  sendInit(player);
});

Players.PlayerRemoving.Connect((player) => {
  playerRoles.delete(player.UserId);
});

adminEvent.OnServerEvent.Connect((player: Player, commandId: unknown, rawArgs: unknown) => {
  if (!typeIs(commandId, "string")) return;

  const role = getRole(player);
  if (!isStaff(role)) return;

  if (commandId === "__sync") {
    sendInit(player);
    return;
  }

  const spec = COMMANDS.find((c) => c.id === commandId);
  if (!spec) {
    sendLog(player, `Unknown command: ${commandId}`, "error");
    return;
  }

  if (!hasRole(player, spec.permission)) {
    sendLog(player, `Denied "${spec.name}" (requires ${spec.permission}).`, "warn");
    return;
  }

  const args = typeIs(rawArgs, "table") ? (rawArgs as Record<string, unknown>) : {};
  const targets = resolveTargets(args.who, player);

  if (targets.size() === 0) {
    sendLog(player, `No valid target players found for ${spec.name}.`, "warn");
    return;
  }

  if (commandId === "kill") {
    for (const target of targets) {
      const humanoid = target.Character?.FindFirstChildOfClass("Humanoid");
      if (humanoid) humanoid.Health = 0;
    }
    sendLog(player, `Killed ${targets.map((p) => p.Name).join(", ")}`, "success");
    return;
  }

  if (commandId === "bring") {
    const senderRoot = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (!senderRoot) {
      sendLog(player, "Your character has no HumanoidRootPart.", "error");
      return;
    }
    for (const target of targets) {
      const targetRoot = target.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
      if (targetRoot) {
        targetRoot.CFrame = senderRoot.CFrame.add(new Vector3(3, 0, 0));
      }
    }
    sendLog(player, `Brought ${targets.map((p) => p.Name).join(", ")}`, "success");
    return;
  }

  if (commandId === "invisible") {
    const enabled = args.enabled === true;
    for (const target of targets) {
      if (target.Character) {
        setCharacterInvisible(target.Character, enabled);
      }
    }
    sendLog(
      player,
      `Set invisible=${enabled} for ${targets.map((p) => p.Name).join(", ")}`,
      "success",
    );
  }
});