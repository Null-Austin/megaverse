
import type { Emote } from "shared/lib/emote-types";

let activeSong: Sound | undefined;
let activePlayer: Player | undefined;

function stopSong() {
  if (activeSong) {
    activeSong.Stop();
    activeSong.Destroy();
    activeSong = undefined;
    activePlayer = undefined;
  }
}

const emote: Emote = {
  text: "Mesmerizer",
  animationId: "rbxassetid://88061279235432",
  order: 4,

  onStart: (player, character) => {
    // Ensure only one song plays globally.
    stopSong();

    const root = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (!root) return;

    const song = new Instance("Sound");
    song.Name = "MesmerizerSong";
    song.SoundId = "rbxassetid://106334146234143";
    song.Volume = 0.8;
    song.Looped = true;
    song.RollOffMinDistance = 20;
    song.RollOffMaxDistance = 150;
    song.Parent = root;

    activeSong = song;
    activePlayer = player;

    song.Play();
  },

  onEnd: (player) => {
    // Don't stop another player's newer song.
    if (activePlayer === player) {
      stopSong();
    }
  },
};

export = emote;
