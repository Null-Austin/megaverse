import React from "@rbxts/react";
import { version } from "shared/version";
import { FONT_MONO, MUTED } from "../common/theme";

export function VersionGui() {
  return (
    <screengui
      key="VersionGui"
      ResetOnSpawn={false}
      IgnoreGuiInset={true}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
    >
      <textlabel
        AnchorPoint={new Vector2(0.5, 1)}
        BackgroundTransparency={1}
        Position={new UDim2(0.5, 0, 1, -4)}
        Size={new UDim2(0, 88, 0, 14)}
        Font={FONT_MONO}
        Text={`v${version}`}
        TextColor3={MUTED}
        TextSize={10}
      />
    </screengui>
  );
}