
import {
  Players,
  UserInputService,
  TweenService,
} from "@rbxts/services";

// ==================================================
// Types
// ==================================================

interface Emote {
  Label: string;
  AnimationId: string;
}

interface WheelButton {
  Button: TextButton;
  Stroke: UIStroke;
}

// ==================================================
// Configuration
// ==================================================

const Player = Players.LocalPlayer;
const KEY = Enum.KeyCode.B;

const WHEEL_SIZE = 420;
const WHEEL_RADIUS = 0.29;
const DEAD_ZONE = 42;

const COLORS = {
  background: Color3.fromRGB(13, 16, 25),
  button: Color3.fromRGB(27, 32, 46),
  selected: Color3.fromRGB(48, 82, 132),
  accent: Color3.fromRGB(110, 175, 255),
  text: Color3.fromRGB(235, 240, 250),
  muted: Color3.fromRGB(130, 145, 170),
};

// ==================================================
// Default Roblox R15 emotes
// ==================================================

const Emotes: Emote[] = [
  { Label: "Wave", AnimationId: "rbxassetid://507770239" },
  { Label: "Point", AnimationId: "rbxassetid://507770453" },
  { Label: "Cheer", AnimationId: "rbxassetid://507770677" },
  { Label: "Laugh", AnimationId: "rbxassetid://507770818" },
  { Label: "Dance 1", AnimationId: "rbxassetid://507771019" },
  { Label: "Dance 2", AnimationId: "rbxassetid://507776043" },
  { Label: "Dance 3", AnimationId: "rbxassetid://507777268" },
];

// ==================================================
// Animation handling
// ==================================================

let currentTrack: AnimationTrack | undefined;

function stopCurrentEmote() {
  if (currentTrack) {
    currentTrack.Stop(0.15);
    currentTrack.Destroy();
    currentTrack = undefined;
  }
}

function playEmote(emote: Emote) {
  const character = Player.Character;
  if (!character) return;

  const humanoid = character.FindFirstChildOfClass("Humanoid");
  if (!humanoid) return;

  const animator = humanoid.FindFirstChildOfClass("Animator");
  if (!animator) return;

  stopCurrentEmote();

  const animation = new Instance("Animation");
  animation.AnimationId = emote.AnimationId;

  const [success, result] = pcall(() => animator.LoadAnimation(animation));
  animation.Destroy();

  if (!success) {
    warn(`Failed to load emote ${emote.Label}:`, result);
    return;
  }

  const track = result as AnimationTrack;
  currentTrack = track;

  track.Priority = Enum.AnimationPriority.Action;
  track.Play(0.15);

  track.Stopped.Once(() => {
    if (currentTrack === track) {
      currentTrack = undefined;
    }

    track.Destroy();
  });
}

// ==================================================
// UI helpers
// ==================================================

function createCorner(parent: Instance) {
  const corner = new Instance("UICorner");
  corner.CornerRadius = new UDim(1, 0);
  corner.Parent = parent;
}

function createStroke(
  parent: Instance,
  color: Color3,
  transparency = 0,
  thickness = 1.5,
) {
  const stroke = new Instance("UIStroke");
  stroke.Color = color;
  stroke.Transparency = transparency;
  stroke.Thickness = thickness;
  stroke.Parent = parent;

  return stroke;
}

// ==================================================
// Screen GUI
// ==================================================

const ScreenGui = new Instance("ScreenGui");
ScreenGui.Name = "EmoteWheel";
ScreenGui.IgnoreGuiInset = true;
ScreenGui.ResetOnSpawn = false;
ScreenGui.DisplayOrder = 20;
ScreenGui.Parent = Player.WaitForChild("PlayerGui");

// Background overlay
const Overlay = new Instance("Frame");
Overlay.Name = "Overlay";
Overlay.Size = UDim2.fromScale(1, 1);
Overlay.BackgroundColor3 = Color3.fromRGB(0, 0, 0);
Overlay.BackgroundTransparency = 0.48;
Overlay.BorderSizePixel = 0;
Overlay.Visible = false;
Overlay.Parent = ScreenGui;

// Main wheel
const Wheel = new Instance("Frame");
Wheel.Name = "Wheel";
Wheel.AnchorPoint = new Vector2(0.5, 0.5);
Wheel.Position = UDim2.fromScale(0.5, 0.5);
Wheel.Size = UDim2.fromOffset(WHEEL_SIZE, WHEEL_SIZE);
Wheel.BackgroundColor3 = COLORS.background;
Wheel.BackgroundTransparency = 0.04;
Wheel.BorderSizePixel = 0;
Wheel.Visible = false;
Wheel.Parent = Overlay;

createCorner(Wheel);
createStroke(Wheel, Color3.fromRGB(85, 105, 145), 0.25, 2);

const WheelGradient = new Instance("UIGradient");
WheelGradient.Color = new ColorSequence(
  Color3.fromRGB(24, 30, 46),
  Color3.fromRGB(10, 13, 21),
);
WheelGradient.Rotation = 45;
WheelGradient.Parent = Wheel;

const Aspect = new Instance("UIAspectRatioConstraint");
Aspect.AspectRatio = 1;
Aspect.Parent = Wheel;

const WheelScale = new Instance("UIScale");
WheelScale.Scale = 0.9;
WheelScale.Parent = Wheel;

// ==================================================
// Center hub
// ==================================================

const Center = new Instance("Frame");
Center.Name = "Center";
Center.AnchorPoint = new Vector2(0.5, 0.5);
Center.Position = UDim2.fromScale(0.5, 0.5);
Center.Size = UDim2.fromScale(0.22, 0.22);
Center.BackgroundColor3 = Color3.fromRGB(20, 25, 38);
Center.BorderSizePixel = 0;
Center.ZIndex = 5;
Center.Parent = Wheel;

createCorner(Center);
createStroke(Center, Color3.fromRGB(75, 95, 130), 0.35, 1.5);

const CenterText = new Instance("TextLabel");
CenterText.Name = "Instructions";
CenterText.BackgroundTransparency = 1;
CenterText.Size = UDim2.fromScale(0.9, 0.9);
CenterText.Position = UDim2.fromScale(0.05, 0.05);
CenterText.Text = "EMOTES\nRELEASE TO PLAY";
CenterText.TextColor3 = COLORS.text;
CenterText.TextScaled = true;
CenterText.Font = Enum.Font.GothamBold;
CenterText.TextWrapped = true;
CenterText.ZIndex = 6;
CenterText.Parent = Center;

// ==================================================
// Emote buttons
// ==================================================

const Buttons: WheelButton[] = [];

for (let i = 0; i < Emotes.size(); i++) {
  const emote = Emotes[i];

  const Button = new Instance("TextButton");
  Button.Name = `Emote_${emote.Label}`;
  Button.AnchorPoint = new Vector2(0.5, 0.5);
  Button.BackgroundColor3 = COLORS.button;
  Button.BorderSizePixel = 0;
  Button.Text = emote.Label;
  Button.TextColor3 = COLORS.text;
  Button.TextScaled = true;
  Button.TextWrapped = true;
  Button.Font = Enum.Font.GothamBold;
  Button.AutoButtonColor = false;
  Button.ZIndex = 3;
  Button.Parent = Wheel;

  createCorner(Button);

  const Stroke = createStroke(
    Button,
    Color3.fromRGB(85, 100, 130),
    0.3,
    1.5,
  );

  const Gradient = new Instance("UIGradient");
  Gradient.Color = new ColorSequence(
    Color3.fromRGB(43, 51, 70),
    Color3.fromRGB(23, 28, 42),
  );
  Gradient.Rotation = 90;
  Gradient.Parent = Button;

  Buttons.push({
    Button,
    Stroke,
  });
}

// ==================================================
// Circular positioning
// ==================================================

function arrangeButtons() {
  const total = Buttons.size();

  if (total === 0) return;

  const buttonScale = math.max(
    0.12,
    0.3 - 0.05 * (total / 4),
  );

  const angleIncrement = (math.pi * 2) / total;

  for (let i = 0; i < total; i++) {
    const button = Buttons[i].Button;

    const angle = angleIncrement * i - math.pi / 2;

    const x = WHEEL_RADIUS * math.cos(angle);
    const y = WHEEL_RADIUS * math.sin(angle);

    button.Size = UDim2.fromScale(buttonScale, buttonScale);
    button.Position = UDim2.fromScale(
      0.5 + x,
      0.5 + y,
    );
  }
}

arrangeButtons();

// ==================================================
// Selection
// ==================================================

let selectedIndex: number | undefined;

function setSelected(index?: number) {
  selectedIndex = index;

  for (let i = 0; i < Buttons.size(); i++) {
    const entry = Buttons[i];
    const selected = i === index;

    entry.Button.BackgroundColor3 = selected
      ? COLORS.selected
      : COLORS.button;

    entry.Stroke.Color = selected
      ? COLORS.accent
      : Color3.fromRGB(85, 100, 130);

    entry.Stroke.Transparency = selected ? 0 : 0.3;
    entry.Stroke.Thickness = selected ? 2.5 : 1.5;

    entry.Button.TextColor3 = selected
      ? Color3.fromRGB(255, 255, 255)
      : COLORS.text;
  }
}

function updateSelection() {
  if (!Wheel.Visible || Emotes.size() === 0) return;

  const mouse = UserInputService.GetMouseLocation();

  const center = Wheel.AbsolutePosition.add(
    Wheel.AbsoluteSize.div(2),
  );

  const delta = mouse.sub(center);

  if (delta.Magnitude < DEAD_ZONE) {
    setSelected(undefined);
    return;
  }

  const total = Emotes.size();
  const increment = (math.pi * 2) / total;

  const angle = math.atan2(delta.Y, delta.X) + math.pi / 2;
  const normalized = (angle + math.pi * 2) % (math.pi * 2);

  const index =
    math.floor((normalized + increment / 2) / increment) % total;

  setSelected(index);
}

// ==================================================
// Open / Close
// ==================================================

let holding = false;

function openWheel() {
  setSelected(undefined);

  Overlay.Visible = true;
  Wheel.Visible = true;
  WheelScale.Scale = 0.9;

  const tween = TweenService.Create(
    WheelScale,
    new TweenInfo(
      0.18,
      Enum.EasingStyle.Back,
      Enum.EasingDirection.Out,
    ),
    { Scale: 1 },
  );

  tween.Play();
  updateSelection();
}

function closeWheel(commit: boolean) {
  if (!Wheel.Visible) return;

  if (commit && selectedIndex !== undefined) {
    const emote = Emotes[selectedIndex];

    if (emote) {
      playEmote(emote);
    }
  }

  Wheel.Visible = false;
  Overlay.Visible = false;

  setSelected(undefined);
}

// ==================================================
// Input
// ==================================================

UserInputService.InputBegan.Connect((input, processed) => {
  if (processed || input.KeyCode !== KEY || holding) return;

  holding = true;
  openWheel();
});

UserInputService.InputChanged.Connect((input) => {
  if (!holding) return;

  if (input.UserInputType === Enum.UserInputType.MouseMovement) {
    updateSelection();
  }
});

UserInputService.InputEnded.Connect((input) => {
  if (input.KeyCode !== KEY || !holding) return;

  holding = false;
  closeWheel(true);
});

UserInputService.WindowFocusReleased.Connect(() => {
  holding = false;
  closeWheel(false);
});

// ==================================================
// Character cleanup
// ==================================================

Player.CharacterAdded.Connect(() => {
  stopCurrentEmote();

  holding = false;
  closeWheel(false);
});
