import React from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { OPTIONS, optionValue, type OptionDef } from "shared/game/options";
import { BLUE, CARD, DARK, GOLD, GREY } from "../common/theme";
import { Button, Label } from "../common/widgets";

const player = Players.LocalPlayer;

function set(id: string, value: number) {
  (ReplicatedStorage.WaitForChild("Profile") as RemoteEvent).FireServer("setting", id, value);
}

function Row({ option, order }: { option: OptionDef; order: number }) {
  const value = optionValue(player, option.id);
  const step = (by: number) => set(option.id, math.clamp(math.round((value + by) * 10) / 10, 0, 1));

  return (
    <frame LayoutOrder={order} Size={new UDim2(1, -8, 0, option.info !== undefined ? 58 : 44)} BackgroundColor3={CARD} BorderSizePixel={0}>
      <uicorner CornerRadius={new UDim(0, 6)} />
      <Label text={option.label} size={new UDim2(1, -220, 0, 44)} position={UDim2.fromOffset(12, 0)} textSize={15} />
      {option.info !== undefined && <Label text={option.info} size={new UDim2(1, -220, 0, 20)} position={UDim2.fromOffset(12, 32)} textSize={11} color={GREY} />}
      {option.type === "toggle" ? (
        <Button text={value > 0 ? "ON" : "OFF"} size={UDim2.fromOffset(80, 30)} anchor={new Vector2(1, 0)} position={new UDim2(1, -12, 0, 7)}
          color={value > 0 ? BLUE : DARK} onClick={() => set(option.id, value > 0 ? 0 : 1)} />
      ) : (
        <frame AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -12, 0, 7)} Size={UDim2.fromOffset(190, 30)} BackgroundTransparency={1}>
          <Button text="-" size={UDim2.fromOffset(30, 30)} color={DARK} onClick={() => step(-0.1)} />
          <frame Position={UDim2.fromOffset(38, 11)} Size={UDim2.fromOffset(114, 8)} BackgroundColor3={DARK} BorderSizePixel={0}>
            <frame Size={UDim2.fromScale(value, 1)} BackgroundColor3={BLUE} BorderSizePixel={0} />
          </frame>
          <Button text="+" size={UDim2.fromOffset(30, 30)} position={UDim2.fromOffset(160, 0)} color={DARK} onClick={() => step(0.1)} />
        </frame>
      )}
    </frame>
  );
}

// built from shared/game/options, one header per group
export function SettingsPage() {
  const rows: React.Element[] = [];
  let group = "";
  let order = 0;
  for (const option of OPTIONS) {
    if (option.group !== group) {
      group = option.group;
      rows.push(<Label key={`g${group}`} order={order++} text={group} size={new UDim2(1, 0, 0, 24)} color={GOLD} textSize={15} />);
    }
    rows.push(<Row key={option.id} order={order++} option={option} />);
  }

  return (
    <scrollingframe Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={4} CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}>
      <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {rows}
    </scrollingframe>
  );
}
