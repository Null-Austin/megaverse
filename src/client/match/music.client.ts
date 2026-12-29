import { Players, RunService, SoundService } from "@rbxts/services";
import { getMatch } from "shared/game/net";
import { optionValue } from "shared/game/options";
import { SETTINGS } from "shared/game/settings";

const player = Players.LocalPlayer;
const match = getMatch();

const sound = new Instance("Sound");
sound.Name = "Music";
sound.Looped = true;
sound.Parent = SoundService;

// both sliders in the settings menu just move these groups
const group = new Instance("SoundGroup");
group.Name = "Music";
group.Parent = SoundService;
sound.SoundGroup = group;
const sfx = SoundService.WaitForChild("SFX") as SoundGroup;

function pick(): [string, number] {
  const phase = match.GetAttribute("Phase");
  if (phase !== "round") return [SETTINGS.music.lobby, 0.3];

  if (match.GetAttribute("LMS") === true) {
    const special = match.GetAttribute("LMSName") === "DISASSEMBLY";
    return [special ? SETTINGS.music.disassembly : SETTINGS.music.lms, 0.6];
  }

  // chase theme gets louder the closer the killer is
  if (player.GetAttribute("Role") === "survivor") {
    const me = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    const killer = Players.GetPlayers().find((p) => p.GetAttribute("Role") === "killer");
    const them = killer?.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (me && them) {
      const dist = me.Position.sub(them.Position).Magnitude;
      if (dist < 60) return [SETTINGS.music.chase, 0.6 * (1 - dist / 60)];
    }
  }
  return ["", 0];
}

let scanAcc = 0;
let targetId = "";
let targetVol = 0;

RunService.Heartbeat.Connect((dt) => {
  scanAcc += dt;
  if (scanAcc >= 0.1) {
    scanAcc = 0;
    const [id, volume] = pick();
    targetId = id;
    targetVol = volume;
    group.Volume = optionValue(player, "music");
    sfx.Volume = optionValue(player, "sfx");
  }

  if (sound.SoundId !== targetId) {
    sound.Stop();
    sound.Volume = 0;
    sound.SoundId = targetId;
    if (targetId !== "") sound.Play();
  }
  const alpha = 1 - math.exp(-5 * dt);
  sound.Volume += (targetVol - sound.Volume) * alpha;
});
