import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { getRoleTag, type RoleName } from "./roles";

const nametagModel = Workspace.WaitForChild("nametag") as Model;
const nametagTemplate = nametagModel.WaitForChild("Nametag") as BillboardGui;

const tagToggleEvent = new Instance("RemoteEvent");
tagToggleEvent.Name = "TagToggleEvent";
tagToggleEvent.Parent = ReplicatedStorage;

const TOGGLE_DEBOUNCE_SECONDS = 0.25;
const lastToggleByUser = new Map<number, number>();

function toggleTag(player: Player) {
  const now = os.clock();
  const prev = lastToggleByUser.get(player.UserId) ?? 0;
  if (now - prev < TOGGLE_DEBOUNCE_SECONDS) return;
  lastToggleByUser.set(player.UserId, now);

  const char = player.Character;
  if (!char) return;

  const nametag = char.FindFirstChild("Nametag") as BillboardGui | undefined;
  const tagLabel = nametag?.FindFirstChild("Tag", true) as TextLabel | undefined;
  if (!nametag || !tagLabel) return;

  const roleTag = getRoleTag(player);
  if (tagLabel.Text === "" && roleTag !== "Player") {
    tagLabel.Text = roleTag;
    tagLabel.Visible = true;
  } else {
    tagLabel.Text = "";
    tagLabel.Visible = false;
  }
}

function applyNametag(player: Player, char: Model) {
  char.FindFirstChild("Nametag")?.Destroy();

  const clone = nametagTemplate.Clone();
  clone.Parent = char;

  const head = char.WaitForChild("Head") as BasePart;
  clone.Adornee = head;

  const usernameLabel = clone.FindFirstChild("Username", true) as TextLabel | undefined;
  const tagLabel = clone.FindFirstChild("Tag", true) as TextLabel | undefined;

  if (usernameLabel) usernameLabel.Text = player.Name;
  if (tagLabel) {
    tagLabel.Text = "";
    tagLabel.Visible = false;
  }

  const humanoid = char.WaitForChild("Humanoid") as Humanoid;
  humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
  humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;
}

tagToggleEvent.OnServerEvent.Connect((player) => {
  toggleTag(player);
});

function hookPlayer(player: Player) {
  player.CharacterAdded.Connect((char) => applyNametag(player, char));
  if (player.Character) {
    applyNametag(player, player.Character);
  }

  player.Chatted.Connect((message) => {
    const trimmed = message.lower().gsub("^%s*(.-)%s*$", "%1")[0];
    if (trimmed === "!tag" || trimmed === "/tag") {
      toggleTag(player);
    }
  });
}

Players.PlayerAdded.Connect(hookPlayer);
Players.PlayerRemoving.Connect((player) => {
  lastToggleByUser.delete(player.UserId);
});

for (const player of Players.GetPlayers()) {
  hookPlayer(player);
}

export function defaultTagForRole(role: RoleName): string {
  switch (role) {
    case "developer":
      return "Developer";
    case "buddy":
      return "Buddy";
    case "admin":
      return "Admin";
    case "moderator":
      return "Mod";
    default:
      return "Player";
  }
}