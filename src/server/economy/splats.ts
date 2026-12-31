import { Players, TweenService, Workspace } from "@rbxts/services";
import { award } from "../data/profile";
import { match, playSound } from "../game/state";

// ink splats to mop up while you wait. a gold one turns up now and then
const PER_WAVE = 7;
const PER_PLAYER = 10;

const folder = new Instance("Folder");
folder.Name = "InkSplats";

const taken = new Map<Player, number>();

function drop(around: Vector3) {
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [folder];
  const from = around.add(new Vector3(math.random(-35, 35), 25, math.random(-35, 35)));
  const hit = Workspace.Raycast(from, new Vector3(0, -80, 0), params);
  if (!hit) return;

  const gold = math.random(1, 25) === 1;
  const color = gold ? Color3.fromRGB(255, 205, 60) : Color3.fromRGB(120, 60, 190);

  // a flat puddle with a few droplets off it
  const puddle = new Instance("Part");
  puddle.Name = gold ? "GoldSplat" : "Splat";
  puddle.Shape = Enum.PartType.Cylinder;
  puddle.Size = new Vector3(0.12, 2.4, 2.4);
  puddle.CFrame = new CFrame(hit.Position.add(new Vector3(0, 0.07, 0))).mul(CFrame.Angles(0, 0, math.rad(90)));
  puddle.Anchored = true;
  puddle.CanCollide = false;
  puddle.Color = color;
  puddle.Material = gold ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
  for (let i = 0; i < 4; i++) {
    const bit = new Instance("Part");
    bit.Shape = Enum.PartType.Ball;
    const size = 0.25 + math.random() * 0.35;
    bit.Size = new Vector3(size, size, size);
    const angle = math.random() * math.pi * 2;
    bit.Position = hit.Position.add(new Vector3(math.cos(angle) * 1.7, size / 4, math.sin(angle) * 1.7));
    bit.Anchored = true;
    bit.CanCollide = false;
    bit.Color = color;
    bit.Material = puddle.Material;
    bit.Parent = puddle;
  }

  let gone = false;
  puddle.Touched.Connect((other) => {
    const player = Players.GetPlayerFromCharacter(other.Parent);
    if (gone || !player || match.GetAttribute("Phase") === "round") return;
    const count = taken.get(player) ?? 0;
    if (count >= PER_PLAYER) return;
    gone = true;
    taken.set(player, count + 1);
    award(player, gold ? 25 : 2, gold ? "Golden splat!" : "Mopped a splat");
    playSound(puddle, "rbxasset://sounds/clickfast.wav", 0.8, gold ? 0.7 : 1.6);
    TweenService.Create(puddle, new TweenInfo(0.25), { Transparency: 1 }).Play();
    for (const bit of puddle.GetChildren()) if (bit.IsA("BasePart")) bit.Transparency = 1;
    task.delay(1, () => puddle.Destroy());
  });
  puddle.Parent = folder;
}

export function startSplats() {
  folder.Parent = Workspace;
  Players.PlayerRemoving.Connect((player) => taken.delete(player));

  const onPhase = () => {
    folder.ClearAllChildren();
    taken.clear();
    if (match.GetAttribute("Phase") !== "intermission") return;
    const spawns = Workspace.GetDescendants().filter((d): d is SpawnLocation => d.IsA("SpawnLocation"));
    if (spawns.size() === 0) return;
    for (let i = 0; i < PER_WAVE; i++) drop(spawns[math.random(0, spawns.size() - 1)].Position);
  };
  match.GetAttributeChangedSignal("Phase").Connect(onPhase);
}
