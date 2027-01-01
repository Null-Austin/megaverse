import { Players, ProximityPromptService, TweenService } from "@rbxts/services";

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;

function keyLabel(prompt: ProximityPrompt): string {
  const code = prompt.KeyboardKeyCode;
  if (code === Enum.KeyCode.Unknown) return "E";
  return code.Name;
}

function buildPromptGui(prompt: ProximityPrompt, inputType: Enum.ProximityPromptInputType): BillboardGui {
  const gui = new Instance("BillboardGui");
  gui.Name = "CustomPrompt";
  gui.AlwaysOnTop = true;
  gui.Size = UDim2.fromOffset(180, 34);
  gui.StudsOffset = new Vector3(0, 1.8, 0);
  gui.Adornee = prompt.Parent?.IsA("BasePart")
    ? prompt.Parent
    : prompt.Parent?.IsA("Attachment")
      ? prompt.Parent
      : prompt.Parent?.FindFirstChildWhichIsA("BasePart");
  gui.Parent = playerGui;

  const pill = new Instance("Frame");
  pill.AnchorPoint = new Vector2(0.5, 0.5);
  pill.Position = UDim2.fromScale(0.5, 0.5);
  pill.Size = UDim2.fromOffset(0, 30);
  pill.AutomaticSize = Enum.AutomaticSize.X;
  pill.BackgroundColor3 = Color3.fromRGB(240, 231, 209);
  pill.Rotation = -2;
  pill.BorderSizePixel = 0;
  pill.Parent = gui;

  const stroke = new Instance("UIStroke");
  stroke.Color = Color3.fromRGB(16, 11, 18);
  stroke.Thickness = 3;
  stroke.Parent = pill;

  const pad = new Instance("UIPadding");
  pad.PaddingLeft = new UDim(0, 5);
  pad.PaddingRight = new UDim(0, 10);
  pad.Parent = pill;

  const layout = new Instance("UIListLayout");
  layout.FillDirection = Enum.FillDirection.Horizontal;
  layout.VerticalAlignment = Enum.VerticalAlignment.Center;
  layout.Padding = new UDim(0, 7);
  layout.Parent = pill;

  const keyBox = new Instance("TextLabel");
  keyBox.Size = UDim2.fromOffset(22, 20);
  keyBox.BackgroundColor3 = Color3.fromRGB(16, 11, 18);
  keyBox.BorderSizePixel = 0;
  keyBox.Font = Enum.Font.PermanentMarker;
  keyBox.Text = inputType === Enum.ProximityPromptInputType.Gamepad ? prompt.GamepadKeyCode.Name.gsub("Button", "")[0] : keyLabel(prompt);
  keyBox.TextSize = 12;
  keyBox.TextColor3 = Color3.fromRGB(250, 245, 232);
  keyBox.Parent = pill;

  const text = new Instance("TextLabel");
  text.Size = UDim2.fromOffset(0, 20);
  text.AutomaticSize = Enum.AutomaticSize.X;
  text.BackgroundTransparency = 1;
  text.Font = Enum.Font.PatrickHand;
  text.Text = prompt.ObjectText.size() > 0 ? `${prompt.ActionText} ${prompt.ObjectText}` : prompt.ActionText;
  text.TextSize = 18;
  text.TextColor3 = Color3.fromRGB(44, 40, 52);
  text.Parent = pill;

  const scale = new Instance("UIScale");
  scale.Scale = 0.86;
  scale.Parent = pill;
  TweenService.Create(scale, new TweenInfo(0.11, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Scale: 1 }).Play();

  return gui;
}

const active = new Map<ProximityPrompt, BillboardGui>();

// Force every prompt to render with our custom UI instead of Roblox's bulky default card
ProximityPromptService.PromptShown.Connect((prompt, inputType) => {
  for (const [oldPrompt, gui] of active) {
    if (oldPrompt !== prompt) {
      gui.Destroy();
      active.delete(oldPrompt);
    }
  }
  if (prompt.Style !== Enum.ProximityPromptStyle.Custom) {
    prompt.Style = Enum.ProximityPromptStyle.Custom;
  }
  const existing = active.get(prompt);
  if (existing) existing.Destroy();
  const gui = buildPromptGui(prompt, inputType);
  active.set(prompt, gui);
  prompt.AncestryChanged.Connect((_, parent) => {
    if (!parent && active.get(prompt) === gui) {
      gui.Destroy();
      active.delete(prompt);
    }
  });
});

ProximityPromptService.PromptHidden.Connect((prompt) => {
  const gui = active.get(prompt);
  if (gui) {
    gui.Destroy();
    active.delete(prompt);
  }
});
