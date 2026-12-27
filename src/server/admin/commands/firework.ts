import { Debris, TweenService, Workspace } from "@rbxts/services";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

interface FireworkPalette {
  primary: Color3;
  secondary: Color3;
  core: Color3;
}

const PALETTES: Record<string, FireworkPalette> = {
  gold: {
    primary: Color3.fromRGB(255, 205, 55),
    secondary: Color3.fromRGB(255, 115, 25),
    core: Color3.fromRGB(255, 250, 225),
  },
  red: {
    primary: Color3.fromRGB(255, 45, 75),
    secondary: Color3.fromRGB(255, 150, 40),
    core: Color3.fromRGB(255, 235, 235),
  },
  blue: {
    primary: Color3.fromRGB(40, 165, 255),
    secondary: Color3.fromRGB(120, 245, 255),
    core: Color3.fromRGB(225, 248, 255),
  },
  green: {
    primary: Color3.fromRGB(50, 255, 120),
    secondary: Color3.fromRGB(190, 255, 70),
    core: Color3.fromRGB(230, 255, 235),
  },
  purple: {
    primary: Color3.fromRGB(175, 65, 255),
    secondary: Color3.fromRGB(255, 95, 215),
    core: Color3.fromRGB(246, 225, 255),
  },
  pink: {
    primary: Color3.fromRGB(255, 75, 185),
    secondary: Color3.fromRGB(255, 215, 110),
    core: Color3.fromRGB(255, 235, 248),
  },
};

function makeAnchor(position: Vector3, lifetime: number): Part {
  const part = new Instance("Part");
  part.Name = "FireworkAnchor";
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  part.Transparency = 1;
  part.Size = new Vector3(1, 1, 1);
  part.Position = position;
  part.Parent = Workspace;
  Debris.AddItem(part, lifetime);
  return part;
}

function spawnShockwaveRing(position: Vector3, color: Color3, maxDiameter: number, duration: number) {
  const ring = new Instance("Part");
  ring.Name = "FireworkRing";
  ring.Shape = Enum.PartType.Cylinder;
  ring.Material = Enum.Material.Neon;
  ring.Color = color;
  ring.Anchored = true;
  ring.CanCollide = false;
  ring.CanQuery = false;
  ring.CanTouch = false;
  ring.Transparency = 0.15;
  // Cylinder extends along X; rotate so the disc lies flat horizontally
  ring.CFrame = new CFrame(position).mul(CFrame.Angles(0, 0, math.rad(90)));
  ring.Size = new Vector3(0.7, 2, 2);
  ring.Parent = Workspace;

  const tween = TweenService.Create(
    ring,
    new TweenInfo(duration, Enum.EasingStyle.Quint, Enum.EasingDirection.Out),
    {
      Size: new Vector3(0.15, maxDiameter, maxDiameter),
      Transparency: 1,
    },
  );
  tween.Play();
  Debris.AddItem(ring, duration + 0.1);
}

function playSound(parent: BasePart, soundId: string, volume: number, pitchMin: number, pitchMax: number) {
  const sound = new Instance("Sound");
  sound.SoundId = soundId;
  sound.Volume = volume;
  sound.PlaybackSpeed = pitchMin + math.random() * (pitchMax - pitchMin);
  sound.RollOffMaxDistance = 260;
  sound.Parent = parent;
  sound.Play();
  Debris.AddItem(sound, 4);
}

function spawnDetonationShow(position: Vector3, palette: FireworkPalette, power: number) {
  const scale = math.clamp(power, 0.75, 2.5);
  const anchor = makeAnchor(position, 5.5);

  // Layered aerial acoustics (classic Roblox launch/boom IDs; swap if your place uses custom SFX)
  playSound(anchor, "rbxassetid://12222084", 1.2, 0.78, 0.95);

  // 1. White-hot core flash
  const coreFlash = new Instance("Part");
  coreFlash.Shape = Enum.PartType.Ball;
  coreFlash.Material = Enum.Material.Neon;
  coreFlash.Color = palette.core;
  coreFlash.Anchored = true;
  coreFlash.CanCollide = false;
  coreFlash.CanQuery = false;
  coreFlash.Transparency = 0;
  coreFlash.Size = new Vector3(3, 3, 3).mul(scale);
  coreFlash.Position = position;
  coreFlash.Parent = Workspace;
  TweenService.Create(
    coreFlash,
    new TweenInfo(0.32, Enum.EasingStyle.Exponential, Enum.EasingDirection.Out),
    { Size: new Vector3(38, 38, 38).mul(scale), Transparency: 1 },
  ).Play();
  Debris.AddItem(coreFlash, 0.45);

  // 2. Expanding shockwave rings (horizontal + tilted)
  spawnShockwaveRing(position, palette.primary, 54 * scale, 0.65);
  task.delay(0.08, () => {
    if (anchor.Parent) {
      spawnShockwaveRing(position, palette.secondary, 78 * scale, 0.95);
    }
  });

  // 3. Primary peony burst (huge high-velocity starfield)
  const peony = new Instance("ParticleEmitter");
  peony.Color = new ColorSequence([
    new ColorSequenceKeypoint(0, palette.core),
    new ColorSequenceKeypoint(0.22, palette.primary),
    new ColorSequenceKeypoint(1, palette.secondary),
  ]);
  peony.LightEmission = 1;
  peony.LightInfluence = 0;
  peony.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, 1.8 * scale),
    new NumberSequenceKeypoint(0.4, 1.1 * scale),
    new NumberSequenceKeypoint(1, 0),
  ]);
  peony.Lifetime = new NumberRange(1.3, 2.4);
  peony.Speed = new NumberRange(45 * scale, 115 * scale);
  peony.SpreadAngle = new Vector2(180, 180);
  peony.Drag = 3.2;
  peony.Acceleration = new Vector3(0, -28, 0);
  peony.Rate = 0;
  peony.Parent = anchor;
  peony.Emit(math.floor(260 * scale));

  // 4. Willow / glitter streamers that droop gracefully
  const willow = new Instance("ParticleEmitter");
  willow.Color = new ColorSequence(palette.secondary, palette.core);
  willow.LightEmission = 0.95;
  willow.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, 0.9 * scale),
    new NumberSequenceKeypoint(1, 0),
  ]);
  willow.Lifetime = new NumberRange(2.0, 3.6);
  willow.Speed = new NumberRange(22 * scale, 65 * scale);
  willow.SpreadAngle = new Vector2(180, 180);
  willow.Drag = 2.1;
  willow.Acceleration = new Vector3(0, -42, 0);
  willow.Rate = 0;
  willow.Parent = anchor;
  willow.Emit(math.floor(180 * scale));

  // 5. Micro crackle / strobe dust
  const crackle = new Instance("ParticleEmitter");
  crackle.Color = new ColorSequence(palette.core, palette.primary);
  crackle.LightEmission = 1;
  crackle.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, 0.55 * scale),
    new NumberSequenceKeypoint(0.5, 0.25 * scale),
    new NumberSequenceKeypoint(1, 0),
  ]);
  crackle.Lifetime = new NumberRange(0.5, 1.3);
  crackle.Speed = new NumberRange(12, 85 * scale);
  crackle.SpreadAngle = new Vector2(180, 180);
  crackle.Drag = 4.5;
  crackle.Rate = 0;
  crackle.Parent = anchor;
  crackle.Emit(math.floor(220 * scale));

  // 6. Delayed secondary sub-bursts (crown of mini-shells)
  const subCount = math.clamp(math.floor(4 * scale), 3, 8);
  for (let i = 0; i < subCount; i++) {
    const angle = (i / subCount) * math.pi * 2;
    const offset = new Vector3(math.cos(angle) * 18 * scale, 6 * scale, math.sin(angle) * 18 * scale);
    task.delay(0.32 + i * 0.06, () => {
      if (!anchor.Parent) return;
      const subPos = position.add(offset);
      const subAnchor = makeAnchor(subPos, 2.5);
      spawnShockwaveRing(subPos, palette.secondary, 24 * scale, 0.45);

      const subEmitter = new Instance("ParticleEmitter");
      subEmitter.Color = new ColorSequence(palette.core, palette.primary);
      subEmitter.LightEmission = 1;
      subEmitter.Size = new NumberSequence([
        new NumberSequenceKeypoint(0, 1.1 * scale),
        new NumberSequenceKeypoint(1, 0),
      ]);
      subEmitter.Lifetime = new NumberRange(0.7, 1.3);
      subEmitter.Speed = new NumberRange(24 * scale, 52 * scale);
      subEmitter.SpreadAngle = new Vector2(180, 180);
      subEmitter.Drag = 3.5;
      subEmitter.Acceleration = new Vector3(0, -24, 0);
      subEmitter.Rate = 0;
      subEmitter.Parent = subAnchor;
      subEmitter.Emit(math.floor(75 * scale));
    });
  }

  // Non-damaging shockwave visual
  const explosion = new Instance("Explosion");
  explosion.Position = position;
  explosion.BlastRadius = 0;
  explosion.BlastPressure = 0;
  explosion.Parent = Workspace;
}

function launchFirework(
  target: Player,
  palette: FireworkPalette,
  height: number,
  power: number,
  killOnBoom: boolean,
) {
  const character = target.Character;
  if (!character) return;

  const root = character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
  const humanoid = character.FindFirstChildOfClass("Humanoid");
  if (!root || !humanoid) return;

  if (root.FindFirstChild("FireworkTrail")) return;

  const topAtt = new Instance("Attachment");
  topAtt.Position = new Vector3(0, 1.4, 0);
  topAtt.Parent = root;

  const bottomAtt = new Instance("Attachment");
  bottomAtt.Position = new Vector3(0, -1.4, 0);
  bottomAtt.Parent = root;

  const trail = new Instance("Trail");
  trail.Name = "FireworkTrail";
  trail.Attachment0 = topAtt;
  trail.Attachment1 = bottomAtt;
  trail.Lifetime = 1.15;
  trail.Color = new ColorSequence([
    new ColorSequenceKeypoint(0, palette.core),
    new ColorSequenceKeypoint(0.45, palette.primary),
    new ColorSequenceKeypoint(1, palette.secondary),
  ]);
  trail.LightEmission = 1;
  trail.WidthScale = new NumberSequence([
    new NumberSequenceKeypoint(0, 1.6 * math.clamp(power, 0.8, 2)),
    new NumberSequenceKeypoint(1, 0),
  ]);
  trail.Parent = root;

  const ascentSparks = new Instance("ParticleEmitter");
  ascentSparks.Color = new ColorSequence(palette.primary, palette.core);
  ascentSparks.LightEmission = 1;
  ascentSparks.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, 0.9 * power),
    new NumberSequenceKeypoint(1, 0),
  ]);
  ascentSparks.Lifetime = new NumberRange(0.35, 0.75);
  ascentSparks.Rate = math.floor(140 * math.clamp(power, 0.8, 2.2));
  ascentSparks.Speed = new NumberRange(6, 20);
  ascentSparks.SpreadAngle = new Vector2(180, 180);
  ascentSparks.Parent = root;

  const light = new Instance("PointLight");
  light.Color = palette.primary;
  light.Brightness = 6;
  light.Range = 28;
  light.Parent = root;

  // Brief neon rim highlight on the player's parts during ascent
  const highlights: Highlight[] = [];
  const highlight = new Instance("Highlight");
  highlight.FillColor = palette.primary;
  highlight.OutlineColor = palette.core;
  highlight.FillTransparency = 0.45;
  highlight.OutlineTransparency = 0;
  highlight.Parent = character;
  highlights.push(highlight);

  playSound(root, "rbxassetid://12222084", 0.75, 1.35, 1.6);

  const prevPlatformStand = humanoid.PlatformStand;
  humanoid.PlatformStand = true;

  const bv = new Instance("BodyVelocity");
  bv.MaxForce = new Vector3(1e5, 1e5, 1e5);
  bv.Velocity = new Vector3(0, math.clamp(height * 1.55, 85, 240), 0);
  bv.Parent = root;

  const bav = new Instance("BodyAngularVelocity");
  bav.MaxTorque = new Vector3(1e5, 1e5, 1e5);
  bav.AngularVelocity = new Vector3(4, 28, -3);
  bav.Parent = root;

  const flightTime = math.clamp(height / bv.Velocity.Y, 0.55, 2.6);

  task.delay(flightTime, () => {
    const boomPos = root.Parent ? root.Position : character.GetPivot().Position;

    bv.Destroy();
    bav.Destroy();
    ascentSparks.Enabled = false;
    trail.Enabled = false;
    light.Destroy();
    for (const h of highlights) h.Destroy();

    spawnDetonationShow(boomPos, palette, power);

    Debris.AddItem(topAtt, 1.2);
    Debris.AddItem(bottomAtt, 1.2);
    Debris.AddItem(trail, 1.2);
    Debris.AddItem(ascentSparks, 1.2);

    if (humanoid.Parent) {
      humanoid.PlatformStand = prevPlatformStand;
      if (killOnBoom) {
        humanoid.Health = 0;
      }
    }
  });
}

export const fireworkCommand: AdminCommandModule = {
  spec: {
    id: "firework",
    name: "Firework",
    permission: "admin",
    danger: true,
    description: "Launch player(s) on a glowing ascent into a multi-stage firework show",
    options: {
      who: { type: "players", label: "Target Players", choices: [], required: true },
      color: {
        type: "enum",
        label: "Palette",
        choices: ["gold", "red", "blue", "green", "purple", "pink"],
        defaultValue: "gold",
      },
      height: {
        type: "number",
        label: "Launch Height (studs)",
        defaultValue: 120,
      },
      power: {
        type: "number",
        label: "Burst Power (0.75–2.5)",
        defaultValue: 1.6,
      },
      kill: {
        type: "boolean",
        label: "Kill on Detonate",
        defaultValue: true,
      },
    },
  },
  execute: ({ executor, args, log }) => {
    const targets = resolveTargetPlayers(args.who, executor);
    if (targets.size() === 0) {
      log("No valid target players found for Firework.", "warn");
      return;
    }

    const paletteKey = tostring(args.color ?? "gold").lower();
    const palette = PALETTES[paletteKey] ?? PALETTES.gold;

    const rawHeight = tonumber(args.height);
    const height = rawHeight !== undefined ? math.clamp(rawHeight, 30, 350) : 120;

    const rawPower = tonumber(args.power);
    const power = rawPower !== undefined ? math.clamp(rawPower, 0.75, 2.5) : 1.6;

    const killOnBoom = args.kill !== false;

    for (const target of targets) {
      launchFirework(target, palette, height, power, killOnBoom);
    }

    log(
      `Launched ${targets.map((p) => p.Name).join(", ")} (${paletteKey}, power ${power})!`,
      "success",
    );
  },
};
