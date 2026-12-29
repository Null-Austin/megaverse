import React, { useMemo, useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { OPTIONS, optionValue, type OptionDef } from "shared/game/options";
import { BLUE, GREY, PUTTY, WHITE } from "../common/theme";
import { Label, Panel, ScrollList, SliderBar, TabBar, ToggleSwitch } from "../common/widgets";

const player = Players.LocalPlayer;

function set(id: string, value: number) {
  (ReplicatedStorage.WaitForChild("Profile") as RemoteEvent).FireServer("setting", id, value);
}

function SettingRow({ option, order }: { option: OptionDef; order: number }) {
  const value = optionValue(player, option.id);
  const step = (by: number) => set(option.id, math.clamp(math.round((value + by) * 10) / 10, 0, 1));
  const hasInfo = option.info !== undefined;

  return (
    <Panel order={order} size={new UDim2(1, -6, 0, hasInfo ? 56 : 44)} padding={0}>
      <Label
        text={option.label}
        size={new UDim2(1, -240, 0, hasInfo ? 22 : 44)}
        position={UDim2.fromOffset(12, hasInfo ? 8 : 0)}
        textSize={13}
        color={WHITE}
      />
      {hasInfo && (
        <Label
          text={option.info!}
          size={new UDim2(1, -240, 0, 18)}
          position={UDim2.fromOffset(12, 30)}
          textSize={10}
          color={GREY}
          body
        />
      )}

      {option.type === "toggle" ? (
        <frame
          AnchorPoint={new Vector2(1, 0.5)}
          Position={new UDim2(1, -12, 0.5, 0)}
          Size={UDim2.fromOffset(92, 24)}
          BackgroundTransparency={1}
        >
          <Label
            text={value > 0 ? "ON" : "OFF"}
            size={UDim2.fromOffset(38, 24)}
            textSize={10}
            color={value > 0 ? BLUE : PUTTY}
            mono
            right
          />
          <ToggleSwitch
            on={value > 0}
            accent={BLUE}
            anchor={new Vector2(1, 0.5)}
            position={new UDim2(1, 0, 0.5, 0)}
            onToggle={() => set(option.id, value > 0 ? 0 : 1)}
          />
        </frame>
      ) : (
        <SliderBar
          value={value}
          accent={BLUE}
          anchor={new Vector2(1, 0.5)}
          position={new UDim2(1, -12, 0.5, 0)}
          onStep={step}
        />
      )}
    </Panel>
  );
}

// Valley Prison-inspired categorized settings tabs driven dynamically from shared/game/options
export function SettingsPage() {
  const groups = useMemo(() => {
    const list: string[] = [];
    for (const opt of OPTIONS) {
      if (!list.includes(opt.group)) list.push(opt.group);
    }
    return list;
  }, []);

  const [tab, setTab] = useState(groups[0] ?? "General");
  const visible = OPTIONS.filter((o) => o.group === tab);

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <TabBar
        tabs={groups.map((g) => ({ id: g, label: g, accent: BLUE }))}
        current={tab}
        onSelect={setTab}
        tabWidth={math.clamp(math.floor(620 / math.max(1, groups.size())) - 6, 92, 132)}
      />

      <ScrollList position={UDim2.fromOffset(0, 40)} size={new UDim2(1, 0, 1, -40)}>
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {visible.map((option, i) => (
          <SettingRow key={option.id} order={i} option={option} />
        ))}
      </ScrollList>
    </frame>
  );
}
