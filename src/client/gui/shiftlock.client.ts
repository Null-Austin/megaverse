import {
  Players,
  UserInputService,
  RunService,
  Workspace,
} from "@rbxts/services";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";

const player = Players.LocalPlayer;

let shiftLockEnabled = false;
let character: Model | undefined;
let humanoid: Humanoid | undefined;

function onCharacterAdded(char: Model) {
  character = char;
  humanoid = char.WaitForChild("Humanoid") as Humanoid;
}

if (player.Character) onCharacterAdded(player.Character);
player.CharacterAdded.Connect((char) => {
  character = char;
  humanoid = char.WaitForChild("Humanoid") as Humanoid;

  humanoid.AutoRotate = !shiftLockEnabled;
});

const screenGui = new Instance("ScreenGui");
screenGui.Name = "CustomShiftLockCursor";
screenGui.ResetOnSpawn = false;
screenGui.IgnoreGuiInset = true;
screenGui.Parent = player.WaitForChild("PlayerGui");

const dot = new Instance("Frame");
dot.Name = "CursorDot";
dot.Size = UDim2.fromOffset(4, 4);
dot.Position = UDim2.fromScale(0.5, 0.5);
dot.AnchorPoint = new Vector2(0.5, 0.5);
dot.BackgroundColor3 = Color3.fromRGB(255, 255, 255);
dot.BackgroundTransparency = 0.5;
dot.BorderSizePixel = 0;
dot.Visible = false;
dot.Parent = screenGui;

const corner = new Instance("UICorner");
corner.CornerRadius = new UDim(0.5, 0);
corner.Parent = dot;

function setShiftLock(enabled: boolean) {
  shiftLockEnabled = enabled;

  UserInputService.MouseBehavior = enabled
    ? Enum.MouseBehavior.LockCenter
    : Enum.MouseBehavior.Default;

  UserInputService.MouseIconEnabled = !enabled;
  dot.Visible = enabled;

  if (humanoid) {
    humanoid.AutoRotate = !enabled;
  }
}

ContextActionService.BindAction(
  "CustomShiftLock",
  (_, state) => {
    if (state === Enum.UserInputState.Begin) {
      setShiftLock(!shiftLockEnabled);
    }

    return Enum.ContextActionResult.Sink;
  },
  true,
  Enum.KeyCode.LeftControl,
  Enum.KeyCode.DPadDown,
);

ContextActionService.SetTitle("CustomShiftLock", "Shift Lock");

RunService.RenderStepped.Connect(() => {
  if (!shiftLockEnabled || !character || !humanoid) return;

  // Don't fight ragdolls, fireworks or seats
  if (humanoid.Health <= 0 || humanoid.Sit || humanoid.PlatformStand) return;

  const root = character.FindFirstChild("HumanoidRootPart") as
    | BasePart
    | undefined;

  const camera = Workspace.CurrentCamera;
  if (!root || !camera) return;

  const look = camera.CFrame.LookVector;
  const direction = new Vector3(look.X, 0, look.Z);

  if (direction.Magnitude > 0) {
    root.CFrame = CFrame.lookAt(
      root.Position,
      root.Position.add(direction),
    );
  }
});