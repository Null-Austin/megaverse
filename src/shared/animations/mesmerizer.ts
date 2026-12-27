import type { Emote } from "shared/lib/emote-types";

let song: Sound | undefined;

const emote: Emote = {
  text: "Mesmerizer",
  animationId: "rbxassetid://88061279235432",
  order: 4,

  onStart: (player, character) => {
    let humanoid = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (!humanoid) return;
    song = new Instance("Sound");
    song.SoundId = "rbxassetid://106334146234143";
    song.Volume = 0.5;
    song.Looped = true;
    song.Parent = humanoid;
    song.Playing = true;
  },

  onEnd: (player, character) => {
    if (song) {
      song.Destroy();
      song = undefined;
    }
  },
};

export = emote;
