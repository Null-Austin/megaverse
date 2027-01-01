import { Debris, Players, RunService, SoundService, TweenService } from "@rbxts/services";
import { getMatch } from "shared/game/net";
import { optionValue } from "shared/game/options";
import { SETTINGS } from "shared/game/settings";

const player = Players.LocalPlayer;
const match = getMatch();

const sound = new Instance("Sound");
sound.Name = "Music";
sound.Looped = true;
sound.Parent = SoundService;

const group = new Instance("SoundGroup");
group.Name = "Music";
group.Parent = SoundService;
sound.SoundGroup = group;
const sfx = SoundService.WaitForChild("SFX") as SoundGroup;

let lastPhase = "";
let lobbyTrack = SETTINGS.music.lobbyTracks[math.random(0, SETTINGS.music.lobbyTracks.size() - 1)];
let chaseTrack = "";

function chooseChaseTrack() {
  const configured = match.GetAttribute("ChaseMusic");
  if (typeIs(configured, "string")) return configured;
  return math.random(1, 100) === 1 ? SETTINGS.music.chaseRare : SETTINGS.music.chase;
}

function nearbyOpponent(): number | undefined {
  const role = player.GetAttribute("Role");
  if (role !== "killer" && role !== "survivor") return undefined;
  const mine = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
  if (!mine) return undefined;

  let closest = math.huge;
  for (const other of Players.GetPlayers()) {
    if (other === player) continue;
    const otherRole = other.GetAttribute("Role");
    const opponent = (role === "killer" && otherRole === "survivor") || (role === "survivor" && otherRole === "killer");
    if (!opponent) continue;
    const root = other.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    const humanoid = other.Character?.FindFirstChildOfClass("Humanoid");
    if (!root || !humanoid || humanoid.Health <= 0) continue;
    closest = math.min(closest, mine.Position.sub(root.Position).Magnitude);
  }
  return closest < 60 ? closest : undefined;
}

function pick(): [string, number] {
  const phase = match.GetAttribute("Phase");
  if (phase !== "round") return [lobbyTrack.id, 0.34];

  if (match.GetAttribute("LMS") === true) {
    const special = match.GetAttribute("LMSName") === "DISASSEMBLY";
    const lmsTrack = special ? SETTINGS.music.disassembly : SETTINGS.music.lms;
    return [lmsTrack !== "" ? lmsTrack : chaseTrack, 0.48];
  }

  const distance = nearbyOpponent();
  if (distance !== undefined) return [chaseTrack, 0.5 * (1 - distance / 60)];
  return ["", 0];
}

let scanAcc = 0;
let targetId = "";
let targetVol = 0;

RunService.Heartbeat.Connect((dt) => {
  scanAcc += dt;
  if (scanAcc >= 0.1) {
    scanAcc = 0;
    const phase = tostring(match.GetAttribute("Phase") ?? "");
    if (phase !== lastPhase) {
      if (phase === "round") chaseTrack = chooseChaseTrack();
      else if (phase === "intermission" || phase === "waiting") {
        lobbyTrack = SETTINGS.music.lobbyTracks[math.random(0, SETTINGS.music.lobbyTracks.size() - 1)];
      }
      lastPhase = phase;
    }

    const [id, volume] = pick();
    targetId = id;
    targetVol = volume;
    group.Volume = optionValue(player, "music");
    sfx.Volume = optionValue(player, "sfx");
  }

  if (sound.SoundId !== targetId) {
    if (sound.IsPlaying && sound.SoundId !== "") {
      const outgoing = sound.Clone();
      outgoing.Name = "MusicFadeOut";
      outgoing.Looped = false;
      outgoing.Parent = SoundService;
      outgoing.SoundGroup = group;
      outgoing.Volume = sound.Volume;
      outgoing.Play();
      TweenService.Create(outgoing, new TweenInfo(1.25), { Volume: 0 }).Play();
      Debris.AddItem(outgoing, 1.4);
    }
    sound.Stop();
    sound.Volume = 0;
    sound.SoundId = targetId;
    if (targetId !== "") sound.Play();
  }
  const alpha = 1 - math.exp(-3.2 * dt);
  sound.Volume += (targetVol - sound.Volume) * alpha;
});
