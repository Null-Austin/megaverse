import { InsertService } from "@rbxts/services";

// backup look for when the place has no StarterPlayer.CharacterRigs

interface PartOptions {
  name?: string;
  shape?: Enum.PartType;
  material?: Enum.Material;
}

function add(model: Model, limb: string, size: Vector3, offset: CFrame, color: Color3, options: PartOptions = {}) {
  const base = model.FindFirstChild(limb) as BasePart | undefined;
  if (!base) return;
  const part = new Instance("Part");
  part.Name = options.name ?? "Costume";
  part.Shape = options.shape ?? Enum.PartType.Block;
  part.Size = size;
  part.Color = color;
  part.Material = options.material ?? Enum.Material.SmoothPlastic;
  part.CanCollide = false;
  part.CanQuery = false;
  part.Massless = true;
  part.TopSurface = Enum.SurfaceType.Smooth;
  part.CFrame = base.CFrame.mul(offset);
  const weld = new Instance("WeldConstraint");
  weld.Part0 = base;
  weld.Part1 = part;
  weld.Parent = part;
  part.Parent = model;
  return part;
}

function strip(model: Model) {
  for (const child of model.GetChildren()) {
    if (child.IsA("Accessory") || child.IsA("Shirt") || child.IsA("Pants") || child.IsA("ShirtGraphic")) {
      child.Destroy();
    }
  }
}

function paint(model: Model, color: Color3, limbs?: string[]) {
  for (const child of model.GetChildren()) {
    if (!child.IsA("BasePart") || child.Name === "HumanoidRootPart") continue;
    if (limbs && !limbs.includes(child.Name)) continue;
    child.Color = color;
    if (child.IsA("MeshPart")) child.TextureID = "";
  }
  model.FindFirstChildOfClass("BodyColors")?.Destroy();
}

function hideHead(model: Model) {
  const head = model.FindFirstChild("Head") as BasePart | undefined;
  if (!head) return;
  head.Transparency = 1;
  for (const d of head.GetDescendants()) {
    if (d.IsA("Decal")) d.Transparency = 1;
    if (d.IsA("SurfaceAppearance")) d.Destroy();
  }
}

function monitorHead(model: Model, shell: Color3, screen: Color3, face: Color3, angry: boolean) {
  hideHead(model);
  add(model, "Head", new Vector3(2, 1.6, 1.4), new CFrame(0, 0.15, 0), shell);
  add(model, "Head", new Vector3(1.65, 1.2, 0.1), new CFrame(0, 0.15, -0.71), screen, { name: "Screen" });

  const tilt = angry ? 25 : 0;
  for (const side of [-1, 1]) {
    add(model, "Head", new Vector3(0.3, angry ? 0.14 : 0.35, 0.05),
      new CFrame(side * 0.38, 0.32, -0.77).mul(CFrame.Angles(0, 0, math.rad(side * tilt))), face,
      { material: Enum.Material.Neon });
  }
  add(model, "Head", new Vector3(0.7, 0.1, 0.05), new CFrame(0, -0.15, -0.77), face, { material: Enum.Material.Neon });
}

function demobot(model: Model) {
  const metal = Color3.fromRGB(62, 62, 68);
  const spare = Color3.fromRGB(148, 140, 122);
  const subspace = Color3.fromRGB(214, 43, 160);

  paint(model, metal);
  // legs blew off, these are whatever was in the spare parts room
  paint(model, spare, ["LeftUpperLeg", "LeftLowerLeg", "LeftFoot"]);
  paint(model, Color3.fromRGB(110, 78, 60), ["RightLowerLeg", "RightFoot"]);

  monitorHead(model, metal, Color3.fromRGB(45, 4, 8), Color3.fromRGB(255, 40, 40), true);
  add(model, "Head", new Vector3(0.12, 0.9, 0.12), new CFrame(0.6, 1.3, 0).mul(CFrame.Angles(0, 0, -0.35)), spare);

  add(model, "UpperTorso", new Vector3(0.9, 0.18, 0.1), new CFrame(-0.3, 0.1, -0.52).mul(CFrame.Angles(0, 0, 0.7)), subspace, { material: Enum.Material.Neon });
  add(model, "UpperTorso", new Vector3(0.5, 0.14, 0.1), new CFrame(0.05, -0.2, -0.52).mul(CFrame.Angles(0, 0, -0.5)), subspace, { material: Enum.Material.Neon });
  add(model, "RightUpperArm", new Vector3(1.3, 0.7, 1.3), new CFrame(0.1, 0.45, 0), spare);
  add(model, "RightHand", new Vector3(0.35, 1.4, 0.35), new CFrame(0, -0.7, 0), subspace, { material: Enum.Material.Metal });
}

function haylo(model: Model) {
  const white = Color3.fromRGB(225, 228, 232);
  const joint = Color3.fromRGB(80, 86, 96);
  const blue = Color3.fromRGB(60, 170, 255);

  paint(model, white);
  paint(model, joint, ["LowerTorso", "LeftHand", "RightHand", "LeftLowerLeg"]);
  monitorHead(model, white, Color3.fromRGB(14, 24, 40), blue, false);
  add(model, "Head", new Vector3(0.1, 0.5, 0.1), new CFrame(-0.6, 1.15, 0), joint);
  add(model, "Head", new Vector3(0.28, 0.28, 0.28), new CFrame(-0.6, 1.45, 0), blue, { shape: Enum.PartType.Ball });
  add(model, "UpperTorso", new Vector3(0.5, 0.5, 0.1), new CFrame(0.4, 0.25, -0.52), blue);
}

function bacon(model: Model) {
  const skin = Color3.fromRGB(234, 184, 146);
  paint(model, skin);
  paint(model, Color3.fromRGB(105, 64, 40), ["UpperTorso", "LeftUpperArm", "RightUpperArm", "LeftLowerArm", "RightLowerArm"]);
  paint(model, Color3.fromRGB(45, 55, 80), ["LowerTorso", "LeftUpperLeg", "RightUpperLeg", "LeftLowerLeg", "RightLowerLeg"]);
  paint(model, Color3.fromRGB(35, 35, 35), ["LeftFoot", "RightFoot"]);

  // Pal Hair, the bacon one
  const [ok, asset] = pcall(() => InsertService.LoadAsset(63690008));
  const hair = ok ? asset.FindFirstChildOfClass("Accessory") : undefined;
  const humanoid = model.FindFirstChildOfClass("Humanoid");
  if (hair && humanoid) {
    humanoid.AddAccessory(hair);
  } else {
    for (let i = -2; i <= 2; i++) {
      add(model, "Head", new Vector3(0.26, 0.35, 1.4), new CFrame(i * 0.27, 0.62 + (i % 2 === 0 ? 0.08 : 0), 0.05),
        i % 2 === 0 ? Color3.fromRGB(122, 58, 30) : Color3.fromRGB(190, 110, 70));
    }
  }
}

const BUILDERS: Record<string, (model: Model) => void> = { DemoBot: demobot, Haylo: haylo, Bacon: bacon };

export function dress(model: Model, id: string) {
  strip(model);

  BUILDERS[id]?.(model);
}
