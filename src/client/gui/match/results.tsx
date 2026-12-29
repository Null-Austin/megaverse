import React, { useEffect, useRef, useState } from "@rbxts/react";
import { TweenService } from "@rbxts/services";
import { getEffectRemote } from "shared/game/net";
import { SETTINGS } from "shared/game/settings";
import { celebrate } from "../common/confetti";
import { BG_BASE, BORDER, CORNER_CTRL, FONT_BLACK, FONT_DISPLAY, FONT_MONO, GOLD, GREEN, PUTTY, RED, TWEEN_POP } from "../common/theme";
import { useScale } from "../components/use-scale";

interface Result {
  headline: string;
  won: boolean;
  points: number;
  malice: number;
  gained: number;
}

export function Results() {
  const [result, setResult] = useState<Result>();
  const layer = useRef<Frame>();
  const cardRef = useRef<Frame>();
  const scale = useScale(760, 500, 0.55, 1.15);

  useEffect(() => {
    let timer: thread | undefined;
    const conn = getEffectRemote().OnClientEvent.Connect((kind: unknown, value: unknown) => {
      if (kind === "party" && layer.current) celebrate(layer.current);
      if (kind !== "results" || !typeIs(value, "table")) return;
      const got = value as Result;
      setResult(got);
      if (got.won && layer.current) celebrate(layer.current);
      if (timer) task.cancel(timer);
      timer = task.delay(SETTINGS.resultsTime - 0.5, () => setResult(undefined));
    });
    return () => conn.Disconnect();
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || !result) return;
    card.Position = UDim2.fromScale(0.5, 0.42);
    TweenService.Create(card, TWEEN_POP, {
      Position: UDim2.fromScale(0.5, 0.46),
    }).Play();
  }, [result]);

  const accent = result?.won ? GREEN : RED;

  return (
    <screengui key="Results" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={20} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <frame ref={layer} Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} ZIndex={5} />
      {result && (
        <frame
          ref={cardRef}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.5, 0.46)}
          Size={UDim2.fromOffset(440, 148)}
          BackgroundTransparency={1}
        >
          <uiscale Scale={scale} />

          {/* MM2-style bold centered headline */}
          <textlabel
            Size={new UDim2(1, 0, 0, 56)}
            BackgroundTransparency={1}
            Font={FONT_BLACK}
            Text={result.headline.upper()}
            TextSize={40}
            TextColor3={accent}
            TextStrokeColor3={Color3.fromRGB(0, 0, 0)}
            TextStrokeTransparency={0.25}
          />

          {/* Clean dark outcome strip underneath */}
          <frame
            AnchorPoint={new Vector2(0.5, 0)}
            Position={new UDim2(0.5, 0, 0, 62)}
            Size={UDim2.fromOffset(338, 56)}
            BackgroundColor3={BG_BASE}
            BackgroundTransparency={0.14}
            BorderSizePixel={0}
          >
            <uicorner CornerRadius={CORNER_CTRL} />
            <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <frame Size={new UDim2(1, 0, 0, 2)} BackgroundColor3={accent} BorderSizePixel={0} />
            <textlabel
              Position={UDim2.fromOffset(18, 12)}
              Size={new UDim2(0.5, -18, 0, 34)}
              BackgroundTransparency={1}
              Font={FONT_DISPLAY}
              Text={`+${result.points} PP`}
              TextSize={24}
              TextColor3={GOLD}
              TextXAlignment={Enum.TextXAlignment.Left}
            />
            <textlabel
              AnchorPoint={new Vector2(1, 0)}
              Position={new UDim2(1, -18, 0, 12)}
              Size={new UDim2(0.5, -18, 0, 34)}
              BackgroundTransparency={1}
              Font={FONT_MONO}
              Text={result.gained > 0 ? `MALICE ${result.malice} (+${result.gained})` : `MALICE ${result.malice}`}
              TextSize={13}
              TextColor3={PUTTY}
              TextXAlignment={Enum.TextXAlignment.Right}
            />
          </frame>
        </frame>
      )}
    </screengui>
  );
}
