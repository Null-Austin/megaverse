import {
  Lighting,
  Players,
  ReplicatedStorage,
  RunService,
  TweenService,
  UserInputService,
  Workspace,
} from "@rbxts/services";

const player = Players.LocalPlayer;
const mouse = player.GetMouse();

const remotes = ReplicatedStorage.WaitForChild("UtgRemotes") as Folder;
const blasterFire = remotes.WaitForChild("UtgBlasterFire") as RemoteEvent;
const weaponFx = remotes.WaitForChild("UtgWeaponFx") as RemoteEvent;

// Subtle local screen flash / contrast punch
let cc = Lighting.FindFirstChild("UtgWeaponCC") as ColorCorrectionEffect | undefined;
if (!cc) {
  cc = new Instance("ColorCorrectionEffect");
  cc.Name = "UtgWeaponCC";
  cc.Parent = Lighting;
}

// Active weapon state
let activeTool: Tool | undefined;
let weaponType: "E11" | "BigIron" | undefined;
let isAiming = false;
let isFiringHold = false;
let isSpecialBusy = false;
let isInspecting = false;
let heat = 0; // 0..1 ramps E-11 vent glow and pitch
let lastShotTime = 0;

// Smooth spring-like recoil & camera state
let camShake = 0;
let camRollTarget = 0;
let camRollCurrent = 0;
let fovOffset = 0;
let gripKick = new CFrame();
let gripSpinAngle = 0;
let boltKick = 0;
let hammerCock = 0; // 0 = rest, 1 = pulled back
let triggerPull = 0;
let cylinderAngle = 0;
let cylinderTarget = 0;

function getMotor(container: Instance | undefined, name: string): Motor6D | undefined {
  if (!container) return undefined;
  return container.FindFirstChild(name, true) as Motor6D | undefined;
}

function getWeaponGrip() {
  return getMotor(activeTool, "WeaponGrip");
}

function pulseLightAndParticles(tool: Tool, isBigIron: boolean, isSpecial: boolean) {
  const muzzle = tool.FindFirstChild("Muzzle") as BasePart | undefined;
  if (!muzzle) return;

  const light = muzzle.FindFirstChild("MuzzleLight") as PointLight | undefined;
  if (light) {
    light.Brightness = isSpecial ? 18 : isBigIron ? 12 : 8;
    TweenService.Create(light, new TweenInfo(isBigIron ? 0.14 : 0.08, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
      Brightness: 0,
    }).Play();
  }

  const att = muzzle.FindFirstChild("MuzzleAttachment") as Attachment | undefined;
  if (!att) return;

  const flash = att.FindFirstChild("MuzzleFlash") as ParticleEmitter | undefined;
  const sparks = att.FindFirstChild("MuzzleSparks") as ParticleEmitter | undefined;
  const smoke = att.FindFirstChild("MuzzleSmoke") as ParticleEmitter | undefined;

  flash?.Emit(1);
  sparks?.Emit(isSpecial ? 22 : isBigIron ? 14 : 9);
  smoke?.Emit(isSpecial ? 10 : isBigIron ? 6 : 3);
}

function flashScreen(color: Color3, intensity: number, duration: number) {
  if (!cc) return;
  cc.TintColor = Color3.fromRGB(255, 255, 255).Lerp(color, intensity);
  cc.Brightness = intensity * 0.22;
  cc.Contrast = intensity * 0.35;
  TweenService.Create(cc, new TweenInfo(duration, Enum.EasingStyle.Exponential, Enum.EasingDirection.Out), {
    TintColor: Color3.fromRGB(255, 255, 255),
    Brightness: 0,
    Contrast: 0,
  }).Play();
}

function getAimTarget(): Vector3 {
  const cam = Workspace.CurrentCamera;
  if (!cam) return mouse.Hit.Position;

  const unitRay = cam.ViewportPointToRay(mouse.X, mouse.Y);
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  if (player.Character) params.FilterDescendantsInstances = [player.Character];

  const hit = Workspace.Raycast(unitRay.Origin, unitRay.Direction.mul(420), params);
  return hit ? hit.Position : unitRay.Origin.add(unitRay.Direction.mul(420));
}

function fireOnce(mode: "normal" | "special" = "normal") {
  if (!activeTool || !weaponType) return;
  const now = os.clock();
  const cd = mode === "special" ? 0.08 : weaponType === "BigIron" ? 0.36 : 0.13;
  if (now - lastShotTime < cd) return;
  lastShotTime = now;

  const target = getAimTarget();
  blasterFire.FireServer(target, mode);

  if (weaponType === "BigIron") {
    // Heavy mule-kick recoil, hammer whip-forward, 60-degree cylinder rotation
    hammerCock = 0;
    triggerPull = 1;
    cylinderTarget += math.rad(60);
    camShake = math.min(camShake + (mode === "special" ? 1.4 : 1.05), 2.4);
    camRollTarget = (math.random(0, 1) === 0 ? 1 : -1) * (mode === "special" ? 3.8 : 2.6);
    fovOffset = math.min(fovOffset + (mode === "special" ? 7 : 5.2), 14);
    gripKick = new CFrame(0, 0.14, 0.38).mul(CFrame.Angles(math.rad(mode === "special" ? 28 : 22), 0, math.rad(math.random(-3, 3))));
    flashScreen(Color3.fromRGB(255, 204, 110), mode === "special" ? 0.35 : 0.22, 0.14);

    // Re-cock hammer smoothly after the shot
    task.delay(0.14, () => {
      if (weaponType === "BigIron") hammerCock = 1;
    });
  } else {
    // Snappy E-11 plasma kick, charging bolt slam, rising radiator heat
    boltKick = 1;
    triggerPull = 1;
    heat = math.min(1, heat + (mode === "special" ? 0.55 : 0.13));
    camShake = math.min(camShake + (mode === "special" ? 2.2 : 0.48), 2.8);
    camRollTarget = (math.random(0, 1) === 0 ? 1 : -1) * (mode === "special" ? 4.5 : 0.9);
    fovOffset = math.min(fovOffset + (mode === "special" ? 11 : 1.8), 16);
    gripKick = new CFrame(0, 0.04, mode === "special" ? 0.55 : 0.22).mul(
      CFrame.Angles(math.rad(mode === "special" ? 18 : 4.5), 0, math.rad(math.random(-15, 15) / 10)),
    );
    flashScreen(Color3.fromRGB(255, 58, 58), mode === "special" ? 0.45 : 0.09, mode === "special" ? 0.25 : 0.09);
  }
}

// Cowboy spin flair (equip or R key)
function triggerBigIronSpin(duration = 0.55) {
  if (isInspecting || weaponType !== "BigIron") return;
  isInspecting = true;
  const start = os.clock();
  const conn = RunService.RenderStepped.Connect(() => {
    const t = math.clamp((os.clock() - start) / duration, 0, 1);
    // Fast ease-out 720-degree twirl around trigger guard
    const eased = 1 - math.pow(1 - t, 3);
    gripSpinAngle = eased * math.pi * 4;
    if (t >= 1) {
      gripSpinAngle = 0;
      isInspecting = false;
      hammerCock = 1;
      conn.Disconnect();
    }
  });
}

// E-11 bolt rack / heat vent (equip or R key)
function triggerE11Rack(ventSteam: boolean) {
  if (isInspecting || weaponType !== "E11") return;
  isInspecting = true;
  boltKick = 1;
  gripKick = new CFrame(-0.08, 0.06, 0.14).mul(CFrame.Angles(math.rad(12), math.rad(16), math.rad(-18)));
  if (ventSteam && activeTool) {
    heat = 0;
    const muzzle = activeTool.FindFirstChild("Muzzle") as BasePart | undefined;
    const smoke = muzzle?.FindFirstChild("MuzzleAttachment")?.FindFirstChild("MuzzleSmoke") as ParticleEmitter | undefined;
    smoke?.Emit(16);
    flashScreen(Color3.fromRGB(255, 120, 80), 0.12, 0.25);
  }
  task.delay(0.26, () => {
    isInspecting = false;
  });
}

// F-key Admin Abuse specials: Fan the Hammer / Overcharge Rail-Bolt
function triggerSpecial() {
  if (!activeTool || !weaponType || isSpecialBusy) return;
  isSpecialBusy = true;

  if (weaponType === "BigIron") {
    // Dump 6 thunderbolts in rapid succession
    for (let i = 0; i < 6; i++) {
      if (weaponType !== "BigIron") break;
      fireOnce("special");
      task.wait(0.115);
    }
    task.delay(0.25, () => triggerBigIronSpin(0.62));
  } else {
    // Short ominous whine-charge into a massive piercing rail-bolt
    heat = 1;
    fovOffset = -10;
    gripKick = new CFrame(0, 0.05, 0.18).mul(CFrame.Angles(math.rad(6), 0, 0));
    flashScreen(Color3.fromRGB(255, 36, 40), 0.2, 0.35);
    task.wait(0.32);
    if (weaponType === "E11") {
      fireOnce("special");
    }
  }

  isSpecialBusy = false;
}

// Broadcast VFX handler so EVERY player sees muzzle flashes & nearby camera shake
weaponFx.OnClientEvent.Connect((data: unknown) => {
  if (!typeIs(data, "table")) return;
  const fx = data as {
    shooter?: Player;
    weaponType?: string;
    mode?: string;
    origin?: Vector3;
    endPos?: Vector3;
  };
  if (!fx.shooter) return;
  const tool = fx.shooter.Character?.FindFirstChildOfClass("Tool");
  if (tool && tool.GetAttribute("IsUtgBlaster") === true) {
    pulseLightAndParticles(tool, fx.weaponType === "BigIron", fx.mode === "special");
  }

  // Bystander camera rumble if someone fires an Overcharge or Big Iron near you
  if (fx.shooter !== player && fx.endPos && Workspace.CurrentCamera) {
    const dist = Workspace.CurrentCamera.CFrame.Position.sub(fx.endPos).Magnitude;
    if (dist < 42) {
      const falloff = 1 - dist / 42;
      camShake = math.min(camShake + falloff * (fx.mode === "special" ? 1.5 : 0.6), 2);
    }
  }
});

// Tool equip / unequip binding
function bindTool(tool: Tool) {
  if (tool.GetAttribute("IsUtgBlaster") !== true) return;
  if (tool.GetAttribute("UtgBound") === true) return;
  tool.SetAttribute("UtgBound", true);

  tool.Equipped.Connect(() => {
    activeTool = tool;
    weaponType = tool.GetAttribute("UtgWeaponType") === "BigIron" ? "BigIron" : "E11";
    heat = 0;
    gripKick = CFrame.Angles(math.rad(-25), 0, 0);
    if (weaponType === "BigIron") {
      hammerCock = 0;
      triggerBigIronSpin(0.5);
    } else {
      triggerE11Rack(false);
    }
  });

  tool.Unequipped.Connect(() => {
    if (activeTool === tool) {
      activeTool = undefined;
      weaponType = undefined;
      isAiming = false;
      isFiringHold = false;
      gripSpinAngle = 0;
    }
  });

  tool.Activated.Connect(() => {
    isFiringHold = true;
    fireOnce("normal");
  });

  tool.Deactivated.Connect(() => {
    isFiringHold = false;
  });
}

function scanCharacterAndBackpack(char?: Model) {
  const bp = player.FindFirstChildOfClass("Backpack");
  if (bp) {
    for (const c of bp.GetChildren()) if (c.IsA("Tool")) bindTool(c);
    bp.ChildAdded.Connect((c) => {
      if (c.IsA("Tool")) bindTool(c);
    });
  }
  if (char) {
    for (const c of char.GetChildren()) if (c.IsA("Tool")) bindTool(c);
    char.ChildAdded.Connect((c) => {
      if (c.IsA("Tool")) bindTool(c);
    });
  }
}

if (player.Character) scanCharacterAndBackpack(player.Character);
player.CharacterAdded.Connect((c) => scanCharacterAndBackpack(c));

// Input: ADS (RMB), Spin/Vent (R), Special (F)
UserInputService.InputBegan.Connect((input, gp) => {
  if (gp || !activeTool) return;
  if (input.UserInputType === Enum.UserInputType.MouseButton2) {
    isAiming = true;
  } else if (input.KeyCode === Enum.KeyCode.R) {
    if (weaponType === "BigIron") triggerBigIronSpin(0.6);
    else triggerE11Rack(true);
  } else if (input.KeyCode === Enum.KeyCode.F) {
    task.spawn(() => triggerSpecial());
  }
});

UserInputService.InputEnded.Connect((input) => {
  if (input.UserInputType === Enum.UserInputType.MouseButton2) {
    isAiming = false;
  } else if (input.UserInputType === Enum.UserInputType.MouseButton1) {
    isFiringHold = false;
  }
});

// Override shoulder Motor6D poses in Stepped (runs after Roblox Animator so poses stick reliably)
RunService.Stepped.Connect((_, dt) => {
  const char = player.Character;
  if (!char || !activeTool || !weaponType) return;

  const lerpRate = math.min(1, dt * 14);
  // Support both R15 (RightShoulder / LeftShoulder inside UpperTorso/Arms) and R6 (Right Shoulder)
  const rShoulder = getMotor(char, "RightShoulder") ?? getMotor(char, "Right Shoulder");
  const lShoulder = getMotor(char, "LeftShoulder") ?? getMotor(char, "Left Shoulder");

  if (rShoulder) {
    const aimPitch = isAiming ? math.rad(12) : math.rad(4);
    const targetR =
      weaponType === "BigIron"
        ? CFrame.Angles(math.rad(82) + aimPitch, math.rad(-8), math.rad(4))
        : CFrame.Angles(math.rad(80) + aimPitch, math.rad(-14), math.rad(2));
    rShoulder.Transform = rShoulder.Transform.Lerp(targetR, lerpRate);
  }

  if (lShoulder && weaponType === "E11") {
    const targetL = CFrame.Angles(math.rad(68), math.rad(34), math.rad(-14));
    lShoulder.Transform = lShoulder.Transform.Lerp(targetL, lerpRate);
  }
});

// Smooth 60fps weapon sub-assembly animation, heat glow & camera feel
RunService.RenderStepped.Connect((dt) => {
  const cam = Workspace.CurrentCamera;
  const k = math.min(1, dt * 16);

  // Rapid fire while holding LMB on E-11
  if (isFiringHold && activeTool && weaponType === "E11" && !isSpecialBusy) {
    fireOnce("normal");
  }

  // Decay camera shake, roll, and FOV kick
  camShake = math.max(0, camShake - dt * 5.8);
  camRollTarget *= math.pow(0.002, dt);
  camRollCurrent += (camRollTarget - camRollCurrent) * math.min(1, dt * 14);
  fovOffset *= math.pow(0.003, dt);

  if (cam) {
    const baseFov = activeTool && isAiming ? 54 : 70;
    const desiredFov = baseFov + fovOffset;
    cam.FieldOfView += (desiredFov - cam.FieldOfView) * math.min(1, dt * 12);

    if (camShake > 0.01 || math.abs(camRollCurrent) > 0.05) {
      const sx = (math.random() - 0.5) * camShake * 0.45;
      const sy = (math.random() - 0.5) * camShake * 0.45;
      cam.CFrame = cam.CFrame.mul(CFrame.Angles(math.rad(sy * 3.2), math.rad(sx * 3.2), math.rad(camRollCurrent)));
    }
  }

  if (!activeTool || !weaponType) return;

  // Decay weapon recoil & motor values
  gripKick = gripKick.Lerp(new CFrame(), k);
  boltKick = math.max(0, boltKick - dt * 9);
  triggerPull = math.max(0, triggerPull - dt * 12);
  heat = math.max(0, heat - dt * 0.14);
  cylinderAngle += (cylinderTarget - cylinderAngle) * math.min(1, dt * 22);

  const grip = getWeaponGrip();
  if (grip) {
    grip.Transform = gripKick.mul(CFrame.Angles(gripSpinAngle, 0, 0));
  }

  if (weaponType === "E11") {
    const bolt = getMotor(activeTool, "BoltMotor");
    if (bolt) bolt.Transform = new CFrame(0, 0, boltKick * 0.42);

    const trigger = getMotor(activeTool, "TriggerMotor");
    if (trigger) trigger.Transform = CFrame.Angles(math.rad(-22 * triggerPull), 0, 0);

    const heatCore = activeTool.FindFirstChild("HeatCore") as BasePart | undefined;
    if (heatCore) {
      const cool = Color3.fromRGB(95, 16, 18);
      const whiteHot = Color3.fromRGB(255, 155, 42);
      heatCore.Color = cool.Lerp(whiteHot, heat);
    }
  } else {
    const cyl = getMotor(activeTool, "CylinderMotor");
    if (cyl) cyl.Transform = CFrame.Angles(cylinderAngle, 0, 0);

    const hammer = getMotor(activeTool, "HammerMotor");
    if (hammer) {
      const desired = CFrame.Angles(math.rad(-32 * hammerCock), 0, 0);
      hammer.Transform = hammer.Transform.Lerp(desired, math.min(1, dt * 24));
    }

    const trigger = getMotor(activeTool, "TriggerMotor");
    if (trigger) trigger.Transform = CFrame.Angles(math.rad(-26 * triggerPull), 0, 0);
  }
});