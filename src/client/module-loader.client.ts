import { ReplicatedStorage } from "@rbxts/services";

const remote = ReplicatedStorage.WaitForChild("LoadClientModule") as RemoteEvent;

remote.OnClientEvent.Connect((module: ModuleScript) => {
  if (!module || !module.IsA("ModuleScript")) {
    warn("[LoadModule] Invalid module received.");
    return;
  }

  const [success, result] = pcall(() => require(module));

  if (!success) {
    warn(`[LoadModule] Failed: ${result}`);
  }
});