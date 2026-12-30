import React, { useEffect, useState } from "@rbxts/react";
import { Lighting, Players, RunService, TweenService, Workspace } from "@rbxts/services";
import { EFFECT_CONFIG, EFFECT_IDS, type EffectId } from "./effects/config";

const TICK = 0.5;
const POISON_GREEN = Color3.fromRGB(110, 220, 70);

const endsKey = (id: EffectId) => `EffEnds_${id}`;
const stacksKey = (id: EffectId) => `EffStacks_${id}`;
const powerKey = (id: EffectId) => `EffPower_${id}`;

// ---------------------------------------------------------------- server

const running = new Set<Humanoid>();

function createBubbles(humanoid: Humanoid) {
  const root = humanoid.Parent?.FindFirstChild("HumanoidRootPart");
  if (!root) return undefined;

  const emitter = new Instance("ParticleEmitter");
  emitter.Name = "PoisonBubbles";
  emitter.Color = new ColorSequence(POISON_GREEN);
  emitter.Size = new NumberSequence(0.28, 0);
  emitter.Lifetime = new NumberRange(0.5, 1.1);
  emitter.Speed = new NumberRange(1, 2);
  emitter.SpreadAngle = new Vector2(180, 180);
  emitter.Acceleration = new Vector3(0, 3.5, 0);
  emitter.Rate = 10;
  emitter.Parent = root;
  return emitter;
}

/** Generic server-side effect applier. Supports stacking and refreshes duration. */
export function applyEffect(humanoid: Humanoid, id: EffectId, duration?: number, stacks = 1, power = 5) {
  assert(RunService.IsServer(), "applyEffect must be called on the server");
  if (humanoid.Health <= 0) return;

  const cfg = EFFECT_CONFIG[id];
  const curStacks = (humanoid.GetAttribute(stacksKey(id)) as number | undefined) ?? 0;
  const nextStacks = math.clamp(curStacks + stacks, 1, cfg.maxStacks);
  const secs = duration ?? cfg.defaultDuration;

  humanoid.SetAttribute(endsKey(id), Workspace.GetServerTimeNow() + secs);
  humanoid.SetAttribute(stacksKey(id), nextStacks);
  humanoid.SetAttribute(powerKey(id), power);

  if (id === "poison") {
    // Keep legacy attributes in sync for any older scripts
    humanoid.SetAttribute("PoisonEndsAt", Workspace.GetServerTimeNow() + secs);
    humanoid.SetAttribute("PoisonDps", power * nextStacks);
    startPoisonLoop(humanoid);
  }
}

export function clearEffect(humanoid: Humanoid, id: EffectId) {
  humanoid.SetAttribute(endsKey(id), undefined);
  humanoid.SetAttribute(stacksKey(id), undefined);
  humanoid.SetAttribute(powerKey(id), undefined);
  if (id === "poison") {
    humanoid.SetAttribute("PoisonEndsAt", undefined);
    humanoid.SetAttribute("PoisonDps", undefined);
  }
}

function startPoisonLoop(humanoid: Humanoid) {
  if (running.has(humanoid)) return;
  running.add(humanoid);

  task.spawn(() => {
    const bubbles = createBubbles(humanoid);
    while (humanoid.Parent && humanoid.Health > 0) {
      task.wait(TICK);
      const endsAt = humanoid.GetAttribute(endsKey("poison")) as number | undefined;
      if (endsAt === undefined) break;

      const dps = (humanoid.GetAttribute(powerKey("poison")) as number | undefined) ?? 5;
      const st = (humanoid.GetAttribute(stacksKey("poison")) as number | undefined) ?? 1;
      humanoid.TakeDamage(dps * st * TICK);
      if (Workspace.GetServerTimeNow() >= endsAt) break;
    }
    bubbles?.Destroy();
    clearEffect(humanoid, "poison");
    running.delete(humanoid);
  });
}

/** Legacy wrappers preserved so existing callers keep working. */
export function applyPoison(humanoid: Humanoid, duration = 6, damagePerSecond = 5) {
  applyEffect(humanoid, "poison", duration, 1, damagePerSecond);
}

export function curePoison(humanoid: Humanoid) {
  clearEffect(humanoid, "poison");
}

// ---------------------------------------------------------------- client

interface ActiveEffect {
  id: EffectId;
  timeLeft: number;
  stacks: number;
}

export function useActiveEffects(): ActiveEffect[] {
  const [list, setList] = useState<ActiveEffect[]>([]);

  useEffect(() => {
    let acc = 0;
    const conn = RunService.Heartbeat.Connect((dt) => {
      acc += dt;
      if (acc < 0.15) return;
      acc = 0;

      const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass("Humanoid");
      if (!humanoid || humanoid.Health <= 0) {
        setList([]);
        return;
      }

      const now = Workspace.GetServerTimeNow();
      const out: ActiveEffect[] = [];
      for (const id of EFFECT_IDS) {
        const endsAt = humanoid.GetAttribute(endsKey(id)) as number | undefined;
        if (endsAt !== undefined && endsAt > now) {
          const st = (humanoid.GetAttribute(stacksKey(id)) as number | undefined) ?? 1;
          out.push({ id, timeLeft: math.max(0, math.ceil(endsAt - now)), stacks: st });
        }
      }
      setList(out);
    });
    return () => conn.Disconnect();
  }, []);

  return list;
}

export function usePoisonTimeLeft() {
  const active = useActiveEffects();
  return active.find((e) => e.id === "poison")?.timeLeft ?? 0;
}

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
      { Size: 5 },
    );
    pulse.Play();

    return () => {
      pulse.Cancel();
      const fadeOut = TweenService.Create(tint, fade, { TintColor: new Color3(1, 1, 1), Saturation: 0 });
      fadeOut.Completed.Once(() => tint.Destroy());
      fadeOut.Play();
      blur.Destroy();
    };
  }, [active]);
}

/**
 * Dynamic, stackable effects tray.
 * Zero default/placeholder icons — slots only appear when an effect is active.
 */
export default function EffectsGui({ scale = 1 }: { scale?: number }) {
  const active = useActiveEffects();
  const poisoned = active.some((e) => e.id === "poison");
  usePoisonScreenEffect(poisoned);

  if (active.size() === 0) return <></>;

  return (
    <screengui key="Effects" ResetOnSpawn={false} IgnoreGuiInset={true} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* a row just above the ability tokens, clear of the player cards on the right */}
      <frame
        AnchorPoint={new Vector2(0.5, 1)}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={new UDim2(0.5, 0, 1, -232 * scale)}
        Size={new UDim2(0, 0, 0, 48)}
        AutomaticSize={Enum.AutomaticSize.X}
      >
        <uiscale Scale={scale} />
        <uilistlayout
          FillDirection={Enum.FillDirection.Horizontal}
          HorizontalAlignment={Enum.HorizontalAlignment.Center}
          VerticalAlignment={Enum.VerticalAlignment.Center}
          SortOrder={Enum.SortOrder.LayoutOrder}
          Padding={new UDim(0, 6)}
        />
        {active.map((eff, i) => {
          const cfg = EFFECT_CONFIG[eff.id];
          return (
            <frame key={eff.id} LayoutOrder={i} Size={UDim2.fromOffset(48, 48)} BackgroundColor3={Color3.fromRGB(16, 18, 22)} BackgroundTransparency={0.2} BorderSizePixel={0}>
              <uistroke Color={Color3.fromRGB(...cfg.tint)} Thickness={1} />
              <imagelabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Image={cfg.icon} />
              {eff.stacks > 1 && (
                <textlabel
                  Position={UDim2.fromOffset(2, 1)}
                  Size={UDim2.fromOffset(24, 14)}
                  BackgroundTransparency={1}
                  Font={Enum.Font.RobotoMono}
                  Text={`x${eff.stacks}`}
                  TextColor3={Color3.fromRGB(...cfg.tint)}
                  TextSize={10}
                  TextStrokeTransparency={0}
                  TextXAlignment={Enum.TextXAlignment.Left}
                />
              )}
              <textlabel
                AnchorPoint={new Vector2(1, 1)}
                Position={new UDim2(1, -2, 1, -1)}
                Size={UDim2.fromOffset(30, 14)}
                BackgroundTransparency={1}
                Font={Enum.Font.RobotoMono}
                Text={`${eff.timeLeft}s`}
                TextColor3={new Color3(1, 1, 1)}
                TextSize={11}
                TextStrokeTransparency={0}
                TextXAlignment={Enum.TextXAlignment.Right}
              />
            </frame>
          );
        })}
      </frame>
    </screengui>
  );
}
