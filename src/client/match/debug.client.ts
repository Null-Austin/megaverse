import { Debris, Players, ReplicatedStorage, RunService, Workspace } from "@rbxts/services";
import { attackBox, HURTBOX, PREVIEW } from "shared/game/hitbox";
import { optionValue } from "shared/game/options";

// debug mode from the settings menu. all of these parts only exist on your screen

const player = Players.LocalPlayer;
const remote = ReplicatedStorage.WaitForChild("Debug") as UnreliableRemoteEvent;

function outline(color: Color3, fill = 1) {
  const part = new Instance("Part");
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  part.CastShadow = false;
  part.Color = color;
  part.Material = Enum.Material.ForceField;
  part.Transparency = fill;
  const box = new Instance("SelectionBox");
  box.Color3 = color;
  box.LineThickness = 0.06;
  box.Adornee = part;
  box.Parent = part;
  return part;
}

const server = outline(new Color3(1, 1, 1));
server.Size = HURTBOX;
const reach = outline(Color3.fromRGB(70, 170, 255));

const enabled = () => optionValue(player, "debug") > 0;

remote.OnClientEvent.Connect((kind: unknown, at: unknown, size: unknown, hit: unknown) => {
  if (!enabled() || !typeIs(at, "CFrame")) return;
  if (kind === "hurt") {
    const [, yaw] = at.ToOrientation();
    server.CFrame = new CFrame(at.Position).mul(CFrame.Angles(0, yaw, 0));
    server.Parent = Workspace;
  } else if (kind === "attack" && typeIs(size, "Vector3")) {
    const swing = outline(hit === true ? Color3.fromRGB(255, 60, 60) : Color3.fromRGB(255, 220, 60), 0.5);
    swing.Size = size;
    swing.CFrame = at;
    swing.Parent = Workspace;
    Debris.AddItem(swing, 0.7);
  }
});

// what your next swing would cover
function currentReach(): [number, number] | undefined {
  const held = (player.GetAttribute("Holding") as number | undefined) ?? -1;
  const item = player.GetAttribute(`Held${held}`);
  if (item === "Knife") return [7, 6];
  if (item === "LinkedSword") return [9, 6];
  const id = player.Character?.GetAttribute("CharacterId") as string | undefined;
  return id !== undefined ? PREVIEW[id] : undefined;
}

RunService.RenderStepped.Connect(() => {
  if (!enabled()) {
    server.Parent = undefined;
    reach.Parent = undefined;
    return;
  }
  const root = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
  const swing = currentReach();
  if (!root || !swing) {
    reach.Parent = undefined;
    return;
  }
  // items go where the camera looks, abilities where the body faces
  const holdingItem = ((player.GetAttribute("Holding") as number | undefined) ?? -1) >= 0;
  const aim = holdingItem ? Workspace.CurrentCamera!.CFrame.LookVector : root.CFrame.LookVector;
  const [box, size] = attackBox(root.Position, aim, swing[0], swing[1]);
  reach.Size = size;
  reach.CFrame = box;
  reach.Parent = Workspace;
});
