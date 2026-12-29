import { AssetService, Players, ReplicatedStorage } from "@rbxts/services";

const BUNDLE_ID = 2589676473001;

let cachedDescription: HumanoidDescription | undefined;

function getBundleDescription(): HumanoidDescription {
  if (cachedDescription) return cachedDescription;

  const details = AssetService.GetBundleDetailsAsync(BUNDLE_ID);
  const outfit = details.Items.find(
    (item) => item.Type === "UserOutfit"
  );

  assert(outfit, `Bundle ${BUNDLE_ID} has no outfit`);

  cachedDescription =
    Players.GetHumanoidDescriptionFromOutfitIdAsync(outfit.Id);

  return cachedDescription;
}

Players.PlayerAdded.Connect((player) => {
  player.CharacterAppearanceLoaded.Connect(async (character) => {
    const appearance = await Players.GetCharacterAppearanceInfoAsync(
      player.UserId
    );

    // round characters get their own look, leave them alone
    if (ReplicatedStorage.FindFirstChild("Match")?.GetAttribute("Phase") === "loading") return;

    // Only apply the bundle to R6 avatars.
    if (appearance.playerAvatarType !== "R6") return;

    const humanoid = character.WaitForChild("Humanoid") as Humanoid;

    const bundle = getBundleDescription();
    const description = humanoid.GetAppliedDescription();

    description.Head = bundle.Head;
    description.Torso = bundle.Torso;
    description.LeftArm = bundle.LeftArm;
    description.RightArm = bundle.RightArm;
    description.LeftLeg = bundle.LeftLeg;
    description.RightLeg = bundle.RightLeg;

    await humanoid.ApplyDescriptionAsync(description);
  });
});