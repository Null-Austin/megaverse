// Name tags, built here so there is no template to lose. A marker name, the @handle, and a taped-on
// sticker for staff who are on duty. Scale stays fixed and MaxDistance keeps the sky clear.
import { Players, ReplicatedStorage } from "@rbxts/services";
import { getRole, hasRole } from "./roles";

const tagToggleEvent = new Instance("RemoteEvent");
tagToggleEvent.Name = "TagToggleEvent";
tagToggleEvent.Parent = ReplicatedStorage;

const lastToggle = new Map<Player, number>();
const showing = new Set<Player>(); // staff who asked to wear their rank off duty

const TITLES: Record<string, string> = { moderator: "MOD", admin: "ADMIN", buddy: "BUDDY", developer: "DEV" };

function line(parent: GuiObject, order: number, text: string, size: number, font: Enum.Font, color: Color3, height: number) {
  const label = new Instance("TextLabel");
  label.LayoutOrder = order;
  label.Size = new UDim2(1, 0, 0, height);
  label.BackgroundTransparency = 1;
  label.Font = font;
  label.Text = text;
  label.TextSize = size;
  label.TextColor3 = color;
  label.TextStrokeColor3 = Color3.fromRGB(16, 11, 18);
  label.TextStrokeTransparency = 0;
  label.Parent = parent;
  return label;
}

function refresh(player: Player) {
  const gui = player.Character?.FindFirstChild("Nametag") as BillboardGui | undefined;
  const sticker = gui?.FindFirstChild("Tag", true) as TextLabel | undefined;
  const name = gui?.FindFirstChild("Username", true) as TextLabel | undefined;
  if (!sticker || !name) return;
  const title = TITLES[getRole(player)];
  const duty = player.GetAttribute("StaffMode") === true;
  sticker.Visible = title !== undefined && (duty || showing.has(player));
  sticker.Text = duty ? `${title ?? "STAFF"} - ON DUTY` : (title ?? "");
  name.Text = player.GetAttribute("Pass_club") === true ? `★ ${player.DisplayName}` : player.DisplayName;
}

function apply(player: Player, character: Model) {
  character.FindFirstChild("Nametag")?.Destroy();
  const head = character.WaitForChild("Head", 10) as BasePart | undefined;
  const humanoid = character.WaitForChild("Humanoid", 10) as Humanoid | undefined;
  if (!head || !humanoid) return;
  humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
  humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;

  const gui = new Instance("BillboardGui");
  gui.Name = "Nametag";
  gui.Size = UDim2.fromOffset(200, 62);
  gui.StudsOffsetWorldSpace = new Vector3(0, head.Size.Y / 2 + 2.6, 0);
  gui.MaxDistance = 60;
  gui.LightInfluence = 0;
  gui.Adornee = head;

  const box = new Instance("Frame");
  box.Size = UDim2.fromScale(1, 1);
  box.BackgroundTransparency = 1;
  box.Parent = gui;
  const layout = new Instance("UIListLayout");
  layout.SortOrder = Enum.SortOrder.LayoutOrder;
  layout.HorizontalAlignment = Enum.HorizontalAlignment.Center;
  layout.VerticalAlignment = Enum.VerticalAlignment.Bottom;
  layout.Parent = box;

  const sticker = line(box, 0, "", 13, Enum.Font.PermanentMarker, Color3.fromRGB(150, 224, 72), 18);
  sticker.Name = "Tag";
  sticker.Size = UDim2.fromOffset(120, 18);
  sticker.BackgroundTransparency = 0;
  sticker.BackgroundColor3 = Color3.fromRGB(122, 76, 160);
  sticker.Rotation = -3;
  const corner = new Instance("UICorner");
  corner.CornerRadius = new UDim(0, 4);
  corner.Parent = sticker;

  line(box, 1, "", 19, Enum.Font.PermanentMarker, Color3.fromRGB(250, 245, 232), 22).Name = "Username";
  line(box, 2, `@${player.Name}`, 13, Enum.Font.PatrickHand, Color3.fromRGB(218, 208, 192), 14);
  gui.Parent = character;
  refresh(player);
}

tagToggleEvent.OnServerEvent.Connect((player) => {
  const now = os.clock();
  if (now - (lastToggle.get(player) ?? 0) < 0.25 || !hasRole(player, "moderator")) return;
  lastToggle.set(player, now);
  if (showing.has(player)) showing.delete(player);
  else showing.add(player);
  refresh(player);
});

function hook(player: Player) {
  player.DevEnableMouseLock = false; // no roblox shift lock: we have our own on Ctrl
  player.CharacterAdded.Connect((character) => apply(player, character));
  player.GetAttributeChangedSignal("StaffMode").Connect(() => refresh(player));
  player.GetAttributeChangedSignal("Pass_club").Connect(() => refresh(player));
  player.GetAttributeChangedSignal("CurrentRole").Connect(() => refresh(player));
  if (player.Character) task.spawn(apply, player, player.Character);
}

Players.PlayerAdded.Connect(hook);
Players.PlayerRemoving.Connect((player) => {
  lastToggle.delete(player);
  showing.delete(player);
});
for (const player of Players.GetPlayers()) hook(player);
