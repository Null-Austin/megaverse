import React, { useState, useEffect, useRef } from "@rbxts/react";
import { Players, TweenService } from "@rbxts/services";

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
    <screengui
      ResetOnSpawn={false}
      IgnoreGuiInset={true}
    >
      <canvasgroup
        ref={canvasRef}
        AnchorPoint={new Vector2(0.5, 1)}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={new UDim2(0.5, 0, 0.8854, 0)}
        Size={new UDim2(0, 316, 0, 22)}
        GroupTransparency={1}
      >
        <textlabel
          AnchorPoint={new Vector2(0.5, 1)}
          BackgroundTransparency={1}
          BorderSizePixel={0}
          Position={new UDim2(0.5, 0, 0.75, 0)}
          Size={new UDim2(0, 200, 0, 17)}
          Font={Enum.Font.BuilderSans}
          Text={`${math.floor(percentage)}%`}
          TextColor3={Color3.fromRGB(255, 255, 255)}
          TextSize={14}
        />

        <frame
          AnchorPoint={new Vector2(0.5, 1)}
          BackgroundColor3={Color3.fromRGB(69, 69, 69)}
          BackgroundTransparency={1}
          BorderSizePixel={0}
          Position={new UDim2(0.5, 0, 1, 0)}
          Size={new UDim2(0, 316, 0, 5)}
        >
          <uicorner />

          <frame
            ref={barRef}
            AnchorPoint={new Vector2(0.5, 0.5)}
            BackgroundColor3={Color3.fromRGB(255, 255, 255)}
            BorderSizePixel={0}
            Position={new UDim2(0.5, 0, 0.5, 0)}
            Size={new UDim2(1, 0, 1, 0)}
          >
            <uicorner />
          </frame>
        </frame>
      </canvasgroup>
    </screengui>
  );
}
