import { AssetService, Players } from "@rbxts/services";

const BUNDLE_ID = 2589676473001;

let cachedDescription: HumanoidDescription | undefined;

function getBundleDescription(): HumanoidDescription {
  if (cachedDescription) return cachedDescription;

  const details = AssetService.GetBundleDetailsAsync(BUNDLE_ID);
  const outfit = details.Items.find((item) => item.Type === "UserOutfit");
  assert(outfit, `Bundle ${BUNDLE_ID} has no outfit`);

  cachedDescription = Players.GetHumanoidDescriptionFromOutfitIdAsync(outfit.Id);
  return cachedDescription;
}

Players.PlayerAdded.Connect((player) => {
  player.CharacterAppearanceLoaded.Connect((character) => {
    const humanoid = character.WaitForChild("Humanoid") as Humanoid;

    if (humanoid.RigType !== Enum.HumanoidRigType.R15) {
      warn("Set the game's Avatar Type to R15 in Studio");
      return;
    }

    const bundle = getBundleDescription();
    const description = humanoid.GetAppliedDescription();

    description.Head = bundle.Head;
    description.Torso = bundle.Torso;
    description.LeftArm = bundle.LeftArm;
    description.RightArm = bundle.RightArm;
    description.LeftLeg = bundle.LeftLeg;
    description.RightLeg = bundle.RightLeg;

    humanoid.ApplyDescriptionAsync(description);
  });
});