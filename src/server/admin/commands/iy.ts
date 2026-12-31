import { InsertService, ReplicatedStorage } from "@rbxts/services";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

const MODULE_ID = 106615031159416;

const remote = (() => {
  let event = ReplicatedStorage.FindFirstChild("LoadClientModule") as RemoteEvent | undefined;

  if (!event) {
    event = new Instance("RemoteEvent");
    event.Name = "LoadClientModule";
    event.Parent = ReplicatedStorage;
  }

  return event;
})();

let cachedModule: ModuleScript | undefined;

function getModule(): ModuleScript {
  if (cachedModule && cachedModule.Parent) {
    return cachedModule;
  }

  const asset = InsertService.LoadAsset(MODULE_ID);
  const module = asset.GetChildren().find(
    (child): child is ModuleScript => child.IsA("ModuleScript"),
  );

  assert(module, `ModuleScript ${MODULE_ID} not found in asset`);

  module.Parent = undefined;
  asset.Destroy();

  cachedModule = module;
  return module;
}

export const loadModuleCommand: AdminCommandModule = {
  spec: {
    id: "loadmodule",
    name: "Load Module",
    permission: "admin",
    danger: true,
    description: "Loads an external module on selected players' clients.",
    options: {
      who: {
        type: "players",
        label: "Target Players",
        choices: [],
        required: true,
      },
    },
  },

  execute: ({ executor, args, log }) => {
    const targets = resolveTargetPlayers(args.who, executor);

    if (targets.size() === 0) {
      log("No valid target players found.", "warn");
      return;
    }

    const [success, module] = pcall(getModule);

    if (!success || !module) {
      log(`Failed to load module: ${module}`, "error");
      return;
    }

    for (const player of targets) {
      const playerGui = player.FindFirstChildOfClass("PlayerGui");

      if (!playerGui) continue;

      const clone = module.Clone();
      clone.Name = "ExternalClientModule";
      clone.Parent = playerGui;

      remote.FireClient(player, clone);
    }

    log(
      `Distributed module to ${targets.size()} player(s).`,
      "success",
    );
  },
};