import React, { useEffect, useState } from "@rbxts/react";
import { Lighting, Players, RunService, TweenService, Workspace } from "@rbxts/services";

const POISON_ICON = "rbxassetid://88723290650414";
const OTHER_ICON = "rbxassetid://131014073058771";

const ENDS_AT = "PoisonEndsAt";
const DPS = "PoisonDps";
const TICK = 0.5;
const POISON_GREEN = Color3.fromRGB(110, 220, 70);

// ---------------------------------------------------------------- server

const running = new Set<Humanoid>();

function createBubbles(humanoid: Humanoid) {
  const root = humanoid.Parent?.FindFirstChild("HumanoidRootPart");
  if (!root) return undefined;

  const emitter = new Instance("ParticleEmitter");
  emitter.Name = "PoisonBubbles";
  emitter.Color = new ColorSequence(POISON_GREEN);
  emitter.Size = new NumberSequence(0.3, 0);
  emitter.Lifetime = new NumberRange(0.6, 1.2);
  emitter.Speed = new NumberRange(1, 2);
  emitter.SpreadAngle = new Vector2(180, 180);
  emitter.Acceleration = new Vector3(0, 4, 0);
  emitter.Rate = 12;
  emitter.Parent = root;
  return emitter;
}

/** Server only. Poisoning someone already poisoned refreshes the timer. */
export function applyPoison(humanoid: Humanoid, duration = 6, damagePerSecond = 5) {
  assert(RunService.IsServer(), "applyPoison must be called on the server");
  if (humanoid.Health <= 0) return;

  humanoid.SetAttribute(ENDS_AT, Workspace.GetServerTimeNow() + duration);
  humanoid.SetAttribute(DPS, damagePerSecond);

  if (running.has(humanoid)) return;
  running.add(humanoid);

  task.spawn(() => {
    const bubbles = createBubbles(humanoid);

    while (humanoid.Parent && humanoid.Health > 0) {
      task.wait(TICK);

      const endsAt = humanoid.GetAttribute(ENDS_AT) as number | undefined;
      if (endsAt === undefined) break; // cured

      humanoid.TakeDamage((humanoid.GetAttribute(DPS) as number) * TICK);
      if (Workspace.GetServerTimeNow() >= endsAt) break;
    }

    bubbles?.Destroy();
    humanoid.SetAttribute(ENDS_AT, undefined);
    humanoid.SetAttribute(DPS, undefined);
    running.delete(humanoid);
  });
}

/** Server only. */
export function curePoison(humanoid: Humanoid) {
  humanoid.SetAttribute(ENDS_AT, undefined);
}

// ---------------------------------------------------------------- client

/** Whole seconds of poison left on the local character (0 = not poisoned). */
export function usePoisonTimeLeft() {
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    const connection = RunService.Heartbeat.Connect(() => {
      const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass("Humanoid");
      const endsAt = humanoid?.GetAttribute(ENDS_AT) as number | undefined;

      if (!humanoid || humanoid.Health <= 0 || endsAt === undefined) {
        setTimeLeft(0);
      } else {
        setTimeLeft(math.max(0, math.ceil(endsAt - Workspace.GetServerTimeNow())));
      }
    });

    return () => connection.Disconnect();
  }, []);

  return timeLeft;
}

/** Green tint and pulsing blur while active. */
function usePoisonScreenEffect(active: boolean) {
  useEffect(() => {
    if (!active) return;

    const tint = new Instance("ColorCorrectionEffect");
    tint.Name = "PoisonTint";
    tint.Parent = Lighting;

    const blur = new Instance("BlurEffect");
    blur.Name = "PoisonBlur";
    blur.Size = 0;
    blur.Parent = Lighting;

    const fade = new TweenInfo(0.4);
    TweenService.Create(tint, fade, {
      TintColor: Color3.fromRGB(180, 255, 160),
      Saturation: -0.2,
    }).Play();

    const pulse = TweenService.Create(
      blur,
      new TweenInfo(0.9, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true),
      { Size: 6 },
    );
    pulse.Play();

    return () => {
      pulse.Cancel();

      const fadeOut = TweenService.Create(tint, fade, {
        TintColor: new Color3(1, 1, 1),
        Saturation: 0,
      });
      fadeOut.Completed.Once(() => tint.Destroy());
      fadeOut.Play();
      blur.Destroy();
    };
  }, [active]);
}

interface SlotProps {
  image: string;
  order: number;
  dimmed?: boolean;
  label?: string;
}

function EffectSlot({ image, order, dimmed, label }: SlotProps) {
  return (
    <imagelabel
      BackgroundTransparency={1}
      BorderSizePixel={0}
      Size={UDim2.fromOffset(50, 50)}
      Image={image}
      ImageTransparency={dimmed ? 0.6 : 0}
      LayoutOrder={order}
    >
      {label !== undefined && (
        <textlabel
          AnchorPoint={new Vector2(1, 1)}
          Position={UDim2.fromScale(1, 1)}
          Size={UDim2.fromOffset(30, 18)}
          BackgroundTransparency={1}
          Font={Enum.Font.GothamBold}
          Text={label}
          TextColor3={new Color3(1, 1, 1)}
          TextSize={14}
          TextStrokeTransparency={0}
          TextXAlignment={Enum.TextXAlignment.Right}
        />
      )}
    </imagelabel>
  );
}

export default function EffectsGui() {
  const timeLeft = usePoisonTimeLeft();
  const poisoned = timeLeft > 0;
  usePoisonScreenEffect(poisoned);

  return (
    <screengui key="Effects" ResetOnSpawn={false} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <frame
        AnchorPoint={new Vector2(1, 0.5)}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={UDim2.fromScale(1, 0.5)}
        Size={new UDim2(0, 61, 1, 0)}
      >
        <uilistlayout
          HorizontalAlignment={Enum.HorizontalAlignment.Center}
          VerticalAlignment={Enum.VerticalAlignment.Center}
          SortOrder={Enum.SortOrder.LayoutOrder}
          Padding={new UDim(0, 5)}
        />
        <EffectSlot key="Slot1" image={OTHER_ICON} order={1} />
        <EffectSlot key="Slot2" image={OTHER_ICON} order={2} />
        <EffectSlot
          key="Poison"
          image={POISON_ICON}
          order={3}
          dimmed={!poisoned}
          label={poisoned ? `${timeLeft}s` : undefined}
        />
      </frame>
    </screengui>
  );
}