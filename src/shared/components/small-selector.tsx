
import React from "@rbxts/react";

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
      BackgroundColor3={new Color3(0, 0, 0)}
      BackgroundTransparency={0.44}
      TextColor3={Color3.fromRGB(255, 255, 255)}
      TextScaled={true}
      Font={Enum.Font.GothamMedium}
      Event={{
        Activated: callback,
      }}
    >
      <uicorner CornerRadius={new UDim(0, 40)} />
      <uiaspectratioconstraint
        AspectRatio={1}
        DominantAxis={Enum.DominantAxis.Height}
      />
    </textbutton>
  );
}
