import { Players } from "@rbxts/services";

let currentTrack: AnimationTrack | undefined;
let movementConnection: RBXScriptConnection | undefined;

export function playAnimation(
  animationId: string,
  looped = false,
): AnimationTrack {
  const player = Players.LocalPlayer;

  const character =
    player.Character ?? player.CharacterAdded.Wait()[0];

  const humanoid = character.WaitForChild("Humanoid") as Humanoid;
  const animator = humanoid.WaitForChild("Animator") as Animator;

  // Stop previous animation and movement listener.
  currentTrack?.Stop(0.15);
  movementConnection?.Disconnect();

  const animation = new Instance("Animation");
  animation.AnimationId = animationId;

  const track = animator.LoadAnimation(animation);

  track.Priority = Enum.AnimationPriority.Action;
  track.Looped = looped;

  currentTrack = track;

  // Stop emote when player moves.
  movementConnection = humanoid
    .GetPropertyChangedSignal("MoveDirection")
    .Connect(() => {
      if (humanoid.MoveDirection.Magnitude > 0) {
        stopAnimation();
      }
    });

  track.Play(0.15);

  return track;
}

export function stopAnimation() {
  currentTrack?.Stop(0.15);
  currentTrack = undefined;

  movementConnection?.Disconnect();
  movementConnection = undefined;
}

export function isCustomAnimationPlaying(): boolean {
  return currentTrack !== undefined;
}