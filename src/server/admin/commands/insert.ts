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
    permission: "developer",
    description: "Insert a preset Marketplace asset or a raw asset ID.",
    options: {
      who: whoOption,
      assets: { type: "assets", label: "Asset Library", choices: [
        "59524622", "6433323089", "59524676", "6418230807", "59524606", "6433272094",
        "6418221666", "6418234850", "59524699", "6418239833", "6433330180", "248210662", "125896025",
      ], defaultValue: ["59524622"] },
      customAssets: { type: "string", label: "Your Asset ID(s)", placeholder: "123456789, 987654321", required: false },
    },
  },
  execute: ({ executor, args, log }) => {
    const rawAssets = args.assets ?? args.asset;
    const ids: number[] = [];
    const add = (raw: unknown) => {
      const id = typeIs(raw, "number") ? raw : typeIs(raw, "string") ? tonumber(raw) : undefined;
      if (id && id > 0 && !ids.includes(id)) ids.push(id);
    };
    if (typeIs(rawAssets, "table")) {
      for (const [, value] of pairs(rawAssets as Record<string, unknown>) ) add(value);
    } else add(rawAssets);
    if (typeIs(args.customAssets, "string")) {
      for (const part of (args.customAssets as string).split(",")) add(part.gsub("^%s+", "")[0].gsub("%s+$", "")[0]);
    }
    if (ids.size() === 0) {
      log("Select at least one asset.", "warn");
      return;
    }
    const targets = resolveTargetPlayers(args.who, executor);
    const at = targets.size() > 0 ? targets[0].Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined : undefined;
    const cf = at?.CFrame ?? (Workspace.FindFirstChild("SpawnLocation") as BasePart | undefined)?.CFrame ?? CFrame.identity;
    let inserted = 0;
    for (let i = 0; i < ids.size(); i++) {
      const id = ids[i];
      const [ok, loaded] = pcall(() => InsertService.LoadAsset(id));
      if (!ok) continue;
      const clone = loaded.FindFirstChildOfClass("Model") ?? loaded.FindFirstChildWhichIsA("BasePart", true);
      if (!clone) {
        loaded.Destroy();
        continue;
      }
      const result = clone.Clone();
      result.Name = `Inserted_${id}`;
      const offset = cf.add(new Vector3((i % 4) * 8, 5, math.floor(i / 4) * 8));
      if (result.IsA("Model")) result.PivotTo(offset);
      else result.CFrame = offset;
      result.Parent = Workspace;
      loaded.Destroy();
      inserted++;
    }
    log(inserted > 0 ? `Inserted ${inserted} asset(s).` : "Could not load selected assets.", inserted > 0 ? "success" : "error");
  },
};
