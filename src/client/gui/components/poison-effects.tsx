import React, { useEffect, useState } from "@rbxts/react";
import { Lighting, Players, RunService, TweenService, Workspace } from "@rbxts/services";
import { POISON_ENDS_AT, POISON_STACKS } from "shared/poison";

const POISON_ICON = "rbxassetid://88723290650414";
const OTHER_ICON = "rbxassetid://131014073058771";

/** Seconds left and stack count on the local character (both 0 when healthy). */
function usePoisonState() {
  const [timeLeft, setTimeLeft] = useState(0);
  const [stacks, setStacks] = useState(0);

  useEffect(() => {
    const connection = RunService.Heartbeat.Connect(() => {
      const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass("Humanoid");
      const endsAt = humanoid?.GetAttribute(POISON_ENDS_AT) as number | undefined;
      const active = humanoid !== undefined && humanoid.Health > 0 && endsAt !== undefined;

      setTimeLeft(active ? math.max(0, math.ceil(endsAt! - Workspace.GetServerTimeNow())) : 0);
      setStacks(active ? ((humanoid!.GetAttribute(POISON_STACKS) as number | undefined) ?? 0) : 0);
    });

    return () => connection.Disconnect();
  }, []);

  return [timeLeft, stacks] as const;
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
  label?: string;
}

function EffectSlot({ image, order, label }: SlotProps) {
  return (
    <imagelabel
      BackgroundTransparency={1}
      BorderSizePixel={0}
      Size={UDim2.fromOffset(50, 50)}
      Image={image}
      LayoutOrder={order}
    >
      {label !== undefined && (
        <textlabel
          AnchorPoint={new Vector2(1, 1)}
          Position={UDim2.fromScale(1, 1)}
          Size={UDim2.fromOffset(60, 18)}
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
  const [timeLeft, stacks] = usePoisonState();
  const poisoned = stacks > 0;
  usePoisonScreenEffect(poisoned);

  // nothing on screen unless you actually have poison
  if (!poisoned) return undefined;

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
          label={stacks > 1 ? `x${stacks} ${timeLeft}s` : `${timeLeft}s`}
        />
      </frame>
    </screengui>
  );
}
