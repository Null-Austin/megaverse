import { ContextActionService, Players, UserInputService } from "@rbxts/services";

const player = Players.LocalPlayer;

let shiftLockEnabled = false;

const screenGui = new Instance("ScreenGui");
screenGui.Name = "CustomShiftLockCursor";
screenGui.ResetOnSpawn = false;
screenGui.IgnoreGuiInset = true;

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

screenGui.Parent = player.WaitForChild("PlayerGui");

ContextActionService.BindAction(
  "CustomShiftLock",
  (_, state) => {
    if (state !== Enum.UserInputState.Begin) {
      return Enum.ContextActionResult.Sink;
    }

    shiftLockEnabled = !shiftLockEnabled;

    UserInputService.MouseBehavior = shiftLockEnabled
      ? Enum.MouseBehavior.LockCenter
      : Enum.MouseBehavior.Default;

    UserInputService.MouseIconEnabled = !shiftLockEnabled;

    dot.Visible = shiftLockEnabled;

    return Enum.ContextActionResult.Sink;
  },
  false,
  Enum.KeyCode.LeftControl,
);