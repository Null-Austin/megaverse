import React from "@rbxts/react";
import { Players } from "@rbxts/services";
import { version } from "shared/version";

export function VersionGui() {
  return (
    <screengui
      ResetOnSpawn={false}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
    >
      <textlabel
        AnchorPoint={new Vector2(0.5, 1)}
        BackgroundColor3={Color3.fromRGB(255, 255, 255)}
        BackgroundTransparency={1}
        BorderColor3={Color3.fromRGB(0, 0, 0)}
        BorderSizePixel={0}
        Position={UDim2.fromScale(0.5, 1)}
        Size={new UDim2(0, 75, 0, 15)}
        Font={Enum.Font.SourceSans}
        RichText={true}
        Text={`<b>v${version}</b>`}
        TextColor3={Color3.fromRGB(175, 175, 175)}
        TextSize={14}
      />
    </screengui>
  );
}