import React, { useEffect, useRef, useState } from "@rbxts/react";
import { TweenService } from "@rbxts/services";
import { getEffectRemote } from "shared/game/net";
import { SETTINGS } from "shared/game/settings";
import { celebrate } from "../common/confetti";
import { FONT_DISPLAY, FONT_HAND, GOLD, GREEN, PUTTY, RED, TWEEN_POP, WHITE } from "../common/theme";
import { Stage } from "../common/stage";
import { LongHex, Token } from "../common/token";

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
      <Stage>
        {result && (
          <frame ref={cardRef} AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.46)}
            Size={UDim2.fromOffset(560, 290)} BackgroundTransparency={1}>
            <LongHex width={540} height={70} anchor={new Vector2(0.5, 0)} position={UDim2.fromScale(0.5, 0)} edge={accent}>
              <textlabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Font={FONT_DISPLAY} Text={result.headline.upper()}
                TextSize={result.headline.size() > 22 ? 30 : 42} TextColor3={accent} />
            </LongHex>
            {/* win and the token goes mega (white), lose and it goes red */}
            <Token width={176} accent={result.won ? WHITE : RED} anchor={new Vector2(0.5, 0)} position={new UDim2(0.5, 0, 0, 86)}>
              <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(0, 40)} Size={new UDim2(1, 0, 0, 56)} Font={FONT_DISPLAY}
                Text={`+${result.points}`} TextSize={52} TextColor3={GOLD} />
              <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(0, 94)} Size={new UDim2(1, 0, 0, 20)} Font={FONT_DISPLAY}
                Text="Blots" TextSize={18} TextColor3={PUTTY} />
            </Token>
            <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(0, 248)} Size={new UDim2(1, 0, 0, 28)} Font={FONT_HAND}
              Text={result.gained > 0 ? `malice ${result.malice}  (+${result.gained})` : `malice ${result.malice}`} TextSize={26}
              TextColor3={WHITE} TextStrokeTransparency={0.3} />
          </frame>
        )}
      </Stage>
    </screengui>
  );
}
