import { Debris, InsertService, Players, ReplicatedStorage, ServerStorage, Workspace } from "@rbxts/services";
import { getRole, isStaff } from "./roles";

/**
 * Server-authoritative Admin Abuse / Trolling preset service (NOT a script executor).
 * Only verified staff (`isStaff(getRole(player))`) can trigger presets or fire the blaster.
 */

const BLASTER_NAME = "StormtrooperBlaster";
const BLASTER_ASSET_ID = 127864534762062;

// Exact R15 Storm Trooper catalog IDs provided by the creator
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

const BLASTER_COOLDOWN = 0.14;
const BLASTER_RANGE = 260;
const BLASTER_DAMAGE = 111;
const BLASTER_KNOCKBACK = 115;

// Ensure remotes exist
let remotes = ReplicatedStorage.FindFirstChild("UtgRemotes") as Folder | undefined;
if (!remotes) {
  remotes = new Instance("Folder");
  remotes.Name = "UtgRemotes";
  remotes.Parent = ReplicatedStorage;
}

const utgAction = new Instance("RemoteFunction");
utgAction.Name = "UtgAction";
utgAction.Parent = remotes;

const blasterFire = new Instance("RemoteEvent");
blasterFire.Name = "UtgBlasterFire";
blasterFire.Parent = remotes;

// Ensure ServerStorage.Tools exists
function getToolsFolder(): Folder {
  let folder = ServerStorage.FindFirstChild("Tools") as Folder | undefined;
  if (!folder) {
    folder = new Instance("Folder");
    folder.Name = "Tools";
    folder.Parent = ServerStorage;
  }
  return folder;
}

function buildFallbackBlaster(): Tool {
  const tool = new Instance("Tool");
  tool.Name = BLASTER_NAME;
  tool.CanBeDropped = false;
  tool.RequiresHandle = true;
  tool.ToolTip = "E-11 Heavy Plasma Blaster (Admin Abuse)";
  // Position grip on the angled pistol handle pointing straight forward (-Z)
  tool.Grip = new CFrame(0, -0.38, 0.36).mul(CFrame.Angles(math.rad(-14), 0, 0));

  const gunmetal = Color3.fromRGB(36, 42, 50);
  const seamBlack = Color3.fromRGB(14, 16, 20);
  const gripDark = Color3.fromRGB(26, 30, 36);
  const tipWhite = Color3.fromRGB(228, 232, 238);
  const lensDark = Color3.fromRGB(10, 14, 20);

  // Invisible root handle aligned with the player's grip
  const handle = new Instance("Part");
  handle.Name = "Handle";
  handle.Size = new Vector3(0.24, 0.72, 0.34);
  handle.Transparency = 1;
  handle.CanCollide = false;
  handle.Massless = false;
  handle.Parent = tool;

  const addPart = (
    name: string,
    size: Vector3,
    offset: CFrame,
    color: Color3,
    material: Enum.Material = Enum.Material.Metal,
    shape: Enum.PartType = Enum.PartType.Block,
    transparency = 0,
  ) => {
    const p = new Instance("Part");
    p.Name = name;
    p.Shape = shape;
    p.Size = size;
    p.Color = color;
    p.Material = material;
    p.Transparency = transparency;
    p.CanCollide = false;
    p.Massless = true;
    p.CFrame = handle.CFrame.mul(offset);
    p.Parent = tool;
    const w = new Instance("WeldConstraint");
    w.Part0 = handle;
    w.Part1 = p;
    w.Parent = p;
    return p;
  };

  // Cylinder in Roblox is oriented along local X, so rotate 90 deg on Y to point along -Z
  const Z_CYL = CFrame.Angles(0, math.rad(90), 0);

  // --- Main cylindrical receiver tube ---
  addPart("ReceiverBody", new Vector3(1.85, 0.42, 0.42), new CFrame(0, 0.28, -0.35).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("ReceiverRearCap", new Vector3(0.32, 0.44, 0.44), new CFrame(0, 0.28, 0.68).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("RearButton", new Vector3(0.14, 0.22, 0.22), new CFrame(0, 0.28, 0.88).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);

  // Crisp dark receiver seam rings matching reference
  addPart("SeamRear", new Vector3(0.04, 0.45, 0.45), new CFrame(0, 0.28, 0.52).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("SeamMid", new Vector3(0.04, 0.43, 0.43), new CFrame(0, 0.28, -0.05).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("SeamFront", new Vector3(0.04, 0.43, 0.43), new CFrame(0, 0.28, -1.26).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);

  // --- White/silver fluted front barrel tip ---
  addPart("BarrelTip", new Vector3(0.54, 0.34, 0.34), new CFrame(0, 0.28, -1.53).mul(Z_CYL), tipWhite, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("BarrelTipRing1", new Vector3(0.03, 0.355, 0.355), new CFrame(0, 0.28, -1.39).mul(Z_CYL), Color3.fromRGB(190, 198, 210), Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("BarrelTipRing2", new Vector3(0.03, 0.355, 0.355), new CFrame(0, 0.28, -1.53).mul(Z_CYL), Color3.fromRGB(190, 198, 210), Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("BarrelTipRing3", new Vector3(0.03, 0.355, 0.355), new CFrame(0, 0.28, -1.67).mul(Z_CYL), Color3.fromRGB(190, 198, 210), Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("MuzzleBore", new Vector3(0.06, 0.18, 0.18), new CFrame(0, 0.28, -1.79).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);

  // Recessed crimson neon plasma emitter
  addPart("Muzzle", new Vector3(0.14, 0.14, 0.14), new CFrame(0, 0.28, -1.82), Color3.fromRGB(255, 45, 45), Enum.Material.Neon, Enum.PartType.Ball);

  // --- Top rail rod & scope riser mounts ---
  addPart("TopRailRod", new Vector3(1.9, 0.06, 0.06), new CFrame(0, 0.56, -0.45).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("ScopeMountRear", new Vector3(0.14, 0.22, 0.28), new CFrame(0, 0.56, 0.34), gunmetal, Enum.Material.Metal);
  addPart("ScopeMountRearArch", new Vector3(0.14, 0.22, 0.22), new CFrame(0, 0.62, 0.34).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("ScopeMountFront", new Vector3(0.12, 0.18, 0.18), new CFrame(0, 0.56, -0.58), gunmetal, Enum.Material.Metal);

  // --- Multi-ringed top telescopic scope ---
  addPart("ScopeEyepiece", new Vector3(0.36, 0.3, 0.3), new CFrame(0, 0.72, 0.58).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("ScopeEyepieceLens", new Vector3(0.06, 0.22, 0.22), new CFrame(0, 0.72, 0.75).mul(Z_CYL), lensDark, Enum.Material.Glass, Enum.PartType.Cylinder);
  addPart("ScopeBody", new Vector3(1.02, 0.24, 0.24), new CFrame(0, 0.72, -0.05).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("ScopeFrontBell", new Vector3(0.26, 0.26, 0.26), new CFrame(0, 0.72, -0.62).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("ScopeFrontLens", new Vector3(0.05, 0.19, 0.19), new CFrame(0, 0.72, -0.74).mul(Z_CYL), lensDark, Enum.Material.Glass, Enum.PartType.Cylinder);

  // 3 crisp black scope clamping rings
  addPart("ScopeRing1", new Vector3(0.045, 0.265, 0.265), new CFrame(0, 0.72, 0.28).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("ScopeRing2", new Vector3(0.045, 0.265, 0.265), new CFrame(0, 0.72, 0.02).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);
  addPart("ScopeRing3", new Vector3(0.045, 0.265, 0.265), new CFrame(0, 0.72, -0.26).mul(Z_CYL), seamBlack, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder);

  // --- Angled pistol grip & trigger guard ---
  const gripAngle = CFrame.Angles(math.rad(-22), 0, 0);
  addPart("PistolGrip", new Vector3(0.2, 0.68, 0.26), new CFrame(0, -0.14, 0.14).mul(gripAngle), gunmetal, Enum.Material.SmoothPlastic);
  addPart("GripPanelL", new Vector3(0.03, 0.52, 0.18), new CFrame(-0.1, -0.15, 0.14).mul(gripAngle), gripDark, Enum.Material.SmoothPlastic);
  addPart("GripPanelR", new Vector3(0.03, 0.52, 0.18), new CFrame(0.1, -0.15, 0.14).mul(gripAngle), gripDark, Enum.Material.SmoothPlastic);
  addPart("GripHeel", new Vector3(0.2, 0.1, 0.26), new CFrame(0, -0.46, 0.27).mul(gripAngle), seamBlack, Enum.Material.SmoothPlastic);

  // Underside housing & trigger guard
  addPart("UnderHousing", new Vector3(0.2, 0.2, 0.58), new CFrame(0, 0.04, 0.28), gunmetal, Enum.Material.Metal);
  addPart("UnderCap", new Vector3(0.18, 0.16, 0.18), new CFrame(0, 0.03, 0.54).mul(Z_CYL), gunmetal, Enum.Material.Metal, Enum.PartType.Cylinder);
  addPart("TriggerGuardBottom", new Vector3(0.07, 0.04, 0.34), new CFrame(0, -0.1, -0.16), seamBlack, Enum.Material.Metal);
  addPart("TriggerGuardFront", new Vector3(0.07, 0.22, 0.04), new CFrame(0, 0.01, -0.32).mul(CFrame.Angles(math.rad(16), 0, 0)), seamBlack, Enum.Material.Metal);
  addPart("Trigger", new Vector3(0.05, 0.15, 0.05), new CFrame(0, 0.0, -0.12).mul(CFrame.Angles(math.rad(20), 0, 0)), gripDark, Enum.Material.Metal);

  return tool;
}

// Always populate ServerStorage.Tools.StormtrooperBlaster using the detailed procedural E-11
// (or a manually imported Studio tool already named StormtrooperBlaster inside ServerStorage.Tools).
function ensureBlasterTool(): Tool {
  const tools = getToolsFolder();
  const existing = tools.FindFirstChild(BLASTER_NAME) as Tool | undefined;
  if (existing) return existing;

  const built = buildFallbackBlaster();
  built.Parent = tools;
  return built;
}

// Pre-populate ServerStorage.Tools.StormtrooperBlaster on server start
task.spawn(() => {
  pcall(() => ensureBlasterTool());
});

function giveBlaster(target: Player): boolean {
  const template = ensureBlasterTool();
  const backpack = target.FindFirstChildOfClass("Backpack");
  if (!backpack) return false;

  // Remove duplicates first
  const oldBp = backpack.FindFirstChild(BLASTER_NAME);
  if (oldBp) oldBp.Destroy();
  const oldChar = target.Character?.FindFirstChild(BLASTER_NAME);
  if (oldChar) oldChar.Destroy();

  const clone = template.Clone();
  clone.SetAttribute("IsUtgBlaster", true);
  clone.Parent = backpack;

  // Equip immediately for instant feedback
  const hum = target.Character?.FindFirstChildOfClass("Humanoid");
  if (hum) {
    task.defer(() => {
      pcall(() => hum.EquipTool(clone));
    });
  }
  return true;
}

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
      // Handle nested clothing/accessories inside a model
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

  // Strip original outfit cleanly
  stripOriginalOutfit(char);

  // Clean matte white/charcoal base under the armor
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

  // Apply all 8 exact R15 Storm Trooper catalog items
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.shirt, "shirt");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.pants, "pants");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.hat, "hat");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.waistBelt, "waistBelt");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.leftShoulder, "leftShoulder");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.rightShoulder, "rightShoulder");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.frontArmor, "frontArmor");
  attachCatalogAsset(char, hum, STORMTROOPER_ASSETS.bodysuit, "bodysuit");

  // Admin-abuse power stats
  hum.MaxHealth = 350;
  hum.Health = 350;
  hum.WalkSpeed = 24;
  hum.UseJumpPower = true;
  hum.JumpPower = 58;
  char.SetAttribute("UtgMorph", "Stormtrooper");

  // Grant the overpowered blaster from ServerStorage.Tools
  giveBlaster(target);

  return { ok: true, message: `Morphed ${target.Name} into R15 Storm Trooper + E-11 Blaster.` };
}

// Server-authoritative overpowered blaster firing
const lastShot = new Map<Player, number>();
Players.PlayerRemoving.Connect((p) => lastShot.delete(p));

blasterFire.OnServerEvent.Connect((shooter, aimPosRaw: unknown) => {
  if (!typeIs(aimPosRaw, "Vector3")) return;
  const char = shooter.Character;
  if (!char) return;
  const tool = char.FindFirstChild(BLASTER_NAME) as Tool | undefined;
  if (!tool) return;

  // Gate usage to staff OR anyone explicitly granted the UTG blaster by staff
  if (!isStaff(getRole(shooter)) && tool.GetAttribute("IsUtgBlaster") !== true) return;

  const now = os.clock();
  if (now - (lastShot.get(shooter) ?? 0) < BLASTER_COOLDOWN) return;
  lastShot.set(shooter, now);

  const handle = (tool.FindFirstChild("Muzzle") ?? tool.FindFirstChild("Handle") ?? char.FindFirstChild("Head")) as BasePart | undefined;
  if (!handle) return;

  const origin = handle.Position;
  const dir = aimPosRaw.sub(origin);
  if (dir.Magnitude < 0.05) return;
  const unit = dir.Unit;

  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [char];

  const hit = Workspace.Raycast(origin, unit.mul(BLASTER_RANGE), params);
  const endPos = hit ? hit.Position : origin.add(unit.mul(BLASTER_RANGE));

  // Bright crimson plasma bolt tracer
  const dist = endPos.sub(origin).Magnitude;
  const bolt = new Instance("Part");
  bolt.Name = "PlasmaBolt";
  bolt.Anchored = true;
  bolt.CanCollide = false;
  bolt.CanQuery = false;
  bolt.Material = Enum.Material.Neon;
  bolt.Color = Color3.fromRGB(255, 42, 42);
  bolt.Size = new Vector3(0.32, 0.32, math.max(1, dist));
  bolt.CFrame = CFrame.lookAt(origin.add(endPos).div(2), endPos);
  bolt.Parent = Workspace;
  Debris.AddItem(bolt, 0.12);

  // Laser shot sound
  const sfx = new Instance("Sound");
  sfx.SoundId = "rbxassetid://130768805";
  sfx.Volume = 0.45;
  sfx.PlaybackSpeed = 1.15;
  sfx.Parent = handle;
  sfx.Play();
  Debris.AddItem(sfx, 1.2);

  // Impact blast flash + damage + massive knockback
  if (hit) {
    const boom = new Instance("Explosion");
    boom.Position = endPos;
    boom.BlastRadius = 10;
    boom.BlastPressure = 0; // manual knockback below so it feels punchy, not buggy
    boom.DestroyJointRadiusPercent = 0;
    boom.Parent = Workspace;

    const hitModel = hit.Instance.FindFirstAncestorOfClass("Model");
    const hitHum = hitModel?.FindFirstChildOfClass("Humanoid");
    const hitRoot = hitModel?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (hitHum && hitModel !== char && hitHum.Health > 0) {
      hitHum.TakeDamage(BLASTER_DAMAGE);
      if (hitRoot) {
        hitRoot.AssemblyLinearVelocity = unit.mul(BLASTER_KNOCKBACK).add(new Vector3(0, 46, 0));
      }
    }
  }
});

// Staff-only preset dispatcher for ';utg' GUI
utgAction.OnServerInvoke = (caller, payloadRaw: unknown) => {
  if (!isStaff(getRole(caller))) {
    return { ok: false, message: "Unauthorized." };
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
  if (req.action === "give_blaster") {
    const ok = giveBlaster(target);
    return { ok, message: ok ? `Gave E-11 Blaster to ${target.Name}.` : `Failed to give blaster.` };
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
