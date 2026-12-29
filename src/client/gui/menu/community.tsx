import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { COMMENDATION_KINDS, COMMUNITY_PEOPLE, PATCH_NOTES } from "shared/game/community";
import { DONATE_TIERS } from "shared/game/donate";
import { BLUE, BORDER, CARD, CORNER_CTRL, DARK, GOLD, GREEN, GREY, PUTTY, WHITE } from "../common/theme";
import { Button, Label } from "../common/widgets";

type Tab = "notes" | "people" | "respect" | "donate";

function Scroll({ children, position, size }: React.PropsWithChildren<{ position?: UDim2; size: UDim2 }>) {
  return (
    <scrollingframe
      Position={position}
      Size={size}
      BackgroundTransparency={1}
      BorderSizePixel={0}
      ScrollBarThickness={3}
      CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}
    >
      {children}
    </scrollingframe>
  );
}

export function CommunityBoard() {
  const [tab, setTab] = useState<Tab>("notes");
  const [note, setNote] = useState("");
  const me = Players.LocalPlayer;
  const others = Players.GetPlayers().filter((p) => p !== me);

  const sendCommend = (name: string, kind: string) => {
    const r = ReplicatedStorage.FindFirstChild("CommunityRemotes")?.FindFirstChild("Commend") as RemoteEvent | undefined;
    r?.FireServer(name, kind);
    setNote(`Sent to ${name}.`);
  };

  const donate = (tierId: string) => {
    const r = ReplicatedStorage.FindFirstChild("CommunityRemotes")?.FindFirstChild("Donate") as RemoteEvent | undefined;
    r?.FireServer(tierId);
  };

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <frame Size={new UDim2(1, 0, 0, 26)} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
        {(
          [
            ["notes", "Changelog"],
            ["people", "People"],
            ["respect", "Respect"],
            ["donate", "Donate"],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <Button
            key={id}
            text={label}
            size={UDim2.fromOffset(96, 26)}
            color={tab === id ? DARK : CARD}
            borderColor={tab === id ? BLUE : BORDER}
            textColor={tab === id ? WHITE : PUTTY}
            onClick={() => {
              setNote("");
              setTab(id);
            }}
          />
        ))}
      </frame>

      <Scroll key={tab} position={UDim2.fromOffset(0, 34)} size={new UDim2(1, 0, 1, -34)}>
        <uilistlayout Padding={new UDim(0, 6)} />

        {tab === "notes" &&
          PATCH_NOTES.map((patch, idx) => (
            <frame key={patch.version} LayoutOrder={idx} Size={new UDim2(1, -6, 0, 0)} AutomaticSize={Enum.AutomaticSize.Y} BackgroundColor3={CARD} BorderSizePixel={0}>
              <uistroke Color={BORDER} Thickness={1} />
              <uipadding PaddingTop={new UDim(0, 8)} PaddingBottom={new UDim(0, 8)} PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
              <uilistlayout Padding={new UDim(0, 3)} />
              <Label text={`${patch.version}  (${patch.date})`} size={new UDim2(1, 0, 0, 14)} color={GREY} textSize={11} mono />
              <Label text={patch.title} size={new UDim2(1, 0, 0, 18)} textSize={14} />
              {patch.notes.map((line, i) => (
                <Label key={`${patch.version}_${i}`} text={`- ${line}`} size={new UDim2(1, 0, 0, 22)} color={PUTTY} textSize={12} />
              ))}
            </frame>
          ))}

        {tab === "people" &&
          COMMUNITY_PEOPLE.map((person, idx) => (
            <frame key={person.name} LayoutOrder={idx} Size={new UDim2(1, -6, 0, 52)} BackgroundColor3={CARD} BorderSizePixel={0}>
              <uistroke Color={BORDER} Thickness={1} />
              <Label text={`${person.name}  —  ${person.role}`} size={new UDim2(1, -16, 0, 18)} position={UDim2.fromOffset(10, 8)} color={GOLD} textSize={13} />
              <Label text={person.note} size={new UDim2(1, -16, 0, 18)} position={UDim2.fromOffset(10, 26)} color={PUTTY} textSize={12} />
            </frame>
          ))}

        {tab === "respect" && (
          <>
            {note.size() > 0 && <Label text={note} size={new UDim2(1, -6, 0, 18)} color={GREEN} textSize={11} mono />}
            {others.size() === 0 && <Label text="No one else here right now." size={new UDim2(1, -6, 0, 22)} color={GREY} textSize={12} />}
            {others.map((p) => (
              <frame key={p.Name} Size={new UDim2(1, -6, 0, 40)} BackgroundColor3={CARD} BorderSizePixel={0}>
                <uistroke Color={BORDER} Thickness={1} />
                <Label text={p.DisplayName} size={new UDim2(0, 180, 1, 0)} position={UDim2.fromOffset(10, 0)} textSize={13} />
                <frame AnchorPoint={new Vector2(1, 0.5)} Position={new UDim2(1, -8, 0.5, 0)} Size={UDim2.fromOffset(290, 24)} BackgroundTransparency={1}>
                  <uilistlayout FillDirection={Enum.FillDirection.Horizontal} HorizontalAlignment={Enum.HorizontalAlignment.Right} Padding={new UDim(0, 4)} />
                  {COMMENDATION_KINDS.map((k) => (
                    <Button key={k.id} text={k.label} size={UDim2.fromOffset(90, 24)} textSize={11} onClick={() => sendCommend(p.Name, k.id)} />
                  ))}
                </frame>
              </frame>
            ))}
          </>
        )}

        {tab === "donate" &&
          DONATE_TIERS.map((tier, idx) => (
            <frame key={tier.id} LayoutOrder={idx} Size={new UDim2(1, -6, 0, 52)} BackgroundColor3={CARD} BorderSizePixel={0}>
              <uistroke Color={BORDER} Thickness={1} />
              <Label text={tier.label} size={new UDim2(0, 220, 0, 18)} position={UDim2.fromOffset(10, 7)} textSize={14} />
              <Label text={tier.note} size={new UDim2(0, 320, 0, 16)} position={UDim2.fromOffset(10, 27)} color={GREY} textSize={11} />
              <Button
                text={`${tier.robux} R$`}
                anchor={new Vector2(1, 0.5)}
                position={new UDim2(1, -10, 0.5, 0)}
                size={UDim2.fromOffset(88, 28)}
                color={DARK}
                borderColor={GOLD}
                textColor={GOLD}
                mono
                onClick={() => donate(tier.id)}
              />
            </frame>
          ))}
      </Scroll>
    </frame>
  );
}
