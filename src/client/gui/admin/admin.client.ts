import { Players, ReplicatedStorage, UserInputService } from "@rbxts/services";
import { AdminController, type AdminCommandDef } from "./admin-gui";

const TOGGLE_KEY = Enum.KeyCode.F3; // Change to Enum.KeyCode.F2 if you prefer
const DEBOUNCE_SECONDS = 0.15;

const remotesFolder = ReplicatedStorage.WaitForChild("AdminRemotes", 10) as Folder | undefined;
const adminEvent = remotesFolder?.WaitForChild("AdminCommandEvent", 10) as RemoteEvent | undefined;
const stateEvent = remotesFolder?.WaitForChild("AdminStateEvent", 10) as RemoteEvent | undefined;

function tearDownBridge(connections: RBXScriptConnection[], unsubExec?: () => void) {
  for (const conn of connections) {
    conn.Disconnect();
  }
  unsubExec?.();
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

  const getPlayerNames = () => Players.GetPlayers().map((p) => p.Name);

  const syncPlayers = () => {
    const names = getPlayerNames();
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
    AdminController.log(`Sent ${payload.commandName}`, "info");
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
        tornDown = true;
        tearDownBridge(connections, unsubExec);
      }
    }),
  );

  connections.push(Players.PlayerAdded.Connect(syncPlayers));
  connections.push(Players.PlayerRemoving.Connect(syncPlayers));

  let lastToggleClock = 0;
  connections.push(
    UserInputService.InputBegan.Connect((input, gameProcessed) => {
      if (gameProcessed || tornDown) return;
      if (input.KeyCode !== TOGGLE_KEY) return;

      const now = os.clock();
      if (now - lastToggleClock < DEBOUNCE_SECONDS) return;
      lastToggleClock = now;

      AdminController.toggle();
      print("[AdminClient] Toggled GUI ->", AdminController.getSnapshot().visible);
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
  AdminController.log(`Connected to admin bridge (${TOGGLE_KEY.Name} to toggle).`, "success");
}
