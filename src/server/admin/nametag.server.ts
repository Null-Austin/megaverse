import { Players, TextChatService, Workspace } from "@rbxts/services";
import { getRoleTag, type RoleName } from "./roles";

const nametagModel = Workspace.WaitForChild("nametag") as Model;
const nametagTemplate = nametagModel.WaitForChild("Nametag") as BillboardGui;

function toggleTag(player: Player) {
  const char = player.Character;
  if (!char) return;

  const nametag = char.FindFirstChild("Nametag") as BillboardGui | undefined;
  const frame = nametag?.FindFirstChild("Frame") as Frame | undefined;
  const tagLabel = frame?.FindFirstChild("Tag") as TextLabel | undefined;
  if (!tagLabel) return;

  const roleTag = getRoleTag(player);
  if (tagLabel.Text === "" && roleTag !== "Player") {
    tagLabel.Text = roleTag;
  } else {
    tagLabel.Text = "";
  }
}

// Slash command (/tag)
const tagCommand = new Instance("TextChatCommand");
tagCommand.Name = "TagCommand";
tagCommand.PrimaryAlias = "/tag";
tagCommand.AutocompleteVisible = true;
tagCommand.Parent = TextChatService;

tagCommand.Triggered.Connect((textSource) => {
  const player = Players.GetPlayerByUserId(textSource.UserId);
  if (player) toggleTag(player);
});

// Prefix chat command (!tag) for both TextChatService and legacy chat
TextChatService.MessageReceived.Connect((message) => {
  const source = message.TextSource;
  if (!source) return;
  if (message.Text.lower().gsub("^%s*(.-)%s*$", "%1")[0] === "!tag") {
    const player = Players.GetPlayerByUserId(source.UserId);
    if (player) toggleTag(player);
  }
});

Players.PlayerAdded.Connect((player) => {
  player.CharacterAdded.Connect((char) => {
    const clone = nametagTemplate.Clone();
    clone.Parent = char;

    const head = char.WaitForChild("Head") as BasePart;
    clone.Adornee = head;

    const frame = clone.FindFirstChild("Frame") as Frame | undefined;
    const usernameLabel = frame?.FindFirstChild("Username") as TextLabel | undefined;
    const tagLabel = frame?.FindFirstChild("Tag") as TextLabel | undefined;

    if (usernameLabel) usernameLabel.Text = player.Name;
    if (tagLabel) tagLabel.Text = "";

    const humanoid = char.WaitForChild("Humanoid") as Humanoid;
    humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
    humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;
  });
});

// Optional helper export if you also want role-based tag text in roles.ts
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