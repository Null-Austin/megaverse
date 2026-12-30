import React, { useState, useEffect, useRef } from "@rbxts/react";
import { Players, TweenService } from "@rbxts/services";
import { Stage } from "../common/stage";
import { BG_VOID, RED, WHITE } from "../common/theme";

export function SprintMeter() {
  const player = Players.LocalPlayer;

  const [percentage, setPercentage] = useState(100);

  const canvasRef = useRef<CanvasGroup>();
  const barRef = useRef<Frame>();

  // Listen for stamina changes from Animate.client.ts
  useEffect(() => {
    const update = () => {
      const value = player.GetAttribute("StaminaPercentage");

      if (typeIs(value, "number")) {
        setPercentage(math.clamp(value, 0, 100));
      }
    };

    update();

    const connection = player
      .GetAttributeChangedSignal("StaminaPercentage")
      .Connect(update);

    return () => connection.Disconnect();
  }, []);

  // Fade the meter in/out
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const tween = TweenService.Create(
      canvas,
      new TweenInfo(
        0.25,
        Enum.EasingStyle.Quad,
        Enum.EasingDirection.Out,
      ),
      {
        GroupTransparency: percentage >= 100 ? 1 : 0,
      },
    );

    tween.Play();

    return () => tween.Cancel();
  }, [percentage]);

  // Animate the stamina bar
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const tween = TweenService.Create(
      bar,
      new TweenInfo(
        0.2,
        Enum.EasingStyle.Quad,
        Enum.EasingDirection.Out,
      ),
      {
        Size: new UDim2(
          percentage / 100,
          0,
          1,
          0,
        ),
      },
    );

    tween.Play();

    return () => tween.Cancel();
  }, [percentage]);

  return (
    <screengui ResetOnSpawn={false} IgnoreGuiInset={true}>
      <Stage>
        {/* sits just above the health bar */}
        <canvasgroup ref={canvasRef} AnchorPoint={new Vector2(0.5, 1)} BackgroundTransparency={1} BorderSizePixel={0}
          Position={new UDim2(0.5, 0, 1, -54)} Size={UDim2.fromOffset(260, 12)} GroupTransparency={1}>
          <frame Position={UDim2.fromOffset(0, 3)} Size={new UDim2(1, 0, 0, 6)} BackgroundColor3={BG_VOID} BorderSizePixel={0}>
            <frame ref={barRef} AnchorPoint={new Vector2(0.5, 0)} Position={UDim2.fromScale(0.5, 0)} Size={UDim2.fromScale(1, 1)}
              BackgroundColor3={percentage < 25 ? RED : WHITE} BorderSizePixel={0} />
          </frame>
        </canvasgroup>
      </Stage>
    </screengui>
  );
}
