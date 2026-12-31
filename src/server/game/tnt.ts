import { CollectionService, Debris, Players, ServerStorage, Workspace } from "@rbxts/services";
import { buildModel, place } from "shared/models/kit";
import { playSound } from "./state";

// TNT from the TNT Test place, rebuilt so the server decides everything: where it goes
// (just in front of you), how often, and how many can be fizzing at once.
const TOOL = "TNT";
const COOLDOWN = 8;
const FUSE = 4;
const MAX_LIVE = 4;

// the classic block faces from TNT Test
const FACES: Array<[Enum.NormalId, number]> = [
  [Enum.NormalId.Front, 48005067], [Enum.NormalId.Back, 48005067], [Enum.NormalId.Left, 48005067],
  [Enum.NormalId.Right, 48005067], [Enum.NormalId.Top, 48005073], [Enum.NormalId.Bottom, 48005064],
];

const last = new Map<Player, number>();
let live = 0;

function boom(at: CFrame) {
  live++;
  const block = new Instance("Part");
  block.Name = "TNT Block";
  block.Size = new Vector3(4, 4, 4);
  block.CFrame = at;
  block.Color = Color3.fromRGB(196, 40, 28);
  for (const [face, id] of FACES) {
    const decal = new Instance("Decal");
    decal.Face = face;
    (decal as unknown as { Texture: string }).Texture = `rbxassetid://${id}`;
    decal.Parent = block;
  }
  block.Parent = Workspace;

  task.spawn(() => {
    for (let t = 0; t < FUSE; t += 0.5) {
      if (!block.Parent) break;
      block.Material = block.Material === Enum.Material.Neon ? Enum.Material.Plastic : Enum.Material.Neon;
      playSound(block, "rbxasset://sounds/clickfast.wav", 0.8, 1 + t / FUSE);
      task.wait(0.5);
    }
    live--;
    if (!block.Parent) return;

    const explosion = new Instance("Explosion");
    explosion.Position = block.Position;
    explosion.BlastRadius = 24;
    explosion.BlastPressure = 400000;
    explosion.DestroyJointRadiusPercent = 0; // a shove, not a death
    explosion.ExplosionType = Enum.ExplosionType.NoCraters;
    explosion.Parent = Workspace;

    // every client draws the cartoon blast on this marker (client/match/boom)
    const marker = new Instance("Part");
    marker.Anchored = true;
    marker.CanCollide = false;
    marker.CanQuery = false;
    marker.Transparency = 1;
    marker.Size = new Vector3(1, 1, 1);
    marker.Position = block.Position;
    CollectionService.AddTag(marker, "MV_Boom");
    marker.Parent = Workspace;
    playSound(marker, "rbxasset://sounds/collide.wav", 2, 0.45);
    Debris.AddItem(marker, 3);
    block.Destroy();
  });
}

function use(tool: Tool) {
  const character = tool.Parent as Model;
  const player = Players.GetPlayerFromCharacter(character);
  const root = character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
  if (!player || !root || live >= MAX_LIVE || os.clock() - (last.get(player) ?? -COOLDOWN) < COOLDOWN) return;
  last.set(player, os.clock());
  const ahead = root.CFrame.LookVector.mul(new Vector3(1, 0, 1)).Unit;
  boom(new CFrame(root.Position.add(ahead.mul(6)).add(new Vector3(0, 1, 0))));
}

function makeTool(): Tool {
  const tool = new Instance("Tool");
  tool.Name = TOOL;
  tool.CanBeDropped = false;
  tool.ToolTip = "Light it and leg it";
  const model = buildModel("TNT");
  place(model, new CFrame());
  for (const part of model.GetChildren()) part.Parent = tool;
  model.Destroy();
  return tool;
}

// runs for every copy the admin "give" command hands out
function watch(holder: Instance) {
  const hook = (child: Instance) => {
    if (child.IsA("Tool") && child.Name === TOOL && !CollectionService.HasTag(child, "MV_Wired")) {
      CollectionService.AddTag(child, "MV_Wired");
      child.Activated.Connect(() => use(child));
    }
  };
  holder.ChildAdded.Connect(hook);
  for (const child of holder.GetChildren()) hook(child);
}

export function startTnt() {
  let folder = ServerStorage.FindFirstChild("Tools") ?? ServerStorage.FindFirstChild("tools");
  if (!folder) {
    folder = new Instance("Folder");
    folder.Name = "Tools";
    folder.Parent = ServerStorage;
  }
  if (!folder.FindFirstChild(TOOL)) makeTool().Parent = folder;

  const join = (player: Player) => {
    player.CharacterAdded.Connect(watch);
    if (player.Character) watch(player.Character);
  };
  Players.PlayerAdded.Connect(join);
  for (const player of Players.GetPlayers()) join(player);
  Players.PlayerRemoving.Connect((player) => last.delete(player));
}
