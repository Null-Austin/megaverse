import { InsertService, Workspace } from "@rbxts/services";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";
import { whoOption } from "./util";

export const INSERT_PRESETS: Record<string, number> = {
  59524622: 59524622,
  6433323089: 6433323089,
  59524676: 59524676,
  6418230807: 6418230807,
  59524606: 59524606,
  6433272094: 6433272094,
  6418221666: 6418221666,
  6418234850: 6418234850,
  59524699: 59524699,
  6418239833: 6418239833,
  6433330180: 6433330180,
  248210662: 248210662,
  125896025: 125896025,
};

export const insertCommand: AdminCommandModule = {
  spec: {
    id: "insert",
    name: "Insert Asset",
    permission: "admin",
    description: "Insert a preset Marketplace asset or a raw asset ID.",
    options: {
      who: whoOption,
      asset: { type: "enum", label: "Preset or Asset", choices: [
        "59524622", "6433323089", "59524676", "6418230807", "59524606", "6433272094",
        "6418221666", "6418234850", "59524699", "6418239833", "6433330180", "248210662", "125896025",
      ], defaultValue: "59524622" },
    },
  },
  execute: ({ executor, args, log }) => {
    const raw = args.asset;
    const id = typeIs(raw, "number") ? raw : typeIs(raw, "string") ? tonumber(raw) : undefined;
    if (!id) {
      log("Asset ID must be numeric.", "warn");
      return;
    }
    const [ok, loaded] = pcall(() => InsertService.LoadAsset(id));
    if (!ok) {
      log(`Could not load asset ${id}.`, "error");
      return;
    }
    const targets = resolveTargetPlayers(args.who, executor);
    const at = targets.size() > 0 ? targets[0].Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined : undefined;
    const cf = at?.CFrame ?? (Workspace.FindFirstChild("SpawnLocation") as BasePart | undefined)?.CFrame ?? CFrame.identity;
    const clone = loaded.FindFirstChildOfClass("Model") ?? loaded.FindFirstChildWhichIsA("BasePart", true);
    if (!clone) {
      loaded.Destroy();
      log("Loaded asset contained no model or base part.", "warn");
      return;
    }
    const result = clone.Clone();
    result.Name = `Inserted_${id}`;
    if (result.IsA("Model")) result.PivotTo(cf.add(new Vector3(0, 5, 0)));
    else result.CFrame = cf.add(new Vector3(0, 5, 0));
    result.Parent = Workspace;
    loaded.Destroy();
    log(`Inserted asset ${id}.`, "success");
  },
};
