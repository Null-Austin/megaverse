import React from "@rbxts/react";
import { BG_HOVER, BG_SURFACE, BLUE, BORDER, FONT_DISPLAY, playUiSound, WHITE } from "../common/theme";

interface SmallSelectorProps {
  text: string;
  callback: () => void;
  position: UDim2;
  size: UDim2;
}

export function SmallSelector({
  text,
  callback,
  position,
  size,
}: SmallSelectorProps) {
  return (
    <textbutton
      Text={text}
      Position={position}
      Size={size}
      BorderSizePixel={0}
      BackgroundColor3={BG_SURFACE}
      BackgroundTransparency={0.08}
      TextColor3={WHITE}
      TextScaled={true}
      Font={FONT_DISPLAY}
      AutoButtonColor={false}
      Event={{
        Activated: () => {
          playUiSound("click");
          callback();
        },
        MouseEnter: (b: TextButton) => {
          b.BackgroundColor3 = BG_HOVER;
          const s = b.FindFirstChildOfClass("UIStroke");
          if (s) s.Color = BLUE;
        },
        MouseLeave: (b: TextButton) => {
          b.BackgroundColor3 = BG_SURFACE;
          const s = b.FindFirstChildOfClass("UIStroke");
          if (s) s.Color = BORDER;
        },
      }}
    >
      <uicorner CornerRadius={new UDim(1, 0)} />
      <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <uiaspectratioconstraint AspectRatio={1} DominantAxis={Enum.DominantAxis.Height} />
    </textbutton>
  );
}
