import { Players, ReplicatedStorage, TextChatService, UserInputService } from "@rbxts/services";
import { AdminController, type AdminCommandDef } from "./admin-gui";
import { CommandConsoleController } from "./command-console";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";

const TOGGLE_KEY = Enum.KeyCode.F3; // Change to Enum.KeyCode.F2 if you prefer
const DEBOUNCE_SECONDS = 0.15;
const ADMIN_PREFIX = "/admin";

const remotesFolder = ReplicatedStorage.WaitForChild("AdminRemotes", 10) as Folder | undefined;
const adminEvent = remotesFolder?.WaitForChild("AdminCommandEvent", 10) as RemoteEvent | undefined;
const stateEvent = remotesFolder?.WaitForChild("AdminStateEvent", 10) as RemoteEvent | undefined;
const tagToggleEvent = ReplicatedStorage.WaitForChild("TagToggleEvent", 10) as RemoteEvent | undefined;

function tearDownBridge(connections: RBXScriptConnection[], unsubExec?: () => void) {
  for (const conn of connections) {
    conn.Disconnect();
  }
  unsubExec?.();
  AdminController.setPermission("user");
  AdminController.setSelectedCommand(undefined);
  AdminController.setVisible(false);
  AdminController.setCommands([], "replace");
  script.Destroy();
}

if (!adminEvent || !stateEvent) {
  warn("[AdminClient] Missing AdminRemotes; destroying bridge script.");
  AdminController.setVisible(false);
  script.Destroy();
} else {
  const connections: RBXScriptConnection[] = [];
  let tornDown = false;
  let lastToggleClock = 0;

  const isAuthorized = () => {
    const snap = AdminController.getSnapshot();
    return snap.commands.size() > 0 && snap.userPermission.lower() !== "user";
  };

  const canToggleNow = () => {
    if (tornDown) return false;
    const now = os.clock();
    if (now - lastToggleClock < DEBOUNCE_SECONDS) return false;
    lastToggleClock = now;
    return true;
  };

  const setAdminGuiVisible = (visible: boolean, source: string) => {
    if (tornDown) return;
    if (visible && !isAuthorized()) return;
    AdminController.setVisible(visible);
    print(`[AdminClient] ${source} -> visible=${AdminController.getSnapshot().visible}`);
  };

  const toggleAdminGui = (source: string) => {
    if (!canToggleNow()) return;
    const currentlyVisible = AdminController.getSnapshot().visible;
    if (!currentlyVisible && !isAuthorized()) return;
    AdminController.toggle();
    print(`[AdminClient] ${source} -> visible=${AdminController.getSnapshot().visible}`);
  };

  const handleChatCommand = (rawMessage: string) => {
    if (tornDown) return;

    const rawTrimmed = rawMessage.gsub("^%s+", "")[0].gsub("%s+$", "")[0];
    // Override all ';...' commands for authorized staff (MDRT-style commands-only flow)
    if (rawTrimmed.sub(1, 1) === ";" && isAuthorized()) {
      CommandConsoleController.executeRaw(rawTrimmed);
      return;
    }

    const trimmed = rawTrimmed.lower();
    if (trimmed.match("^/role%s+")[0]) {
      const requested = trimmed.sub(7).gsub("^%s+", "")[0];
      const devEvent = remotesFolder?.FindFirstChild("DevSwitchRole") as RemoteEvent | undefined;
      devEvent?.FireServer(requested);
      return;
    }

    if (trimmed === "!tag" || trimmed === "/tag") {
      tagToggleEvent?.FireServer();
      return;
    }

    if (trimmed === "/admingui") {
      toggleAdminGui("Chat /admingui");
      return;
    }

    if (trimmed !== ADMIN_PREFIX && !trimmed.match("^/admin%s+")[0]) {
      return;
    }

    const subcommand = trimmed === ADMIN_PREFIX ? "toggle" : trimmed.sub(ADMIN_PREFIX.size() + 1).gsub("^%s+", "")[0];

    if (subcommand === "" || subcommand === "toggle") {
      toggleAdminGui("Chat /admin");
    } else if (subcommand === "open" || subcommand === "show") {
      if (canToggleNow()) setAdminGuiVisible(true, "Chat /admin open");
    } else if (subcommand === "close" || subcommand === "hide") {
      if (canToggleNow()) setAdminGuiVisible(false, "Chat /admin close");
    } else if (subcommand === "sync") {
      adminEvent.FireServer("__sync");
      AdminController.log("Requested admin state sync.", "info");
    } else if (subcommand === "help") {
      AdminController.log("Commands: /admin, /admin open, /admin close, /admin sync, /admingui", "info");
    }
  };

  const getPlayerNames = (leaving?: Player) =>
    Players.GetPlayers()
      .filter((p) => p !== leaving)
      .map((p) => p.Name);

  const syncPlayers = (leaving?: Player) => {
    const names = getPlayerNames(leaving);
    const snap = AdminController.getSnapshot();
    for (const cmd of snap.commands) {
      if (!cmd.options) continue;
      for (const [key, opt] of pairs(cmd.options)) {
        if (typeIs(opt, "table") && "type" in opt) {
          const spec = opt as { type?: string };
          if (spec.type === "players" || spec.type === "player") {
            AdminController.setCommandOptionChoices(cmd.id, key, names);
          }
        }
      }
    }
  };

  // Forward UI executions to the server
  const unsubExec = AdminController.subscribeExecute((payload) => {
    if (tornDown) return;
    adminEvent.FireServer(payload.commandId, payload.args);
  });

  // Start closed; your main UI tree controls when <AdminGui /> mounts/renders
  AdminController.setVisible(false);

  connections.push(
    stateEvent.OnClientEvent.Connect((action: unknown, data: unknown) => {
      if (tornDown) return;

      if (action === "init" && typeIs(data, "table")) {
        const payload = data as { role?: string; commands?: AdminCommandDef[] };
        if (payload.role) AdminController.setPermission(payload.role);
        if (payload.commands) {
          AdminController.setCommands(payload.commands, "replace");
          syncPlayers();
        }
      } else if (action === "log" && typeIs(data, "table")) {
        const entry = data as { message?: string; level?: "info" | "success" | "warn" | "error" };
        if (entry.message) AdminController.log(entry.message, entry.level ?? "info");
      } else if (action === "unauthorized") {
        // Keep listeners alive so a later Temp Rank promotion immediately enables the GUI
        const payload = typeIs(data, "table") ? (data as { role?: string }) : undefined;
        AdminController.setPermission(payload?.role ?? "user");
        AdminController.setSelectedCommand(undefined);
        AdminController.setVisible(false);
        AdminController.setCommands([], "replace");
      }
    }),
  );

  // Listen to one chat system only, or each command runs twice
  if (TextChatService.ChatVersion === Enum.ChatVersion.TextChatService) {
    connections.push(
      TextChatService.SendingMessage.Connect((textChatMessage) => {
        handleChatCommand(textChatMessage.Text);
      }),
    );
  } else {
    connections.push(Players.LocalPlayer.Chatted.Connect(handleChatCommand));
  }

  connections.push(Players.PlayerAdded.Connect(() => syncPlayers()));
  connections.push(Players.PlayerRemoving.Connect((p) => syncPlayers(p)));

  connections.push(
    UserInputService.InputBegan.Connect((input, gameProcessed) => {
      if (gameProcessed || tornDown) return;
      if (input.KeyCode === Enum.KeyCode.Semicolon) {
        if (isAuthorized()) CommandConsoleController.toggleBar();
        return;
      }
      if (input.KeyCode !== TOGGLE_KEY) return;
      toggleAdminGui("Keybind");
    }),
  );

  connections.push(
    adminEvent.Destroying.Connect(() => {
      if (tornDown) return;
      tornDown = true;
      tearDownBridge(connections, unsubExec);
    }),
  );

  // Request initial role + commands after listeners are attached
  adminEvent.FireServer("__sync");
  AdminController.log(`Connected to admin bridge (${TOGGLE_KEY.Name} or /admin to toggle).`, "success");
}
