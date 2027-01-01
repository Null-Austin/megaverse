// Every item in the game is drawn here out of parts, so the floor pickup, the thing in your
// hand and the picture in your inventory are always the same model.
//
// Grip convention: the origin is where the hand is. +Y is "up out of the fist"
// (blades go there), -Z is forward (torches point there).

type Shape = "box" | "ball" | "rod" | "wedge";

export interface Piece {
  shape: Shape;
  size: [number, number, number];
  at: [number, number, number];
  turn?: [number, number, number];
  color: [number, number, number];
  mat?: Enum.Material;
  clear?: number;
  meshId?: string;
}

type Rgb = [number, number, number];

const INK: Rgb = [28, 24, 32];
const STEEL: Rgb = [176, 182, 196];
const DARKSTEEL: Rgb = [82, 86, 98];
const WOOD: Rgb = [120, 78, 46];
const RED: Rgb = [204, 52, 48];
const GOLD: Rgb = [232, 184, 60];
const METAL = Enum.Material.Metal;
const NEON = Enum.Material.Neon;
const PLANK = Enum.Material.Wood;

function box(size: Piece["size"], at: Piece["at"], color: Rgb, mat?: Enum.Material, turn?: Piece["turn"]): Piece {
  return { shape: "box", size, at, color, mat, turn };
}
// a cylinder standing along Y
function post(height: number, width: number, at: Piece["at"], color: Rgb, mat?: Enum.Material): Piece {
  return { shape: "rod", size: [height, width, width], at, turn: [0, 0, 90], color, mat };
}
function ball(width: number, at: Piece["at"], color: Rgb, mat?: Enum.Material): Piece {
  return { shape: "ball", size: [width, width, width], at, color, mat };
}

function burger(): Piece[] {
  const out: Piece[] = [
    post(0.28, 1.3, [0, 0.1, 0], [190, 130, 66]),
    post(0.22, 1.36, [0, 0.35, 0], [96, 52, 34]),
    box([1.2, 0.09, 1.2], [0, 0.49, 0], [244, 196, 54], undefined, [0, 45, 0]),
    post(0.12, 1.44, [0, 0.58, 0], [98, 168, 60]),
    post(0.1, 1.2, [0, 0.69, 0], RED),
    post(0.3, 1.32, [0, 0.88, 0], [214, 152, 76]),
    post(0.18, 1.02, [0, 1.11, 0], [222, 162, 82]),
  ];
  const seeds: Array<[number, number]> = [[0.2, 0.15], [-0.28, 0.05], [0.02, -0.3], [-0.1, 0.32], [0.3, -0.14]];
  for (const [x, z] of seeds) out.push(box([0.09, 0.04, 0.05], [x, 1.21, z], [250, 236, 196], undefined, [0, x * 200, 0]));
  return out;
}

// a chunky camp knife with a taped handle
function knife(): Piece[] {
  return [
    box([0.24, 0.95, 0.34], [0, 0, 0], WOOD, PLANK),
    box([0.27, 0.11, 0.37], [0, -0.2, 0], INK),
    box([0.27, 0.11, 0.37], [0, 0.15, 0], INK),
    ball(0.32, [0, -0.52, 0], DARKSTEEL, METAL),
    box([0.3, 0.14, 0.72], [0, 0.53, 0], DARKSTEEL, METAL),
    box([0.1, 1.25, 0.46], [0, 1.22, 0], STEEL, METAL),
    { shape: "wedge", size: [0.1, 0.55, 0.46], at: [0, 2.12, 0], color: STEEL, mat: METAL },
    box([0.11, 1.3, 0.07], [0, 1.24, 0.1], DARKSTEEL, METAL),
  ];
}

function sword(): Piece[] {
  return [
    post(0.8, 0.28, [0, 0, 0], [70, 44, 30]),
    post(0.08, 0.34, [0, -0.18, 0], GOLD, METAL),
    post(0.08, 0.34, [0, 0.14, 0], GOLD, METAL),
    ball(0.42, [0, -0.52, 0], GOLD, METAL),
    box([0.3, 0.2, 1.3], [0, 0.5, 0], DARKSTEEL, METAL),
    ball(0.26, [0, 0.5, 0.68], DARKSTEEL, METAL),
    ball(0.26, [0, 0.5, -0.68], DARKSTEEL, METAL),
    box([0.12, 2.9, 0.52], [0, 2.05, 0], STEEL, METAL),
    box([0.14, 2.6, 0.1], [0, 1.92, 0], DARKSTEEL, METAL),
    box([0.12, 0.37, 0.37], [0, 3.5, 0], STEEL, METAL, [45, 0, 0]),
  ];
}

function illumina(): Piece[] {
  const glow: Rgb = [146, 232, 255];
  return [
    post(0.78, 0.26, [0, 0, 0], [40, 46, 92]),
    ball(0.38, [0, -0.5, 0], glow, NEON),
    box([0.24, 0.16, 0.7], [0, 0.48, 0], [230, 236, 250], METAL),
    box([0.18, 0.62, 0.16], [0, 0.68, 0.46], [230, 236, 250], METAL, [35, 0, 0]),
    box([0.18, 0.62, 0.16], [0, 0.68, -0.46], [230, 236, 250], METAL, [-35, 0, 0]),
    box([0.1, 2.7, 0.34], [0, 1.95, 0], glow, NEON),
    box([0.14, 2.9, 0.08], [0, 2.05, 0], [230, 236, 250], METAL),
    box([0.1, 0.25, 0.25], [0, 3.34, 0], glow, NEON, [45, 0, 0]),
  ];
}

// three taped sticks with a lit fuse
function dynamite(): Piece[] {
  return [
    post(1.3, 0.34, [0, 0.35, 0], RED),
    post(1.3, 0.34, [0.3, 0.35, 0.08], [184, 40, 40]),
    post(1.3, 0.34, [-0.3, 0.35, 0.08], [184, 40, 40]),
    box([1.02, 0.2, 0.5], [0, 0.05, 0.04], INK),
    box([1.02, 0.2, 0.5], [0, 0.68, 0.04], INK),
    post(0.35, 0.07, [0, 1.17, 0], [214, 200, 160]),
    ball(0.18, [0, 1.38, 0], [255, 190, 60], NEON),
  ];
}

function flashlight(): Piece[] {
  const along: Piece["turn"] = [0, 90, 0];
  return [
    { shape: "rod", size: [1.3, 0.42, 0.42], at: [0, 0, 0], turn: along, color: DARKSTEEL, mat: METAL },
    { shape: "rod", size: [0.45, 0.66, 0.66], at: [0, 0, -0.82], turn: along, color: DARKSTEEL, mat: METAL },
    { shape: "rod", size: [0.06, 0.54, 0.54], at: [0, 0, -1.08], turn: along, color: [255, 244, 196], mat: NEON },
    { shape: "rod", size: [0.16, 0.5, 0.5], at: [0, 0, 0.68], turn: along, color: INK },
    box([0.14, 0.1, 0.26], [0, 0.24, -0.2], RED),
  ];
}

function anvil(): Piece[] {
  return [
    box([2.4, 0.5, 1.6], [0, 0, 0], INK, METAL),
    box([1.3, 0.9, 0.9], [0, 0.65, 0], DARKSTEEL, METAL),
    box([3, 0.8, 1.5], [0.2, 1.45, 0], DARKSTEEL, METAL),
    { shape: "wedge", size: [1.5, 0.8, 1.1], at: [-1.85, 1.45, 0], turn: [0, -90, 0], color: DARKSTEEL, mat: METAL },
    box([1.8, 0.08, 1.2], [0.4, 1.88, 0], STEEL, METAL),
  ];
}

function carpet(): Piece[] {
  const stripes: Rgb[] = [[236, 48, 48], [255, 128, 24], [255, 214, 24], [70, 224, 36], [40, 206, 255], [36, 90, 240], [160, 40, 232]];
  const out: Piece[] = [];
  stripes.forEach((c, i) => out.push(box([4.4, 0.16, 0.62], [0, 0, (i - 3) * 0.62], c)));
  for (const x of [-2.3, 2.3]) {
    out.push(box([0.24, 0.22, 4.4], [x, 0, 0], [206, 206, 206]));
    for (const z of [-2.2, 2.2]) out.push(ball(0.55, [x * 1.08, 0, z], x < 0 ? [236, 48, 48] : [160, 40, 232]));
  }
  return out;
}

function medBag(): Piece[] {
  return [
    box([1.8, 1.1, 0.6], [0, 0, 0], [220, 220, 210]),
    box([0.35, 1.4, 0.12], [0, 0, 0.34], RED),
    box([1.4, 0.35, 0.12], [0, 0, 0.34], RED),
    box([0.7, 0.2, 0.2], [0, 0.8, 0], INK),
  ];
}

function gualaCola(): Piece[] {
  return [
    { ...box([1, 1.2, 1], [0, 0.6, 0], [210, 170, 55]), meshId: "rbxassetid://28501623" },
  ];
}

function flashbang(): Piece[] {
  return [
    ball(0.9, [0, 0, 0], [190, 195, 205], METAL),
    box([0.18, 0.4, 0.18], [0, 0.55, 0], INK),
    box([0.12, 0.18, 0.12], [0, 0.78, 0], [255, 180, 50], NEON),
  ];
}

function freezeray(): Piece[] {
  return [
    post(1.7, 0.35, [0, 0, 0], [90, 190, 255], NEON),
    ball(0.55, [0, -0.5, 0], [70, 130, 200], METAL),
    box([0.18, 1.1, 0.18], [0, 0.5, 0.45], [210, 245, 255], NEON),
  ];
}

const RECIPES: { [id: string]: () => Piece[] } = {
  Burger: burger,
  Knife: knife,
  LinkedSword: sword,
  Illumina: illumina,
  TNT: dynamite,
  Flashlight: flashlight,
  Anvil: anvil,
  Carpet: carpet,
  MedBag: medBag,
  GualaCola: gualaCola,
  Flashbang: flashbang,
  Freezeray: freezeray,
};

const SHAPES = { box: Enum.PartType.Block, ball: Enum.PartType.Ball, rod: Enum.PartType.Cylinder, wedge: Enum.PartType.Wedge };

/**
 * A model of the thing, welded to an invisible "Handle" at the grip point.
 * Nothing collides and nothing weighs anything.
 */
export function buildModel(id: string): Model {
  const model = new Instance("Model");
  model.Name = id;

  const handle = new Instance("Part");
  handle.Name = "Handle";
  handle.Size = new Vector3(0.2, 0.2, 0.2);
  handle.Transparency = 1;
  handle.CanCollide = false;
  handle.CanQuery = false;
  handle.Massless = true;
  handle.Parent = model;
  model.PrimaryPart = handle;

  for (const piece of (RECIPES[id] ?? burger)()) {
    let part: BasePart;
    if (piece.shape === "wedge") part = new Instance("WedgePart");
    else {
      const block = new Instance("Part");
      block.Shape = SHAPES[piece.shape];
      part = block;
    }
    part.Size = new Vector3(...piece.size);
    part.Color = Color3.fromRGB(...piece.color);
    part.Material = piece.mat ?? Enum.Material.SmoothPlastic;
    part.Transparency = piece.clear ?? 0;
    if (piece.meshId) {
      const mesh = new Instance("SpecialMesh");
      mesh.MeshType = Enum.MeshType.FileMesh;
      mesh.MeshId = piece.meshId;
      mesh.Scale = Vector3.one;
      mesh.Parent = part;
    }
    part.CanCollide = false;
    part.CanQuery = false;
    part.CanTouch = false;
    part.Massless = true;
    const [rx, ry, rz] = piece.turn ?? [0, 0, 0];
    part.CFrame = new CFrame(...piece.at).mul(CFrame.fromOrientation(math.rad(rx), math.rad(ry), math.rad(rz)));
    const weld = new Instance("WeldConstraint");
    weld.Part0 = handle;
    weld.Part1 = part;
    weld.Parent = part;
    part.Parent = model;
  }
  return model;
}

/** move a freshly built (not yet parented) model; welds keep the offsets */
export function place(model: Model, at: CFrame) {
  const handle = model.PrimaryPart!;
  for (const part of model.GetChildren()) {
    if (part.IsA("BasePart") && part !== handle) part.CFrame = at.mul(handle.CFrame.ToObjectSpace(part.CFrame));
  }
  handle.CFrame = at;
}
