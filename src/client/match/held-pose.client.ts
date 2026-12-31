import { Players } from "@rbxts/services";

// raise the arm while a picked-up item is in your hand (client side so it replicates)
const player = Players.LocalPlayer;

function watch(character: Model) {
  const humanoid = character.WaitForChild("Humanoid") as Humanoid;
  const animator = humanoid.WaitForChild("Animator") as Animator;
  const animation = new Instance("Animation");
  animation.AnimationId = humanoid.RigType === Enum.HumanoidRigType.R15 ? "rbxassetid://507768375" : "rbxassetid://182393478";
  let track: AnimationTrack | undefined;

  character.ChildAdded.Connect((child) => {
    if (child.Name !== "HeldItem") return;
    if (!track) {
      track = animator.LoadAnimation(animation);
      track.Priority = Enum.AnimationPriority.Action;
      track.Looped = true;
    }
    if (!track.IsPlaying) track.Play(0.15);
  });
  character.ChildRemoved.Connect(() => {
    task.defer(() => {
      if (!character.FindFirstChild("HeldItem")) track?.Stop(0.15);
    });
  });
}

player.CharacterAdded.Connect(watch);
if (player.Character) task.spawn(watch, player.Character);
