
import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { findEmote } from "shared/animations";

const player = Players.LocalPlayer;
const remote = ReplicatedStorage.WaitForChild("EmoteSync") as RemoteEvent;

const tracks = new Map<Player, AnimationTrack>();
// onEnd calls still owed, for emotes that have started
const pendingEnds = new Map<Player, () => void>();

let currentTrack: AnimationTrack | undefined;
let movementConnection: RBXScriptConnection | undefined;

function stopPlayerAnimation(target: Player) {
  tracks.get(target)?.Stop(0.15);
  tracks.delete(target);

  if (target === player) {
    currentTrack = undefined;
    movementConnection?.Disconnect();
    movementConnection = undefined;
  }

  const onEnd = pendingEnds.get(target);
  pendingEnds.delete(target);
  if (onEnd) task.spawn(onEnd);
}

function playSyncedAnimation(
  target: Player,
  animationId: string,
  startedAt: number,
) {
  const character = target.Character;
  if (!character) return;

  const humanoid = character.FindFirstChildOfClass("Humanoid");
  if (!humanoid) return;

  const root = character.FindFirstChild("HumanoidRootPart") as BasePart;
  if (!root) return;

  const animator = humanoid.FindFirstChildOfClass("Animator");
  if (!animator) return;

  stopPlayerAnimation(target);

  const animation = new Instance("Animation");
  animation.AnimationId = animationId;

  const track = animator.LoadAnimation(animation);
  track.Priority = Enum.AnimationPriority.Action;
  track.Looped = true;

  tracks.set(target, track);

  if (target === player) {
    currentTrack = track;

    movementConnection = humanoid
      .GetPropertyChangedSignal("MoveDirection")
      .Connect(() => {
        if (humanoid.MoveDirection.Magnitude > 0) {
          stopAnimation();
        }
      });
  }

  const delay = math.max(
    0,
    startedAt - Workspace.GetServerTimeNow(),
  );

  task.delay(delay, () => {
    if (tracks.get(target) !== track) return;

    track.Play(0.15);

    const emote = findEmote(animationId);
    if (emote) {
      pendingEnds.set(target, () => emote.onEnd?.(target, character));
      if (emote.onStart) task.spawn(emote.onStart, target, character);
    }

    task.spawn(() => {
      while (track.Length <= 0 && tracks.get(target) === track) {
        task.wait();
      }

      if (tracks.get(target) !== track) return;

      track.TimePosition =
        (Workspace.GetServerTimeNow() - startedAt) % track.Length;
    });
  });
}

remote.OnClientEvent.Connect(
  (action: unknown, target: unknown, animationId: unknown, startedAt: unknown) => {
    if (!typeIs(target, "Instance") || !target.IsA("Player")) return;

    if (action === "stop") {
      stopPlayerAnimation(target);
      return;
    }

    if (
      action === "play" &&
      typeIs(animationId, "string") &&
      typeIs(startedAt, "number")
    ) {
      playSyncedAnimation(target, animationId, startedAt);
    }
  },
);

// The server's "stop" can't name a player who has already left.
Players.PlayerRemoving.Connect(stopPlayerAnimation);

export function playAnimation(
  animationId: string,
  looped = false,
): AnimationTrack | undefined {
  if (!looped) {
    warn("Only looping animations are currently supported.");
    return undefined;
  }

  remote.FireServer("play", animationId);
  return undefined;
}

export function stopAnimation() {
  remote.FireServer("stop");
  stopPlayerAnimation(player);
}

export function isCustomAnimationPlaying(): boolean {
  return currentTrack !== undefined;
}
