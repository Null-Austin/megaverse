import { Debris, Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { sfx } from "./state";

const PARTY = [
  Color3.fromRGB(255, 80, 80),
  Color3.fromRGB(255, 210, 60),
  Color3.fromRGB(80, 220, 120),
  Color3.fromRGB(70, 170, 255),
  Color3.fromRGB(220, 110, 255),
];
export const CHEESE = Color3.fromRGB(255, 196, 40);

export function honk(speed = 2.4) {
  const sound = new Instance("Sound");
  sound.SoundId = "rbxasset://sounds/electronicpingshort.wav";
  sound.PlaybackSpeed = speed;
  sound.Volume = 1;
  sound.SoundGroup = sfx;
  sound.Parent = Workspace;
  sound.Play();
  Debris.AddItem(sound, 3);
}

export function confetti(position: Vector3) {
  for (let i = 0; i < 40; i++) {
    const bit = new Instance("Part");
    bit.Size = new Vector3(0.3, 0.05, 0.5);
    bit.Color = PARTY[i % PARTY.size()];
    bit.CanCollide = false;
    bit.CanTouch = false;
    bit.CanQuery = false;
    bit.CFrame = new CFrame(position.add(new Vector3(0, 3, 0)));
    bit.AssemblyLinearVelocity = new Vector3(math.random(-25, 25), math.random(25, 55), math.random(-25, 25));
    bit.AssemblyAngularVelocity = new Vector3(math.random(-20, 20), math.random(-20, 20), math.random(-20, 20));
    // floaty
    const float = new Instance("BodyForce");
    float.Force = new Vector3(0, bit.GetMass() * Workspace.Gravity * 0.8, 0);
    float.Parent = bit;
    bit.Parent = Workspace;
    Debris.AddItem(bit, 4);
  }
}

export function confettiForAll() {
  for (const player of Players.GetPlayers()) {
    const root = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (root) confetti(root.Position);
  }
}

export function cheeseChunk(size: number) {
  const chunk = new Instance("WedgePart");
  chunk.Name = "Cheese";
  chunk.Size = new Vector3(size * 0.7, size * 0.6, size);
  chunk.Color = CHEESE;
  chunk.Material = Enum.Material.SmoothPlastic;
  return chunk;
}

// the thing in the lobby. click it. you know you want to
export function sacredCheese() {
  const cheese = cheeseChunk(5);
  cheese.Name = "TheSacredCheese";
  cheese.Anchored = true;
  cheese.CFrame = new CFrame(9, 2, -22).mul(CFrame.Angles(0, math.rad(35), 0));

  const click = new Instance("ClickDetector");
  click.Parent = cheese;
  let clicks = 0;
  let last = 0;
  click.MouseClick.Connect((player) => {
    if (os.clock() - last < 0.3) return;
    last = os.clock();
    clicks++;
    honk(1.5 + (clicks % 10) * 0.15);
    if (clicks % 50 === 0) {
      confetti(cheese.Position);
      (ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined)?.FireAllClients(
        "banner",
        `${player.DisplayName} has pleased the cheese`,
      );
    }
  });
  cheese.Parent = Workspace.FindFirstChild("map");
}
