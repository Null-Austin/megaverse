import { Players, Workspace } from "@rbxts/services";

/**
 * Client-side SkinFx particle renderer.
 * Reads the `SkinFx` attribute placed on characters by `cosmetic-applier.ts`
 * and attaches lightweight, authored ParticleEmitters matched to each skin's vibe.
 */

interface FxPreset {
  color: Color3;
  rate: number;
  size: number;
  lifetime: NumberRange;
  speed: NumberRange;
  spread: Vector2;
  accel: Vector3;
  transparency: number;
  lightEmission: number;
  limb: string;
}

const PRESETS: Record<string, FxPreset> = {
  crt_static: {
    color: Color3.fromRGB(92, 134, 255),
    rate: 12,
    size: 0.22,
    lifetime: new NumberRange(0.2, 0.45),
    speed: new NumberRange(1, 2.5),
    spread: new Vector2(180, 180),
    accel: new Vector3(0, 1, 0),
    transparency: 0.25,
    lightEmission: 0.8,
    limb: "Head",
  },
  aero_bubbles: {
    color: Color3.fromRGB(160, 240, 220),
    rate: 6,
    size: 0.32,
    lifetime: new NumberRange(0.9, 1.5),
    speed: new NumberRange(0.6, 1.6),
    spread: new Vector2(45, 45),
    accel: new Vector3(0, 2.2, 0),
    transparency: 0.4,
    lightEmission: 0.45,
    limb: "UpperTorso",
  },
  scanlines: {
    color: Color3.fromRGB(130, 255, 120),
    rate: 10,
    size: 0.2,
    lifetime: new NumberRange(0.35, 0.7),
    speed: new NumberRange(0.5, 1.5),
    spread: new Vector2(90, 90),
    accel: new Vector3(0, -1.5, 0),
    transparency: 0.3,
    lightEmission: 0.9,
    limb: "UpperTorso",
  },
  medic_cross: {
    color: Color3.fromRGB(235, 245, 245),
    rate: 4,
    size: 0.24,
    lifetime: new NumberRange(0.6, 1.0),
    speed: new NumberRange(0.4, 1.0),
    spread: new Vector2(35, 35),
    accel: new Vector3(0, 1.2, 0),
    transparency: 0.35,
    lightEmission: 0.2,
    limb: "UpperTorso",
  },
  scout_dust: {
    color: Color3.fromRGB(204, 130, 96),
    rate: 8,
    size: 0.35,
    lifetime: new NumberRange(0.25, 0.55),
    speed: new NumberRange(0.5, 1.5),
    spread: new Vector2(60, 60),
    accel: new Vector3(0, 0.8, 0),
    transparency: 0.55,
    lightEmission: 0,
    limb: "HumanoidRootPart",
  },
  retro_grid: {
    color: Color3.fromRGB(255, 214, 70),
    rate: 7,
    size: 0.2,
    lifetime: new NumberRange(0.3, 0.65),
    speed: new NumberRange(0.8, 1.8),
    spread: new Vector2(120, 120),
    accel: new Vector3(0, 0.5, 0),
    transparency: 0.25,
    lightEmission: 0.6,
    limb: "Head",
  },
};

const activeEmitters = new Map<Model, ParticleEmitter>();

function clearFx(character: Model) {
  const existing = activeEmitters.get(character);
  if (existing) {
    existing.Destroy();
    activeEmitters.delete(character);
  }
}

function attachFx(character: Model) {
  clearFx(character);
  const tag = character.GetAttribute("SkinFx");
  if (!typeIs(tag, "string")) return;

  const preset = PRESETS[tag];
  if (!preset) return;

  const r6Alt = preset.limb === "UpperTorso" || preset.limb === "LowerTorso" ? "Torso" : undefined;
  const target = (
    character.FindFirstChild(preset.limb) ??
    (r6Alt ? character.FindFirstChild(r6Alt) : undefined) ??
    character.FindFirstChild("HumanoidRootPart")
  ) as BasePart | undefined;
  if (!target) return;

  const emitter = new Instance("ParticleEmitter");
  emitter.Name = `SkinFx_${tag}`;
  emitter.Color = new ColorSequence(preset.color);
  emitter.Rate = preset.rate;
  emitter.Size = new NumberSequence([
    new NumberSequenceKeypoint(0, preset.size),
    new NumberSequenceKeypoint(1, 0),
  ]);
  emitter.Transparency = new NumberSequence([
    new NumberSequenceKeypoint(0, preset.transparency),
    new NumberSequenceKeypoint(1, 1),
  ]);
  emitter.Lifetime = preset.lifetime;
  emitter.Speed = preset.speed;
  emitter.SpreadAngle = preset.spread;
  emitter.Acceleration = preset.accel;
  emitter.LightEmission = preset.lightEmission;
  emitter.Parent = target;

  activeEmitters.set(character, emitter);
}

function watchCharacter(character: Model) {
  attachFx(character);
  const c1 = character.GetAttributeChangedSignal("SkinFx").Connect(() => attachFx(character));
  const c2 = character.AncestryChanged.Connect((_, parent) => {
    if (!parent) {
      clearFx(character);
      c1.Disconnect();
      c2.Disconnect();
    }
  });
}

function watchPlayer(player: Player) {
  if (player.Character) watchCharacter(player.Character);
  player.CharacterAdded.Connect((char) => {
    task.defer(() => watchCharacter(char));
  });
}

Players.PlayerAdded.Connect(watchPlayer);
for (const p of Players.GetPlayers()) watchPlayer(p);

// Also catch non-player rigs placed directly in Workspace (if testing SkinFx live)
Workspace.ChildAdded.Connect((child) => {
  if (child.IsA("Model") && child.GetAttribute("SkinFx") !== undefined && !Players.GetPlayerFromCharacter(child)) {
    watchCharacter(child);
  }
});
