import { Players } from "@rbxts/services";
import { version } from "shared/version";

const TextLabel = new Instance("TextLabel");
TextLabel.AnchorPoint = new Vector2(0.5, 1);
TextLabel.BackgroundColor3 = new Color3(1, 1, 1);
TextLabel.BackgroundTransparency = 1;
TextLabel.BorderColor3 = new Color3(0, 0, 0);
TextLabel.BorderSizePixel = 0;
TextLabel.Position = new UDim2(0.5, 0, 1, 0);
TextLabel.Size = new UDim2(0, 75, 0, 15);
TextLabel.Font = Enum.Font.SourceSans;
TextLabel.RichText = true;
TextLabel.Text = `<b>v${version}</b>`;
TextLabel.TextColor3 = new Color3(175 / 255, 175 / 255, 175 / 255);
TextLabel.TextSize = 14;

const versionGui = new Instance("ScreenGui");
versionGui.Name = "VersionGui";
versionGui.ResetOnSpawn = false;
versionGui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;

versionGui.Parent = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
TextLabel.Parent = versionGui;