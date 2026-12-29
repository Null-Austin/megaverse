import React, { useEffect, useRef, useState } from "@rbxts/react";
import { getEffectRemote } from "shared/game/net";
import { SETTINGS } from "shared/game/settings";
import { celebrate } from "../common/confetti";
import { DARK, GOLD, GREY, RED, WHITE } from "../common/theme";
import { Label, PopIn } from "../common/widgets";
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
  const scale = useScale(700, 500, 0.5);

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

  return (
    <screengui key="Results" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={20} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <frame ref={layer} Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} ZIndex={5} />
      {result && (
        <frame AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.45)} Size={UDim2.fromOffset(360, 170)}
          BackgroundColor3={DARK} BackgroundTransparency={0.1} BorderSizePixel={0}>
          <PopIn scale={scale} />
          <uicorner CornerRadius={new UDim(0, 10)} />
          <uistroke Color={result.won ? GOLD : RED} Thickness={3} />
          <Label text={result.won ? "YOU WIN!!" : "you lost"} size={new UDim2(1, 0, 0, 46)} position={UDim2.fromOffset(0, 10)} textSize={38}
            color={result.won ? GOLD : RED} center />
          <Label text={result.headline} size={new UDim2(1, -20, 0, 24)} position={UDim2.fromOffset(10, 60)} textSize={16} color={WHITE} center />
          <Label text={`+${result.points} Player Points`} size={new UDim2(1, 0, 0, 22)} position={UDim2.fromOffset(0, 98)} textSize={18} center />
          <Label text={result.gained > 0 ? `Malice ${result.malice}  (+${result.gained})` : `Malice ${result.malice}`}
            size={new UDim2(1, 0, 0, 22)} position={UDim2.fromOffset(0, 126)} textSize={15} color={GREY} center />
        </frame>
      )}
    </screengui>
  );
}
