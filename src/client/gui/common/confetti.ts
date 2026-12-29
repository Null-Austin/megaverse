import { Debris, TweenService } from "@rbxts/services";

// uses the new 2d particle emitters. if a client doesn't have them yet it falls
// back to tossing little frames around

// drop a plain white image id in here if the default particle looks off
const TEXTURE = "";

const COLORS = [
  Color3.fromRGB(255, 80, 80),
  Color3.fromRGB(255, 210, 60),
  Color3.fromRGB(80, 220, 120),
  Color3.fromRGB(70, 170, 255),
  Color3.fromRGB(220, 110, 255),
];

interface Spray {
  at: UDim2;
  size: UDim2;
  count: number;
  speed: [number, number];
  gravity: number;
  life: [number, number];
  halfSize: number;
  anywhere: boolean;
}

function holder(parent: Instance, spray: Spray) {
  const frame = new Instance("Frame");
  frame.BackgroundTransparency = 1;
  frame.AnchorPoint = new Vector2(0.5, 0.5);
  frame.Position = spray.at;
  frame.Size = spray.size;
  frame.ZIndex = 20;
  frame.Parent = parent;
  Debris.AddItem(frame, spray.life[1] + 1);
  return frame;
}

function withEmitters(frame: Frame, spray: Spray) {
  for (const color of COLORS) {
    const emitter = new Instance("ParticleEmitter2D");
    emitter.Enabled = false;
    emitter.Color = new ColorSequence(color);
    emitter.Size = new NumberSequence(spray.halfSize);
    emitter.Lifetime = new NumberRange(spray.life[0], spray.life[1]);
    emitter.Speed = new NumberRange(spray.speed[0], spray.speed[1]);
    emitter.SpreadAngle = 360;
    emitter.Acceleration = new Vector2(0, spray.gravity);
    emitter.Drag = 0.8;
    emitter.Rotation = new NumberRange(0, 360);
    emitter.RotSpeed = new NumberRange(-280, 280);
    emitter.EmissionMode = spray.anywhere ? Enum.ParticleEmitter2DEmissionMode.BoundingBox : Enum.ParticleEmitter2DEmissionMode.Point;
    emitter.Transparency = new NumberSequence([
      new NumberSequenceKeypoint(0, 0),
      new NumberSequenceKeypoint(0.75, 0),
      new NumberSequenceKeypoint(1, 1),
    ]);
    if (TEXTURE !== "") emitter.TextureContent = Content.fromUri(TEXTURE);
    emitter.Parent = frame;
    // give it a frame to exist before emitting
    task.defer(() => emitter.Emit(math.ceil(spray.count / COLORS.size())));
  }
}

function withFrames(frame: Frame, spray: Spray) {
  const area = frame.AbsoluteSize;
  for (let i = 0; i < math.min(spray.count, 60); i++) {
    const bit = new Instance("Frame");
    bit.BorderSizePixel = 0;
    bit.BackgroundColor3 = COLORS[i % COLORS.size()];
    bit.Size = UDim2.fromOffset(spray.halfSize * 2, spray.halfSize);
    bit.AnchorPoint = new Vector2(0.5, 0.5);
    bit.Position = spray.anywhere
      ? UDim2.fromOffset(math.random(0, math.max(1, math.floor(area.X))), math.random(0, math.max(1, math.floor(area.Y))))
      : UDim2.fromScale(0.5, 0.5);
    bit.ZIndex = 20;
    bit.Parent = frame;
    const life = spray.life[0] + math.random() * (spray.life[1] - spray.life[0]);
    TweenService.Create(bit, new TweenInfo(life, Enum.EasingStyle.Sine, Enum.EasingDirection.In), {
      Position: bit.Position.add(UDim2.fromOffset(math.random(-160, 160), math.random(60, 420))),
      Rotation: math.random(-540, 540),
      BackgroundTransparency: 1,
    }).Play();
  }
}

function spray(parent: Instance, options: Spray) {
  const frame = holder(parent, options);
  const [ok] = pcall(() => withEmitters(frame, options));
  if (!ok) withFrames(frame, options);
}

// the big one for winning: two pops from the sides then some rain
export function celebrate(parent: Instance) {
  const pop = { size: UDim2.fromOffset(4, 4), count: 90, speed: [180, 520] as [number, number], gravity: 420, life: [1.6, 2.8] as [number, number], halfSize: 6, anywhere: false };
  spray(parent, { ...pop, at: UDim2.fromScale(0.18, 0.62) });
  spray(parent, { ...pop, at: UDim2.fromScale(0.82, 0.62) });
  task.delay(0.35, () => {
    if (!parent.IsDescendantOf(game)) return;
    spray(parent, {
      at: UDim2.fromScale(0.5, 0.02),
      size: UDim2.fromScale(1, 0.05),
      count: 120,
      speed: [10, 70],
      gravity: 170,
      life: [2.8, 4],
      halfSize: 5,
      anywhere: true,
    });
  });
}

// little puff on a button or a token board
export function sparkle(parent: Instance) {
  spray(parent, {
    at: UDim2.fromScale(0.5, 0.5),
    size: UDim2.fromOffset(4, 4),
    count: 30,
    speed: [90, 240],
    gravity: 160,
    life: [0.4, 0.9],
    halfSize: 4,
    anywhere: false,
  });
}
