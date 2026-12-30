import React from "@rbxts/react";
import { version } from "shared/version";
import { Stage } from "../common/stage";
import { FONT_BOLD, PUTTY } from "../common/theme";

export function VersionGui() {
  return (
    <screengui key="VersionGui" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={2}>
      <Stage>
        <textlabel AnchorPoint={new Vector2(1, 1)} BackgroundTransparency={1} Position={new UDim2(1, -8, 1, -2)}
          Size={UDim2.fromOffset(100, 16)} Font={FONT_BOLD} Text={`v${version}`} TextColor3={PUTTY} TextSize={13}
          TextStrokeTransparency={0.5} TextXAlignment={Enum.TextXAlignment.Right} />
      </Stage>
    </screengui>
  );
}
