// Ctrl lock. Roblox's shift lock is switched off server side; this is the only one.
// It re-applies every frame right after the camera scripts, so nothing can quietly undo it,
// and steps aside whenever a window needs the mouse.
import { Players, RunService, UserInputService, Workspace } from "@rbxts/services";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";

const player = Players.LocalPlayer;
const OFFSET = new Vector3(1.75, 0, 0);
let wanted = false;
let applied = false;

const screenGui = new Instance("ScreenGui");
screenGui.Name = "CtrlLockCursor";
screenGui.ResetOnSpawn = false;
screenGui.IgnoreGuiInset = true;
screenGui.Parent = player.WaitForChild("PlayerGui");

const dot = new Instance("Frame");
dot.Size = UDim2.fromOffset(6, 6);
dot.Position = UDim2.fromScale(0.5, 0.5);
dot.AnchorPoint = new Vector2(0.5, 0.5);
dot.BackgroundColor3 = Color3.fromRGB(250, 245, 232);
dot.BorderSizePixel = 0;
dot.Visible = false;
dot.Parent = screenGui;
const ring = new Instance("UIStroke");
ring.Color = Color3.fromRGB(16, 11, 18);
ring.Thickness = 1.5;
ring.Parent = dot;
const corner = new Instance("UICorner");
corner.CornerRadius = new UDim(0.5, 0);
corner.Parent = dot;

function release() {
  if (!applied) return;
  applied = false;
  dot.Visible = false;
  UserInputService.MouseBehavior = Enum.MouseBehavior.Default;
  UserInputService.MouseIconEnabled = true;
  const humanoid = player.Character?.FindFirstChildOfClass("Humanoid");
  if (humanoid) {
    humanoid.AutoRotate = true;
    humanoid.CameraOffset = Vector3.zero;
  }
}

RunService.BindToRenderStep("CtrlLock", Enum.RenderPriority.Camera.Value + 1, () => {
  const humanoid = player.Character?.FindFirstChildOfClass("Humanoid");
  const root = humanoid?.RootPart;
  const camera = Workspace.CurrentCamera;
  const windowOpen = player.GetAttribute("MenuOpen") === true || player.GetAttribute("CaseOpen") === true;
  if (!wanted || windowOpen || !humanoid || !root || !camera || humanoid.Health <= 0) return release();

  applied = true;
  dot.Visible = true;
  UserInputService.MouseBehavior = Enum.MouseBehavior.LockCenter;
  UserInputService.MouseIconEnabled = false;
  humanoid.CameraOffset = OFFSET;

  // don't fight ragdolls, seats or a staff freeze
  const free = !humanoid.Sit && !humanoid.PlatformStand && !root.Anchored;
  humanoid.AutoRotate = !free;
  if (!free) return;
  const look = camera.CFrame.LookVector;
  const flat = new Vector3(look.X, 0, look.Z);
  if (flat.Magnitude > 0.01) root.CFrame = CFrame.lookAt(root.Position, root.Position.add(flat));
});

ContextActionService.BindAction(
  "CtrlLock",
  (_, state) => {
    if (state === Enum.UserInputState.Begin) wanted = !wanted;
    return Enum.ContextActionResult.Sink;
  },
  true,
  Enum.KeyCode.LeftControl,
  Enum.KeyCode.DPadDown,
);
ContextActionService.SetTitle("CtrlLock", "Ctrl Lock");
