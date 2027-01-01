import {
  Debris,
  InsertService,
  Players,
  ReplicatedStorage,
  ServerStorage,
  TweenService,
  Workspace,
} from "@rbxts/services";
import { getRole, hasRole, isStaff } from "./roles";

/**
 * Server-authoritative Admin Abuse / Trolling preset service (NOT a script executor).
 * Only verified staff (`isStaff(getRole(player))`) can trigger presets.
 */

const BLASTER_NAME = "StormtrooperBlaster";
const BIG_IRON_NAME = "BigIron";

const NCR_ASSETS = {
  helmet: 126575029029002,
  rightShoulder: 117099442301573,
  leftShoulder: 76000754153277,
  combatJacket: 130333149629995,
  combatArmor: 74738443530165,
  eliteJacket: 74122264754534,
  winchesterSling: 90370681181967,
  beltSatchel: 119159045993314,
};

const STORMTROOPER_ASSETS = {
  hat: 86980316920391,
  pants: 856727793,
  shirt: 856727313,
  waistBelt: 74035693755279,
  leftShoulder: 125354521307416,
  rightShoulder: 85534959914043,
  frontArmor: 16520468586,
  bodysuit: 81245072400899,
};

const BLASTER_COOLDOWN = 0.13;
const BIG_IRON_COOLDOWN = 0.36;
const BLASTER_RANGE = 320;
const BLASTER_DAMAGE = 90;
const BLASTER_KNOCKBACK = 125;

// Remotes
let remotes = ReplicatedStorage.FindFirstChild("UtgRemotes") as Folder | undefined;
if (!remotes) {
  remotes = new Instance("Folder");
  remotes.Name = "UtgRemotes";
  remotes.Parent = ReplicatedStorage;
}

function getOrCreate<K extends keyof CreatableInstances>(
  parent: Instance,
  name: string,
  className: K,
): CreatableInstances[K] {
  const existing = parent.FindFirstChild(name);
  if (existing && existing.IsA(className)) return existing;
  const inst = new Instance(className);
  inst.Name = name;
  inst.Parent = parent;
  return inst;
}

const utgAction = getOrCreate(remotes, "UtgAction", "RemoteFunction");
const blasterFire = getOrCreate(remotes, "UtgBlasterFire", "RemoteEvent");
const weaponFx = getOrCreate(remotes, "UtgWeaponFx", "RemoteEvent");

function getToolsFolder(): Folder {
  return getOrCreate(ServerStorage, "Tools", "Folder");
}

// =============================================================================
// Shared Rigging & Particle Helpers
// =============================================================================

const Z_CYL = CFrame.Angles(0, math.rad(90), 0);

interface PartBuilder {
  add(
    name: string,
    size: Vector3,
    offset: CFrame,
    color: Color3,
    material?: Enum.Material,
    shape?: Enum.PartType,
    transparency?: number,
    attachTo?: BasePart,
  ): Part;
  motor(name: string, part0: BasePart, part1: BasePart, c0: CFrame, c1?: CFrame): Motor6D;
}

function createRigBuilder(tool: Tool, root: BasePart): PartBuilder {
  return {
    add(
      name,
      size,
      offset,
      color,
      material = Enum.Material.Metal,
      shape = Enum.PartType.Block,
      transparency = 0,
      attachTo = root,
    ) {
      const p = new Instance("Part");
      p.Name = name;
      p.Shape = shape;
      p.Size = size;
      p.Color = color;
      p.Material = material;
      p.Transparency = transparency;
      p.CanCollide = false;
      p.CanQuery = false;
      p.Massless = true;
      p.Anchored = false;
      p.TopSurface = Enum.SurfaceType.Smooth;
      p.BottomSurface = Enum.SurfaceType.Smooth;
      p.CFrame = attachTo.CFrame.mul(offset);
      p.Parent = tool;

      const w = new Instance("WeldConstraint");
      w.Part0 = attachTo;
      w.Part1 = p;
      w.Parent = p;
      return p;
    },

    motor(name, part0, part1, c0, c1 = new CFrame()) {
      const m = new Instance("Motor6D");
      m.Name = name;
      m.Part0 = part0;
      m.Part1 = part1;
      m.C0 = c0;
      m.C1 = c1;
      m.Parent = part0;
      return m;
    },
  };
}

function addMuzzleStack(muzzle: BasePart, primary: Color3, hot: Color3, isBigIron: boolean) {
  const light = new Instance("PointLight");
  light.Name = "MuzzleLight";
  light.Color = primary;
  light.Brightness = 0;
  light.Range = isBigIron ? 26 : 22;
  light.Shadows = true;
  light.Parent = muzzle;

  const att = new Instance("Attachment");
  att.Name = "MuzzleAttachment";
  att.Parent = muzzle;

  // Sharp directional sparks
  const sparks = new Instance("ParticleEmitter");
  sparks.Name = "MuzzleSparks";
  sparks.Enabled = false;
  sparks.Color = new ColorSequence(hot, primary);
  sparks.LightEmission = 1;
  sparks.LightInfluence = 0;
  sparks.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, isBigIron ? 0.36 : 0.28),
    new NumberSequenceKeypoint(1, 0),
  ]);
  sparks.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, 0),
    new NumberSequenceKeypoint(1, 1),
  ]);
  sparks.Lifetime = new NumberRange(0.08, isBigIron ? 0.28 : 0.18);
  sparks.Speed = new NumberRange(isBigIron ? 26 : 34, isBigIron ? 52 : 62);
  sparks.SpreadAngle = new Vector2(isBigIron ? 28 : 18, isBigIron ? 28 : 18);
  sparks.Drag = 6;
  sparks.Parent = att;

  // Lingering barrel smoke
  const smoke = new Instance("ParticleEmitter");
  smoke.Name = "MuzzleSmoke";
  smoke.Enabled = false;
  smoke.Color = new ColorSequence(
    isBigIron ? Color3.fromRGB(220, 210, 195) : Color3.fromRGB(255, 110, 100),
    Color3.fromRGB(60, 62, 68),
  );
  smoke.LightEmission = isBigIron ? 0.15 : 0.45;
  smoke.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, 0.22),
    new NumberSequenceKeypoint(0.5, isBigIron ? 0.95 : 0.65),
    new NumberSequenceKeypoint(1, isBigIron ? 1.7 : 1.1),
  ]);
  smoke.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, isBigIron ? 0.35 : 0.55),
    new NumberSequenceKeypoint(1, 1),
  ]);
  smoke.Lifetime = new NumberRange(0.35, isBigIron ? 0.9 : 0.45);
  smoke.Speed = new NumberRange(2, 6);
  smoke.SpreadAngle = new Vector2(20, 20);
  smoke.Drag = 3;
  smoke.Acceleration = new Vector3(0, 5, 0);
  smoke.Parent = att;

  // Starburst flash core
  const flash = new Instance("ParticleEmitter");
  flash.Name = "MuzzleFlash";
  flash.Enabled = false;
  flash.Texture = "rbxassetid://243098098";
  flash.Color = new ColorSequence(Color3.fromRGB(255, 255, 255), primary);
  flash.LightEmission = 1;
  flash.LightInfluence = 0;
  flash.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, isBigIron ? 2.4 : 1.9),
    new NumberSequenceKeypoint(1, 0.3),
  ]);
  flash.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, 0),
    new NumberSequenceKeypoint(1, 1),
  ]);
  flash.Lifetime = new NumberRange(0.05, 0.08);
  flash.Rotation = new NumberRange(0, 360);
  flash.Speed = new NumberRange(0, 0);
  flash.Parent = att;
}

// =============================================================================
// E-11 Heavy Plasma Blaster (Motor6D Rigged)
// =============================================================================

function buildBlaster(): Tool {
  const tool = new Instance("Tool");
  tool.Name = BLASTER_NAME;
  tool.CanBeDropped = false;
  tool.RequiresHandle = true;
  tool.ToolTip = "E-11 Heavy Plasma Blaster // LMB: Fire · RMB: ADS · R: Vent · F: Overcharge";
  tool.Grip = new CFrame(0, -0.34, 0.34).mul(CFrame.Angles(math.rad(-10), 0, 0));
  tool.SetAttribute("UtgWeaponType", "E11");

  const gunmetal = Color3.fromRGB(34, 38, 46);
  const darkSteel = Color3.fromRGB(18, 20, 26);
  const brushedTrim = Color3.fromRGB(78, 86, 98);
  const tipSilver = Color3.fromRGB(218, 224, 232);
  const copper = Color3.fromRGB(192, 118, 62);
  const crimsonNeon = Color3.fromRGB(255, 38, 42);
  const hotAmber = Color3.fromRGB(255, 130, 58);

  // Invisible grip anchor connected via Motor6D `WeaponGrip` so client can rack/recoil/tilt freely
  const handle = new Instance("Part");
  handle.Name = "Handle";
  handle.Size = new Vector3(0.24, 0.65, 0.32);
  handle.Transparency = 1;
  handle.CanCollide = false;
  handle.Massless = false;
  handle.Parent = tool;

  const root = new Instance("Part");
  root.Name = "WeaponRoot";
  root.Size = new Vector3(0.2, 0.2, 0.2);
  root.Transparency = 1;
  root.CanCollide = false;
  root.Massless = true;
  root.CFrame = handle.CFrame;
  root.Parent = tool;

  const b = createRigBuilder(tool, root);
  b.motor("WeaponGrip", handle, root, new CFrame());

  // --- Main cylindrical receiver + heavy cooling shroud ---
  b.add("ReceiverCore", new Vector3(2.25, 0.38, 0.38), new CFrame(0, 0.28, -0.58).mul(Z_CYL), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("ReceiverOuter", new Vector3(1.55, 0.46, 0.46), new CFrame(0, 0.28, -0.45).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("ReceiverRearCap", new Vector3(0.32, 0.49, 0.49), new CFrame(0, 0.28, 0.56).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("RearPlate", new Vector3(0.12, 0.34, 0.34), new CFrame(0, 0.28, 0.76).mul(Z_CYL), brushedTrim, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("RearDLoop", new Vector3(0.06, 0.14, 0.18), new CFrame(0, 0.28, 0.86), darkSteel, Enum.Material.Metal);

  // Glowing heat radiator core peeking through cooling ribs
  b.add("HeatCore", new Vector3(1.1, 0.405, 0.405), new CFrame(0, 0.28, -0.82).mul(Z_CYL), Color3.fromRGB(110, 18, 18), Enum.Material.Neon, Enum.PartType.Cylinder);

  // Alternating heavy barrel shroud ribs (breaks up the cylinder silhouette)
  for (let i = 0; i < 6; i++) {
    const z = -0.35 - i * 0.19;
    b.add(`ShroudRib_${i}`, new Vector3(0.09, 0.5, 0.5), new CFrame(0, 0.28, z).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
    b.add(`ShroudTrack_${i}`, new Vector3(0.04, 0.52, 0.52), new CFrame(0, 0.28, z - 0.06).mul(Z_CYL), darkSteel, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  }

  // Side horizontal power-cell housing (iconic E-11 silhouette on left side)
  b.add("MagWell", new Vector3(0.46, 0.24, 0.32), new CFrame(-0.28, 0.24, -0.22), darkSteel, Enum.Material.Metal);
  b.add("PowerCell", new Vector3(0.58, 0.18, 0.24), new CFrame(-0.56, 0.24, -0.22), gunmetal, Enum.Material.Metal);
  b.add("PowerCellCap", new Vector3(0.08, 0.21, 0.27), new CFrame(-0.85, 0.24, -0.22), brushedTrim, Enum.Material.Metal);
  b.add("PowerCellContact", new Vector3(0.05, 0.1, 0.18), new CFrame(-0.4, 0.35, -0.22), copper, Enum.Material.Metal);
  // Glowing plasma charge pips along the mag
  for (let i = 0; i < 3; i++) {
    b.add(`ChargePip_${i}`, new Vector3(0.08, 0.035, 0.05), new CFrame(-0.48 - i * 0.12, 0.24, -0.09), crimsonNeon, Enum.Material.Neon);
  }

  // Under-slung folded skeletal stock
  b.add("StockHinge", new Vector3(0.24, 0.14, 0.18), new CFrame(0, 0.06, -1.32), darkSteel, Enum.Material.Metal);
  b.add("StockRailL", new Vector3(0.05, 0.07, 1.48), new CFrame(-0.11, 0.02, -0.58), brushedTrim, Enum.Material.Metal);
  b.add("StockRailR", new Vector3(0.05, 0.07, 1.48), new CFrame(0.11, 0.02, -0.58), brushedTrim, Enum.Material.Metal);
  b.add("StockButt", new Vector3(0.26, 0.16, 0.08), new CFrame(0, 0.0, 0.16), darkSteel, Enum.Material.Metal);

  // Fluted silver muzzle tip + plasma emitter cone
  b.add("BarrelCollar", new Vector3(0.18, 0.44, 0.44), new CFrame(0, 0.28, -1.52).mul(Z_CYL), brushedTrim, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("BarrelTip", new Vector3(0.56, 0.33, 0.33), new CFrame(0, 0.28, -1.84).mul(Z_CYL), tipSilver, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("TipRing1", new Vector3(0.035, 0.36, 0.36), new CFrame(0, 0.28, -1.68).mul(Z_CYL), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("TipRing2", new Vector3(0.035, 0.36, 0.36), new CFrame(0, 0.28, -1.84).mul(Z_CYL), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("TipRing3", new Vector3(0.035, 0.36, 0.36), new CFrame(0, 0.28, -2.0).mul(Z_CYL), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("FrontSightGuard", new Vector3(0.06, 0.22, 0.14), new CFrame(0, 0.5, -1.94), darkSteel, Enum.Material.Metal);
  b.add("FrontSightPost", new Vector3(0.03, 0.12, 0.04), new CFrame(0, 0.54, -1.94), crimsonNeon, Enum.Material.Neon);
  b.add("MuzzleBore", new Vector3(0.08, 0.21, 0.21), new CFrame(0, 0.28, -2.1).mul(Z_CYL), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder);

  const muzzle = b.add("Muzzle", new Vector3(0.16, 0.16, 0.16), new CFrame(0, 0.28, -2.14), crimsonNeon, Enum.Material.Neon, Enum.PartType.Ball);
  addMuzzleStack(muzzle, crimsonNeon, hotAmber, false);

  // Top rail + heavy telescopic scope with turrets & glowing lens glint
  b.add("TopRail", new Vector3(0.16, 0.07, 1.88), new CFrame(0, 0.54, -0.46), darkSteel, Enum.Material.Metal);
  b.add("ScopeRiserRear", new Vector3(0.15, 0.22, 0.24), new CFrame(0, 0.62, 0.26), gunmetal, Enum.Material.Metal);
  b.add("ScopeRiserFront", new Vector3(0.15, 0.22, 0.2), new CFrame(0, 0.62, -0.58), gunmetal, Enum.Material.Metal);
  b.add("ScopeEyepiece", new Vector3(0.36, 0.31, 0.31), new CFrame(0, 0.77, 0.44).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("ScopeTube", new Vector3(0.95, 0.24, 0.24), new CFrame(0, 0.77, -0.14).mul(Z_CYL), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("ScopeBell", new Vector3(0.32, 0.3, 0.3), new CFrame(0, 0.77, -0.68).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("ScopeRearLens", new Vector3(0.04, 0.22, 0.22), new CFrame(0, 0.77, 0.62).mul(Z_CYL), Color3.fromRGB(16, 22, 34), Enum.Material.Glass, Enum.PartType.Cylinder);
  b.add("ScopeFrontLens", new Vector3(0.04, 0.23, 0.23), new CFrame(0, 0.77, -0.84).mul(Z_CYL), Color3.fromRGB(120, 18, 22), Enum.Material.Glass, Enum.PartType.Cylinder);
  b.add("ScopeTurretTop", new Vector3(0.1, 0.12, 0.12), new CFrame(0, 0.91, -0.12), brushedTrim, Enum.Material.Metal);
  b.add("ScopeTurretSide", new Vector3(0.12, 0.1, 0.1), new CFrame(0.15, 0.77, -0.12), brushedTrim, Enum.Material.Metal);
  b.add("ScopeClamp1", new Vector3(0.05, 0.28, 0.28), new CFrame(0, 0.77, 0.16).mul(Z_CYL), brushedTrim, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("ScopeClamp2", new Vector3(0.05, 0.28, 0.28), new CFrame(0, 0.77, -0.44).mul(Z_CYL), brushedTrim, Enum.Material.Metal, Enum.PartType.Cylinder);

  // Right-side glowing ammo/status rail + reciprocating charging bolt (Motor6D)
  const boltOffset = new CFrame(0.24, 0.34, -0.16);
  const bolt = b.add("BoltHandle", new Vector3(0.12, 0.08, 0.42), boltOffset, brushedTrim, Enum.Material.Metal, Enum.PartType.Block, 0, root);
  // Replace weld on bolt with Motor6D so it kicks backward on fire / racks on equip
  bolt.FindFirstChildOfClass("WeldConstraint")?.Destroy();
  b.motor("BoltMotor", root, bolt, boltOffset);
  b.add("BoltKnob", new Vector3(0.14, 0.11, 0.11), new CFrame(0.08, 0, -0.06), darkSteel, Enum.Material.Metal, Enum.PartType.Cylinder, 0, bolt);

  // Trigger guard & moving trigger (Motor6D)
  const gripAngle = CFrame.Angles(math.rad(-22), 0, 0);
  b.add("PistolGrip", new Vector3(0.21, 0.72, 0.28), new CFrame(0, -0.14, 0.18).mul(gripAngle), gunmetal, Enum.Material.SmoothPlastic);
  b.add("GripPanelL", new Vector3(0.035, 0.56, 0.2), new CFrame(-0.105, -0.15, 0.18).mul(gripAngle), darkSteel, Enum.Material.DiamondPlate);
  b.add("GripPanelR", new Vector3(0.035, 0.56, 0.2), new CFrame(0.105, -0.15, 0.18).mul(gripAngle), darkSteel, Enum.Material.DiamondPlate);
  b.add("GripHeel", new Vector3(0.22, 0.11, 0.3), new CFrame(0, -0.49, 0.32).mul(gripAngle), brushedTrim, Enum.Material.Metal);

  b.add("TriggerGuardBottom", new Vector3(0.075, 0.045, 0.38), new CFrame(0, -0.11, -0.14), darkSteel, Enum.Material.Metal);
  b.add("TriggerGuardFront", new Vector3(0.075, 0.24, 0.045), new CFrame(0, 0.0, -0.32).mul(CFrame.Angles(math.rad(16), 0, 0)), darkSteel, Enum.Material.Metal);

  const triggerOffset = new CFrame(0, 0.02, -0.09);
  const trigger = b.add("Trigger", new Vector3(0.05, 0.17, 0.05), triggerOffset, brushedTrim, Enum.Material.Metal, Enum.PartType.Block, 0, root);
  trigger.FindFirstChildOfClass("WeldConstraint")?.Destroy();
  b.motor("TriggerMotor", root, trigger, triggerOffset);

  return tool;
}

// =============================================================================
// Big Iron — NCR Ranger .45-70 Heavy Revolver (Motor6D Rigged)
// =============================================================================

function buildBigIron(): Tool {
  const tool = new Instance("Tool");
  tool.Name = BIG_IRON_NAME;
  tool.CanBeDropped = false;
  tool.RequiresHandle = true;
  tool.ToolTip = "Big Iron // LMB: Fire · RMB: ADS · R: Spin · F: Fan the Hammer";
  tool.Grip = new CFrame(0, -0.32, 0.34).mul(CFrame.Angles(math.rad(-8), 0, 0));
  tool.SetAttribute("UtgWeaponType", "BigIron");

  const brushedSteel = Color3.fromRGB(178, 184, 194);
  const bluedSteel = Color3.fromRGB(38, 44, 56);
  const darkIron = Color3.fromRGB(20, 22, 28);
  const brass = Color3.fromRGB(220, 174, 74);
  const copper = Color3.fromRGB(186, 112, 62);
  const walnut = Color3.fromRGB(108, 56, 30);
  const walnutGrain = Color3.fromRGB(70, 34, 18);
  const amberNeon = Color3.fromRGB(255, 196, 68);
  const hotWhite = Color3.fromRGB(255, 244, 210);

  const handle = new Instance("Part");
  handle.Name = "Handle";
  handle.Size = new Vector3(0.22, 0.68, 0.32);
  handle.Transparency = 1;
  handle.CanCollide = false;
  handle.Massless = false;
  handle.Parent = tool;

  const root = new Instance("Part");
  root.Name = "WeaponRoot";
  root.Size = new Vector3(0.2, 0.2, 0.2);
  root.Transparency = 1;
  root.CanCollide = false;
  root.Massless = true;
  root.CFrame = handle.CFrame;
  root.Parent = tool;

  const b = createRigBuilder(tool, root);
  b.motor("WeaponGrip", handle, root, new CFrame());

  // --- Heavy stepped barrel + ventilated top rib + full underlug shroud ---
  b.add("BarrelOctBase", new Vector3(0.28, 0.28, 0.56), new CFrame(0, 0.36, -0.58), brushedSteel, Enum.Material.Metal);
  b.add("BarrelMain", new Vector3(1.85, 0.25, 0.25), new CFrame(0, 0.36, -1.22).mul(Z_CYL), brushedSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("BarrelTopRib", new Vector3(0.11, 0.09, 1.98), new CFrame(0, 0.5, -1.14), bluedSteel, Enum.Material.Metal);
  // Ventilated rib slots for sharp revolver silhouette
  for (let i = 0; i < 4; i++) {
    b.add(`RibVent_${i}`, new Vector3(0.125, 0.04, 0.18), new CFrame(0, 0.495, -0.52 - i * 0.4), darkIron, Enum.Material.SmoothPlastic);
  }
  b.add("UnderLug", new Vector3(0.16, 0.14, 1.72), new CFrame(0, 0.21, -1.12), bluedSteel, Enum.Material.Metal);
  b.add("EjectorTube", new Vector3(1.56, 0.15, 0.15), new CFrame(0.06, 0.21, -1.04).mul(Z_CYL), brushedSteel, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("EjectorCap", new Vector3(0.18, 0.1, 0.1), new CFrame(0.06, 0.21, -1.88).mul(Z_CYL), brass, Enum.Material.Metal, Enum.PartType.Cylinder);

  // Front blade sight + amber tritium dot + beveled muzzle crown
  b.add("FrontSightBase", new Vector3(0.09, 0.1, 0.22), new CFrame(0, 0.56, -2.02), bluedSteel, Enum.Material.Metal);
  b.add("FrontSightBlade", new Vector3(0.035, 0.15, 0.1), new CFrame(0, 0.64, -2.04), brass, Enum.Material.Metal);
  b.add("FrontSightTritium", new Vector3(0.045, 0.045, 0.045), new CFrame(0, 0.66, -1.99), amberNeon, Enum.Material.Neon, Enum.PartType.Ball);
  b.add("MuzzleCollar", new Vector3(0.1, 0.28, 0.28), new CFrame(0, 0.36, -2.1).mul(Z_CYL), darkIron, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("MuzzleBrassBand", new Vector3(0.045, 0.29, 0.29), new CFrame(0, 0.36, -2.02).mul(Z_CYL), brass, Enum.Material.Metal, Enum.PartType.Cylinder);

  const muzzle = b.add("Muzzle", new Vector3(0.15, 0.15, 0.15), new CFrame(0, 0.36, -2.16), amberNeon, Enum.Material.Neon, Enum.PartType.Ball);
  addMuzzleStack(muzzle, amberNeon, hotWhite, true);

  // --- Heavy steel frame & engraved brass accents ---
  b.add("FrameTopStrap", new Vector3(0.24, 0.11, 0.92), new CFrame(0, 0.52, 0.12), brushedSteel, Enum.Material.Metal);
  b.add("FrameBottom", new Vector3(0.26, 0.15, 0.88), new CFrame(0, 0.04, 0.12), brushedSteel, Enum.Material.Metal);
  b.add("FrameRecoilShield", new Vector3(0.38, 0.48, 0.18), new CFrame(0, 0.28, 0.46), brushedSteel, Enum.Material.Metal);
  b.add("FrameFrontWall", new Vector3(0.28, 0.42, 0.12), new CFrame(0, 0.28, -0.26), brushedSteel, Enum.Material.Metal);
  b.add("FrameSideScrew1", new Vector3(0.03, 0.06, 0.06), new CFrame(0.195, 0.22, 0.46).mul(Z_CYL), brass, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("FrameSideScrew2", new Vector3(0.03, 0.06, 0.06), new CFrame(-0.195, 0.22, 0.46).mul(Z_CYL), brass, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("RearSight", new Vector3(0.16, 0.08, 0.14), new CFrame(0, 0.59, 0.46), darkIron, Enum.Material.Metal);

  // --- Rotating 6-chamber fluted cylinder with loaded brass cartridges (Motor6D) ---
  const cylCenter = new CFrame(0, 0.29, 0.1);
  const cylHub = b.add("CylinderHub", new Vector3(0.56, 0.42, 0.42), cylCenter.mul(Z_CYL), bluedSteel, Enum.Material.Metal, Enum.PartType.Cylinder, 0, root);
  cylHub.FindFirstChildOfClass("WeldConstraint")?.Destroy();
  // Note: CylinderHub's local X is aligned to Z because of Z_CYL, so rotating around its local X spins the cylinder smoothly
  b.motor("CylinderMotor", root, cylHub, cylCenter, CFrame.Angles(0, math.rad(-90), 0));

  // Brass decorative bands on the cylinder
  b.add("CylBandRear", new Vector3(0.038, 0.435, 0.435), new CFrame(0.24, 0, 0), brass, Enum.Material.Metal, Enum.PartType.Cylinder, 0, cylHub);
  b.add("CylBandFront", new Vector3(0.038, 0.435, 0.435), new CFrame(-0.24, 0, 0), brass, Enum.Material.Metal, Enum.PartType.Cylinder, 0, cylHub);
  b.add("CylPin", new Vector3(0.68, 0.09, 0.09), new CFrame(0, 0, 0), brass, Enum.Material.Metal, Enum.PartType.Cylinder, 0, cylHub);

  // 6 visible flute cuts + brass cartridge rims so you actually see it loaded
  for (let i = 0; i < 6; i++) {
    const angle = (i * math.pi * 2) / 6;
    const dy = math.cos(angle) * 0.155;
    const dz = math.sin(angle) * 0.155;
    // Flute recess along barrel
    b.add(`Flute_${i}`, new Vector3(0.36, 0.065, 0.065), new CFrame(-0.04, dy * 1.32, dz * 1.32), darkIron, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder, 0, cylHub);
    // Loaded .45-70 brass cartridge rim visible from behind
    b.add(`ShellRim_${i}`, new Vector3(0.05, 0.105, 0.105), new CFrame(0.285, dy, dz), brass, Enum.Material.Metal, Enum.PartType.Cylinder, 0, cylHub);
    b.add(`Primer_${i}`, new Vector3(0.02, 0.045, 0.045), new CFrame(0.305, dy, dz), copper, Enum.Material.Metal, Enum.PartType.Cylinder, 0, cylHub);
  }

  // --- Exposed pivoting hammer (Motor6D) ---
  const hammerOffset = new CFrame(0, 0.41, 0.56);
  const hammer = b.add("HammerBody", new Vector3(0.09, 0.28, 0.12), hammerOffset, bluedSteel, Enum.Material.Metal, Enum.PartType.Block, 0, root);
  hammer.FindFirstChildOfClass("WeldConstraint")?.Destroy();
  b.motor("HammerMotor", root, hammer, hammerOffset, CFrame.Angles(math.rad(-14), 0, 0));
  b.add("HammerSpur", new Vector3(0.11, 0.065, 0.2), new CFrame(0, 0.12, 0.12).mul(CFrame.Angles(math.rad(22), 0, 0)), brass, Enum.Material.Metal, Enum.PartType.Block, 0, hammer);

  // --- Brass trigger guard & moving trigger (Motor6D) ---
  b.add("TriggerGuardBottom", new Vector3(0.065, 0.045, 0.4), new CFrame(0, -0.1, -0.02), brass, Enum.Material.Metal);
  b.add("TriggerGuardFront", new Vector3(0.065, 0.2, 0.045), new CFrame(0, -0.01, -0.22).mul(CFrame.Angles(math.rad(14), 0, 0)), brass, Enum.Material.Metal);

  const triggerOffset = new CFrame(0, 0.0, 0.02);
  const trigger = b.add("Trigger", new Vector3(0.05, 0.17, 0.05), triggerOffset, darkIron, Enum.Material.Metal, Enum.PartType.Block, 0, root);
  trigger.FindFirstChildOfClass("WeldConstraint")?.Destroy();
  b.motor("TriggerMotor", root, trigger, triggerOffset);

  // --- Curved walnut grip with brass backstrap, pommel, and Ranger inlay ---
  const gripAngle = CFrame.Angles(math.rad(-32), 0, 0);
  b.add("WalnutGrip", new Vector3(0.21, 0.78, 0.3), new CFrame(0, -0.18, 0.56).mul(gripAngle), walnut, Enum.Material.Wood);
  b.add("GripInlayL", new Vector3(0.032, 0.54, 0.19), new CFrame(-0.105, -0.2, 0.58).mul(gripAngle), walnutGrain, Enum.Material.Wood);
  b.add("GripInlayR", new Vector3(0.032, 0.54, 0.19), new CFrame(0.105, -0.2, 0.58).mul(gripAngle), walnutGrain, Enum.Material.Wood);
  b.add("RangerMedallionL", new Vector3(0.02, 0.11, 0.11), new CFrame(-0.125, -0.28, 0.62).mul(gripAngle).mul(Z_CYL), brass, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("RangerMedallionR", new Vector3(0.02, 0.11, 0.11), new CFrame(0.125, -0.28, 0.62).mul(gripAngle).mul(Z_CYL), brass, Enum.Material.Metal, Enum.PartType.Cylinder);
  b.add("GripBackstrap", new Vector3(0.09, 0.8, 0.065), new CFrame(0, -0.16, 0.71).mul(gripAngle), brass, Enum.Material.Metal);
  b.add("GripPommel", new Vector3(0.23, 0.1, 0.32), new CFrame(0, -0.53, 0.78).mul(gripAngle), brass, Enum.Material.Metal);

  return tool;
}

// Always rebuild procedural tools on server start so upgrades appear immediately
function ensureBlasterTool(): Tool {
  const tools = getToolsFolder();
  const existing = tools.FindFirstChild(BLASTER_NAME) as Tool | undefined;
  if (existing?.GetAttribute("UtgWeaponType") === "E11") return existing;
  existing?.Destroy();
  const built = buildBlaster();
  built.Parent = tools;
  return built;
}

function ensureBigIronTool(): Tool {
  const tools = getToolsFolder();
  const existing = tools.FindFirstChild(BIG_IRON_NAME) as Tool | undefined;
  if (existing?.GetAttribute("UtgWeaponType") === "BigIron") return existing;
  existing?.Destroy();
  const built = buildBigIron();
  built.Parent = tools;
  return built;
}

function giveToolFromStorage(target: Player, toolName: string, ensureFn: () => Tool): boolean {
  const template = ensureFn();
  const backpack = target.FindFirstChildOfClass("Backpack");
  if (!backpack) return false;
  backpack.FindFirstChild(toolName)?.Destroy();
  target.Character?.FindFirstChild(toolName)?.Destroy();

  const clone = template.Clone();
  clone.SetAttribute("IsUtgBlaster", true);
  clone.Parent = backpack;

  const hum = target.Character?.FindFirstChildOfClass("Humanoid");
  if (hum) {
    task.defer(() => pcall(() => hum.EquipTool(clone)));
  }
  return true;
}

function giveBlaster(target: Player): boolean {
  return giveToolFromStorage(target, BLASTER_NAME, ensureBlasterTool);
}

task.spawn(() => {
  pcall(() => ensureBlasterTool());
  pcall(() => ensureBigIronTool());
});

// =============================================================================
// Cinematic Morph Burst Helper
// =============================================================================

function spawnMorphBurst(character: Model, color: Color3) {
  const root = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
  if (!root) return;

  const ring = new Instance("Part");
  ring.Anchored = true;
  ring.CanCollide = false;
  ring.CanQuery = false;
  ring.Shape = Enum.PartType.Cylinder;
  ring.Material = Enum.Material.Neon;
  ring.Color = color;
  ring.Transparency = 0.1;
  ring.Size = new Vector3(0.25, 2, 2);
  ring.CFrame = new CFrame(root.Position.sub(new Vector3(0, 2.4, 0))).mul(CFrame.Angles(0, 0, math.rad(90)));
  ring.Parent = Workspace;
  TweenService.Create(ring, new TweenInfo(0.55, Enum.EasingStyle.Exponential, Enum.EasingDirection.Out), {
    Size: new Vector3(0.15, 26, 26),
    Transparency: 1,
  }).Play();
  Debris.AddItem(ring, 0.65);

  const pillar = new Instance("Part");
  pillar.Anchored = true;
  pillar.CanCollide = false;
  pillar.CanQuery = false;
  pillar.Shape = Enum.PartType.Cylinder;
  pillar.Material = Enum.Material.Neon;
  pillar.Color = Color3.fromRGB(255, 255, 255);
  pillar.Transparency = 0.25;
  pillar.Size = new Vector3(26, 3.2, 3.2);
  pillar.CFrame = new CFrame(root.Position.add(new Vector3(0, 8, 0))).mul(CFrame.Angles(0, 0, math.rad(90)));
  pillar.Parent = Workspace;
  TweenService.Create(pillar, new TweenInfo(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
    Size: new Vector3(32, 0.15, 0.15),
    Transparency: 1,
  }).Play();
  Debris.AddItem(pillar, 0.55);

  const light = new Instance("PointLight");
  light.Color = color;
  light.Brightness = 14;
  light.Range = 36;
  light.Parent = root;
  TweenService.Create(light, new TweenInfo(0.6, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
    Brightness: 0,
  }).Play();
  Debris.AddItem(light, 0.65);
}

// =============================================================================
// Outfits & Morphs
// =============================================================================

function stripOriginalOutfit(character: Model) {
  for (const child of character.GetChildren()) {
    if (
      child.IsA("Accessory") ||
      child.IsA("Shirt") ||
      child.IsA("Pants") ||
      child.IsA("ShirtGraphic") ||
      child.IsA("CharacterMesh") ||
      child.IsA("BodyColors")
    ) {
      child.Destroy();
    }
  }
}

function attachCatalogAsset(character: Model, humanoid: Humanoid, assetId: number, label: string) {
  const [ok, container] = pcall(() => InsertService.LoadAsset(assetId));
  if (!ok || !container) {
    warn(`[UTG] Failed to load asset ${assetId} (${label})`);
    return;
  }

  for (const item of container.GetChildren()) {
    if (item.IsA("Accessory")) {
      pcall(() => humanoid.AddAccessory(item));
    } else if (item.IsA("Shirt") || item.IsA("Pants") || item.IsA("ShirtGraphic")) {
      item.Parent = character;
    } else {
      const nestedAcc = item.FindFirstChildWhichIsA("Accessory", true);
      if (nestedAcc) pcall(() => humanoid.AddAccessory(nestedAcc));
      const nestedShirt = item.FindFirstChildWhichIsA("Shirt", true);
      if (nestedShirt) nestedShirt.Parent = character;
      const nestedPants = item.FindFirstChildWhichIsA("Pants", true);
      if (nestedPants) nestedPants.Parent = character;
    }
  }
  container.Destroy();
}

function applyStormtrooper(target: Player): { ok: boolean; message: string } {
  const char = target.Character;
  const hum = char?.FindFirstChildOfClass("Humanoid");
  if (!char || !hum) return { ok: false, message: `${target.Name} has no character.` };

  stripOriginalOutfit(char);

  const colors = new Instance("BodyColors");
  const trooperWhite = Color3.fromRGB(240, 242, 245);
  const undersuitBlack = Color3.fromRGB(26, 28, 32);
  colors.HeadColor3 = trooperWhite;
  colors.TorsoColor3 = undersuitBlack;
  colors.LeftArmColor3 = trooperWhite;
  colors.RightArmColor3 = trooperWhite;
  colors.LeftLegColor3 = undersuitBlack;
  colors.RightLegColor3 = undersuitBlack;
  colors.Parent = char;

  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.shirt, "shirt");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.pants, "pants");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.hat, "hat");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.waistBelt, "waistBelt");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.leftShoulder, "leftShoulder");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.rightShoulder, "rightShoulder");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.frontArmor, "frontArmor");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.bodysuit, "bodysuit");

  hum.MaxHealth = 350;
  hum.Health = 350;
  hum.WalkSpeed = 24;
  hum.UseJumpPower = true;
  hum.JumpPower = 58;
  char.SetAttribute("UtgMorph", "Stormtrooper");

  spawnMorphBurst(char, Color3.fromRGB(255, 42, 48));
  giveBlaster(target);

  return { ok: true, message: `Morphed ${target.Name} into R15 Storm Trooper + E-11 Blaster.` };
}

function applyNcrRanger(target: Player): { ok: boolean; message: string } {
  const char = target.Character;
  const hum = char?.FindFirstChildOfClass("Humanoid");
  if (!char || !hum) return { ok: false, message: `${target.Name} has no character.` };

  stripOriginalOutfit(char);

  const colors = new Instance("BodyColors");
  const dusterTan = Color3.fromRGB(112, 88, 66);
  const rangerDark = Color3.fromRGB(38, 34, 32);
  colors.HeadColor3 = rangerDark;
  colors.TorsoColor3 = dusterTan;
  colors.LeftArmColor3 = dusterTan;
  colors.RightArmColor3 = dusterTan;
  colors.LeftLegColor3 = rangerDark;
  colors.RightLegColor3 = rangerDark;
  colors.Parent = char;

  attachCatalogAsset(char, hum, NCR_ASSETS.combatJacket, "combatJacket");
  attachCatalogAsset(char, hum, NCR_ASSETS.eliteJacket, "eliteJacket");
  attachCatalogAsset(char, hum, NCR_ASSETS.combatArmor, "combatArmor");
  attachCatalogAsset(char, hum, NCR_ASSETS.helmet, "helmet");
  attachCatalogAsset(char, hum, NCR_ASSETS.leftShoulder, "leftShoulder");
  attachCatalogAsset(char, hum, NCR_ASSETS.rightShoulder, "rightShoulder");
  attachCatalogAsset(char, hum, NCR_ASSETS.winchesterSling, "winchesterSling");
  attachCatalogAsset(char, hum, NCR_ASSETS.beltSatchel, "beltSatchel");

  hum.MaxHealth = 400;
  hum.Health = 400;
  hum.WalkSpeed = 22;
  hum.UseJumpPower = true;
  hum.JumpPower = 56;
  char.SetAttribute("UtgMorph", "NCRRanger");

  spawnMorphBurst(char, Color3.fromRGB(255, 192, 68));
  giveToolFromStorage(target, BIG_IRON_NAME, ensureBigIronTool);

  return { ok: true, message: `Morphed ${target.Name} into NCR Ranger + Big Iron.` };
}

// =============================================================================
// Cinematic Impact VFX (No ugly stock Explosion blobs)
// =============================================================================

function spawnBeamBolt(origin: Vector3, endPos: Vector3, color: Color3, thickness: number, duration: number) {
  const dist = endPos.sub(origin).Magnitude;
  const mid = origin.add(endPos).div(2);
  const look = CFrame.lookAt(mid, endPos);

  // Outer colored plasma halo
  const outer = new Instance("Part");
  outer.Name = "UtgBoltOuter";
  outer.Anchored = true;
  outer.CanCollide = false;
  outer.CanQuery = false;
  outer.Material = Enum.Material.Neon;
  outer.Color = color;
  outer.Transparency = 0.2;
  outer.Size = new Vector3(thickness * 1.9, thickness * 1.9, math.max(1, dist));
  outer.CFrame = look;
  outer.Parent = Workspace;

  // Blinding hot white core
  const core = new Instance("Part");
  core.Name = "UtgBoltCore";
  core.Anchored = true;
  core.CanCollide = false;
  core.CanQuery = false;
  core.Material = Enum.Material.Neon;
  core.Color = Color3.fromRGB(255, 255, 255);
  core.Size = new Vector3(thickness * 0.72, thickness * 0.72, math.max(1, dist));
  core.CFrame = look;
  core.Parent = Workspace;

  const info = new TweenInfo(duration, Enum.EasingStyle.Exponential, Enum.EasingDirection.Out);
  TweenService.Create(outer, info, { Size: new Vector3(0.05, 0.05, dist), Transparency: 1 }).Play();
  TweenService.Create(core, info, { Size: new Vector3(0.02, 0.02, dist), Transparency: 1 }).Play();

  Debris.AddItem(outer, duration + 0.04);
  Debris.AddItem(core, duration + 0.04);
}

function spawnShockwaveRing(pos: Vector3, normal: Vector3, color: Color3, startSize: number, endSize: number, duration: number) {
  const ring = new Instance("Part");
  ring.Anchored = true;
  ring.CanCollide = false;
  ring.CanQuery = false;
  ring.Shape = Enum.PartType.Cylinder;
  ring.Material = Enum.Material.Neon;
  ring.Color = color;
  ring.Transparency = 0.05;
  ring.Size = new Vector3(0.16, startSize, startSize);
  // Orient cylinder flat along the surface normal
  const look = CFrame.lookAt(pos, pos.add(normal)).mul(CFrame.Angles(0, math.rad(90), 0));
  ring.CFrame = look;
  ring.Parent = Workspace;

  TweenService.Create(ring, new TweenInfo(duration, Enum.EasingStyle.Exponential, Enum.EasingDirection.Out), {
    Size: new Vector3(0.06, endSize, endSize),
    Transparency: 1,
  }).Play();
  Debris.AddItem(ring, duration + 0.05);
}

function spawnImpactDebris(hit: RaycastResult, color: Color3, big: boolean) {
  const count = big ? 10 : 5;
  const hitColor = hit.Instance.Color;
  const hitMat = hit.Instance.Material;

  // Scorch mark disc on the hit surface
  const scorch = new Instance("Part");
  scorch.Anchored = true;
  scorch.CanCollide = false;
  scorch.CanQuery = false;
  scorch.Shape = Enum.PartType.Cylinder;
  scorch.Color = Color3.fromRGB(16, 14, 14);
  scorch.Material = Enum.Material.Slate;
  scorch.Transparency = 0.15;
  const sSize = big ? 4.4 : 2.1;
  scorch.Size = new Vector3(0.08, sSize, sSize);
  scorch.CFrame = CFrame.lookAt(hit.Position.add(hit.Normal.mul(0.04)), hit.Position.add(hit.Normal)).mul(CFrame.Angles(0, math.rad(90), 0));
  scorch.Parent = Workspace;
  TweenService.Create(scorch, new TweenInfo(6, Enum.EasingStyle.Quad, Enum.EasingDirection.In), {
    Transparency: 1,
  }).Play();
  Debris.AddItem(scorch, 6.2);

  // Glowing ember core that cools down
  const glow = new Instance("Part");
  glow.Anchored = true;
  glow.CanCollide = false;
  glow.CanQuery = false;
  glow.Shape = Enum.PartType.Ball;
  glow.Material = Enum.Material.Neon;
  glow.Color = color;
  glow.Size = Vector3.one.mul(big ? 2.6 : 1.15);
  glow.Position = hit.Position;
  glow.Parent = Workspace;
  TweenService.Create(glow, new TweenInfo(big ? 0.35 : 0.2, Enum.EasingStyle.Exponential, Enum.EasingDirection.Out), {
    Size: Vector3.one.mul(big ? 8.5 : 4.2),
    Transparency: 1,
  }).Play();
  Debris.AddItem(glow, 0.4);

  const light = new Instance("PointLight");
  light.Color = color;
  light.Brightness = big ? 16 : 9;
  light.Range = big ? 30 : 18;
  light.Parent = glow;
  TweenService.Create(light, new TweenInfo(0.32, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
    Brightness: 0,
  }).Play();

  // Flying physical chunks
  for (let i = 0; i < count; i++) {
    const chunk = new Instance("Part");
    chunk.Size = new Vector3(math.random(2, 5) / 10, math.random(2, 5) / 10, math.random(2, 5) / 10);
    chunk.Color = i % 3 === 0 ? color : hitColor;
    chunk.Material = i % 3 === 0 ? Enum.Material.Neon : hitMat;
    chunk.CanCollide = false;
    chunk.CanQuery = false;
    chunk.Position = hit.Position.add(hit.Normal.mul(0.5));
    chunk.Parent = Workspace;

    const spread = new Vector3(math.random(-28, 28), math.random(12, big ? 48 : 30), math.random(-28, 28));
    chunk.AssemblyLinearVelocity = hit.Normal.mul(big ? 36 : 22).add(spread);
    chunk.AssemblyAngularVelocity = new Vector3(math.random(-15, 15), math.random(-15, 15), math.random(-15, 15));
    Debris.AddItem(chunk, math.random(7, 14) / 10);
  }
}

// =============================================================================
// Weapon Firing (Normal + Special Admin Flair)
// =============================================================================

const lastShot = new Map<Player, number>();
Players.PlayerRemoving.Connect((p) => lastShot.delete(p));

blasterFire.OnServerEvent.Connect((shooter, aimPosRaw: unknown, modeRaw: unknown) => {
  // NaN is never equal to itself
  if (!typeIs(aimPosRaw, "Vector3") || aimPosRaw.Magnitude !== aimPosRaw.Magnitude) return;
  const mode = modeRaw === "special" ? "special" : "normal";
  const char = shooter.Character;
  if (!char) return;

  const bigIronTool = char.FindFirstChild(BIG_IRON_NAME) as Tool | undefined;
  const blasterTool = char.FindFirstChild(BLASTER_NAME) as Tool | undefined;
  const tool = bigIronTool ?? blasterTool;
  if (!tool) return;
  const isBigIron = tool === bigIronTool;

  if (!isStaff(getRole(shooter)) && tool.GetAttribute("IsUtgBlaster") !== true) return;

  const now = os.clock();
  const cooldown = mode === "special" ? 0.08 : isBigIron ? BIG_IRON_COOLDOWN : BLASTER_COOLDOWN;
  if (now - (lastShot.get(shooter) ?? 0) < cooldown) return;
  lastShot.set(shooter, now);

  const muzzle = (tool.FindFirstChild("Muzzle") ?? tool.FindFirstChild("Handle") ?? char.FindFirstChild("Head")) as BasePart | undefined;
  if (!muzzle) return;

  const origin = muzzle.Position;
  const dir = aimPosRaw.sub(origin);
  if (dir.Magnitude < 0.05) return;
  const unit = dir.Unit;

  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [char];

  const isSuperBeam = !isBigIron && mode === "special";
  const isFanShot = isBigIron && mode === "special";

  const hit = Workspace.Raycast(origin, unit.mul(BLASTER_RANGE), params);
  const endPos = hit ? hit.Position : origin.add(unit.mul(BLASTER_RANGE));

  const tracerColor = isBigIron ? Color3.fromRGB(255, 196, 68) : Color3.fromRGB(255, 42, 46);
  const boltWidth = isSuperBeam ? 1.15 : isBigIron ? 0.34 : 0.24;
  const boltLife = isSuperBeam ? 0.42 : isBigIron ? 0.18 : 0.13;
  const damage = isSuperBeam ? 250 : isBigIron ? (isFanShot ? 115 : 165) : BLASTER_DAMAGE;
  const knockback = isSuperBeam ? 240 : isBigIron ? 165 : BLASTER_KNOCKBACK;

  // Visual beam + muzzle sonic ring
  spawnBeamBolt(origin, endPos, tracerColor, boltWidth, boltLife);
  if (isBigIron || isSuperBeam) {
    spawnShockwaveRing(origin.add(unit.mul(1.2)), unit, tracerColor, 0.5, isSuperBeam ? 9 : 4.2, isSuperBeam ? 0.32 : 0.18);
  }

  // Layered audio punch
  const sfx = new Instance("Sound");
  sfx.SoundId = "rbxassetid://130768805";
  sfx.Volume = isSuperBeam ? 0.9 : isBigIron ? 0.72 : 0.46;
  sfx.PlaybackSpeed = isSuperBeam ? 0.48 : isBigIron ? (isFanShot ? 0.78 : 0.58) : 1.08 + math.random(-8, 12) / 100;
  sfx.Parent = muzzle;
  sfx.Play();
  Debris.AddItem(sfx, 1.8);

  // Broadcast to clients for crisp local muzzle light, particles, recoil, camera shake & hit flash
  weaponFx.FireAllClients({
    shooter,
    weaponType: isBigIron ? "BigIron" : "E11",
    mode,
    origin,
    endPos,
    hit: hit !== undefined,
  });

  if (hit) {
    const isBigImpact = isBigIron || isSuperBeam;
    spawnShockwaveRing(hit.Position.add(hit.Normal.mul(0.08)), hit.Normal, tracerColor, 0.8, isSuperBeam ? 18 : isBigIron ? 10 : 5.5, isSuperBeam ? 0.45 : 0.25);
    spawnImpactDebris(hit, tracerColor, isBigImpact);

    const hitModel = hit.Instance.FindFirstAncestorOfClass("Model");
    const hitHum = hitModel?.FindFirstChildOfClass("Humanoid");
    const hitRoot = hitModel?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (hitHum && hitModel !== char && hitHum.Health > 0) {
      hitHum.TakeDamage(damage);
      if (hitRoot) {
        hitRoot.AssemblyLinearVelocity = unit.mul(knockback).add(new Vector3(0, isSuperBeam ? 85 : isBigIron ? 62 : 48, 0));
        // Subtle tumble punch so launches look dramatic
        hitRoot.AssemblyAngularVelocity = new Vector3(math.random(-10, 10), math.random(-10, 10), math.random(-10, 10));
      }
    }

    // Splash launch around Overcharge Beam impacts
    if (isSuperBeam) {
      for (const p of Players.GetPlayers()) {
        const pc = p.Character;
        const ph = pc?.FindFirstChildOfClass("Humanoid");
        const pr = pc?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
        if (!pc || pc === char || !ph || !pr || ph.Health <= 0) continue;
        const offset = pr.Position.sub(endPos);
        if (offset.Magnitude < 22 && offset.Magnitude > 0.1) {
          ph.TakeDamage(110);
          pr.AssemblyLinearVelocity = offset.Unit.mul(160).add(new Vector3(0, 72, 0));
        }
      }
    }
  }
});

// Staff-only preset dispatcher for ';utg' GUI
utgAction.OnServerInvoke = (caller, payloadRaw: unknown) => {
  // these are all trolling tools, so admins and up
  if (!hasRole(caller, "admin")) {
    return { ok: false, message: "Admins only." };
  }
  if (!typeIs(payloadRaw, "table")) return { ok: false, message: "Invalid request." };

  const req = payloadRaw as { action?: string; targetName?: string };
  const target =
    req.targetName !== undefined && req.targetName !== ""
      ? (Players.FindFirstChild(req.targetName) as Player | undefined) ?? caller
      : caller;

  if (req.action === "stormtrooper") {
    return applyStormtrooper(target);
  }
  if (req.action === "ncr_ranger") {
    return applyNcrRanger(target);
  }
  if (req.action === "give_blaster") {
    const ok = giveBlaster(target);
    return { ok, message: ok ? `Gave E-11 Blaster to ${target.Name}.` : `Failed to give blaster.` };
  }
  if (req.action === "give_big_iron") {
    const ok = giveToolFromStorage(target, BIG_IRON_NAME, ensureBigIronTool);
    return { ok, message: ok ? `Gave Big Iron to ${target.Name}.` : `Failed to give Big Iron.` };
  }
  if (req.action === "reset") {
    target.LoadCharacter();
    return { ok: true, message: `Reset ${target.Name}.` };
  }
  if (req.action === "super_speed") {
    const hum = target.Character?.FindFirstChildOfClass("Humanoid");
    if (!hum) return { ok: false, message: "No character." };
    hum.WalkSpeed = hum.WalkSpeed > 26 ? 16 : 42;
    return { ok: true, message: `${target.Name} WalkSpeed → ${hum.WalkSpeed}.` };
  }

  return { ok: false, message: "Unknown UTG action." };
};