import React from "@rbxts/react";
import { FONT_DISPLAY, playUiSound, WHITE } from "../common/theme";
import { Token } from "../common/token";

export function SmallSelector({ text, callback, position }: { text: string; callback: () => void; position: UDim2 }) {
  return (
    <Token width={100} position={position} anchor={new Vector2(0.5, 0.5)}>
      <textbutton AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.5)} Size={UDim2.fromOffset(64, 56)}
        BackgroundTransparency={1} Font={FONT_DISPLAY} Text={text} TextSize={15} TextWrapped={true} TextColor3={WHITE}
        Event={{ Activated: () => { playUiSound("click"); callback(); } }} />
    </Token>
  );
}
