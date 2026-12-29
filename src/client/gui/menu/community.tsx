import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import {
  COMMENDATION_KINDS,
  COMMUNITY_EVENTS,
  COMMUNITY_SPOTLIGHTS,
  PATCH_NOTES,
  TESTING_WING,
  TITLES,
} from "shared/game/community";
import { BLUE, BORDER, CARD, CORNER_CTRL, DARK, GOLD, GREEN, GREY, PUTTY, WHITE } from "../common/theme";
import { Button, Label } from "../common/widgets";

type Tab = "notes" | "events" | "people" | "commend" | "lab";

function Scroll({ children, position, size }: React.PropsWithChildren<{ position?: UDim2; size: UDim2 }>) {
  return (
    <scrollingframe
      Position={position}
      Size={size}
      BackgroundTransparency={1}
      BorderSizePixel={0}
      ScrollBarThickness={3}
      ScrollBarImageColor3={BORDER}
      CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}
    >
      {children}
    </scrollingframe>
  );
}

function Bay({ order, height, accent, children }: React.PropsWithChildren<{ order: number; height?: number; accent?: Color3 }>) {
  return (
    <frame
      LayoutOrder={order}
      Size={height !== undefined ? new UDim2(1, -6, 0, height) : new UDim2(1, -6, 0, 0)}
      AutomaticSize={height === undefined ? Enum.AutomaticSize.Y : Enum.AutomaticSize.None}
      BackgroundColor3={CARD}
      BorderSizePixel={0}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={accent ?? BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <uipadding PaddingTop={new UDim(0, 8)} PaddingBottom={new UDim(0, 8)} PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
      {children}
    </frame>
  );
}

export function CommunityBoard() {
  const [tab, setTab] = useState<Tab>("notes");
  const [statusMsg, setStatusMsg] = useState("");
  const me = Players.LocalPlayer;
  const others = Players.GetPlayers().filter((p) => p !== me);

  const tabs: [Tab, string, Color3][] = [
    ["notes", "Changelog", BLUE],
    ["events", "Events", GOLD],
    ["people", "People", GREEN],
    ["commend", "Respect", BLUE],
    ["lab", "R&D Wing", GOLD],
  ];

  const sendCommend = (targetName: string, kind: string) => {
    const remote = ReplicatedStorage.FindFirstChild("CommunityRemotes")?.FindFirstChild("Commend") as RemoteEvent | undefined;
    if (!remote) return setStatusMsg("Commendations offline in this server.");
    remote.FireServer(targetName, kind);
    setStatusMsg(`Sent ${kind} to ${targetName}.`);
  };

  const requestLab = () => {
    const remote = ReplicatedStorage.FindFirstChild("CommunityRemotes")?.FindFirstChild("JoinLab") as RemoteEvent | undefined;
    if (!remote) return setStatusMsg("R&D Wing service isn't reachable.");
    remote.FireServer();
  };

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <frame Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {tabs.map(([id, label, color], i) => (
          <Button
            key={id}
            order={i}
            text={label}
            size={UDim2.fromOffset(102, 28)}
            color={tab === id ? DARK : CARD}
            borderColor={tab === id ? color : BORDER}
            textColor={tab === id ? color : PUTTY}
            onClick={() => {
              setStatusMsg("");
              setTab(id);
            }}
          />
        ))}
      </frame>

      <Scroll key={tab} position={UDim2.fromOffset(0, 36)} size={new UDim2(1, 0, 1, -36)}>
        <uilistlayout Padding={new UDim(0, 7)} SortOrder={Enum.SortOrder.LayoutOrder} />

        {tab === "notes" &&
          PATCH_NOTES.map((patch, idx) => (
            <Bay key={patch.version} order={idx} accent={patch.isNew ? BLUE : BORDER}>
              <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
              <Label
                order={0}
                text={`${patch.version}  //  ${patch.date}${patch.isNew ? "  [LATEST]" : ""}`}
                size={new UDim2(1, 0, 0, 16)}
                color={patch.isNew ? BLUE : GREY}
                textSize={11}
                mono
              />
              <Label order={1} text={patch.title} size={new UDim2(1, 0, 0, 20)} textSize={15} color={WHITE} />
              {patch.notes.map((line, i) => (
                <Label key={`${patch.version}_${i}`} order={2 + i} text={`- ${line}`} size={new UDim2(1, 0, 0, 26)} textSize={12} color={PUTTY} />
              ))}
            </Bay>
          ))}

        {tab === "events" && (
          <>
            {COMMUNITY_EVENTS.map((ev, idx) => (
              <Bay key={ev.id} order={idx} accent={ev.status === "LIVE" ? GREEN : GOLD}>
                <uilistlayout Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
                <Label order={0} text={`${ev.status}  //  ${ev.windowLabel}`} size={new UDim2(1, 0, 0, 15)} color={ev.status === "LIVE" ? GREEN : GOLD} textSize={11} mono />
                <Label order={1} text={ev.title} size={new UDim2(1, 0, 0, 20)} textSize={15} />
                <Label order={2} text={ev.description} size={new UDim2(1, 0, 0, 28)} textSize={12} color={PUTTY} />
                <Label order={3} text={`Unlocks: ${ev.rewardHint}`} size={new UDim2(1, 0, 0, 16)} textSize={11} color={GREY} mono />
              </Bay>
            ))}
            <Bay order={99}>
              <Label
                text="Seasonal event items stay yours once earned. We don't quietly delete outfits people remember earning."
                size={new UDim2(1, 0, 0, 28)}
                textSize={12}
                color={GREY}
              />
            </Bay>
          </>
        )}

        {tab === "people" && (
          <>
            {COMMUNITY_SPOTLIGHTS.map((person, idx) => (
              <Bay key={person.name} order={idx} accent={Color3.fromRGB(...person.accent)}>
                <uilistlayout Padding={new UDim(0, 2)} SortOrder={Enum.SortOrder.LayoutOrder} />
                <Label order={0} text={`${person.name}  —  ${person.role}`} size={new UDim2(1, 0, 0, 20)} textSize={14} color={Color3.fromRGB(...person.accent)} />
                <Label order={1} text={person.note} size={new UDim2(1, 0, 0, 26)} textSize={12} color={PUTTY} />
              </Bay>
            ))}
            <Bay order={50}>
              <uilistlayout Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
              <Label order={0} text="RECOGNITION TITLES" size={new UDim2(1, 0, 0, 16)} color={GREY} textSize={11} mono />
              {TITLES.map((t, i) => (
                <Label
                  key={t.id}
                  order={i + 1}
                  text={`${t.label} — ${t.howToGet}`}
                  size={new UDim2(1, 0, 0, 18)}
                  color={Color3.fromRGB(...t.color)}
                  textSize={12}
                />
              ))}
            </Bay>
          </>
        )}

        {tab === "commend" && (
          <>
            <Label
              text={statusMsg.size() > 0 ? statusMsg : "Give a quick nod to someone who made this server better to be in."}
              size={new UDim2(1, -6, 0, 20)}
              color={statusMsg.size() > 0 ? GREEN : GREY}
              textSize={12}
            />
            {others.size() === 0 && (
              <Bay order={1}>
                <Label text="You're the only one in this server right now. Invite a friend or test with another tab." size={new UDim2(1, 0, 0, 28)} color={GREY} textSize={12} />
              </Bay>
            )}
            {others.map((p, idx) => (
              <Bay key={p.Name} order={idx + 1} height={46}>
                <Label text={p.DisplayName} size={new UDim2(0, 180, 1, 0)} textSize={14} />
                <frame AnchorPoint={new Vector2(1, 0.5)} Position={new UDim2(1, 0, 0.5, 0)} Size={UDim2.fromOffset(310, 28)} BackgroundTransparency={1}>
                  <uilistlayout FillDirection={Enum.FillDirection.Horizontal} HorizontalAlignment={Enum.HorizontalAlignment.Right} Padding={new UDim(0, 6)} />
                  {COMMENDATION_KINDS.map((k) => (
                    <Button key={k.id} text={k.label} size={UDim2.fromOffset(96, 26)} textSize={11} onClick={() => sendCommend(p.Name, k.id)} />
                  ))}
                </frame>
              </Bay>
            ))}
          </>
        )}

        {tab === "lab" && (
          <Bay order={0} accent={GOLD}>
            <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
            <Label order={0} text={`STATUS: ${TESTING_WING.status.gsub("_", " ")[0]}`} size={new UDim2(1, 0, 0, 16)} color={GOLD} textSize={11} mono />
            <Label order={1} text={TESTING_WING.label} size={new UDim2(1, 0, 0, 22)} textSize={17} />
            <Label order={2} text={TESTING_WING.note} size={new UDim2(1, 0, 0, 32)} textSize={12} color={PUTTY} />
            <Label order={3} text={`Access: ${TESTING_WING.accessRule}`} size={new UDim2(1, 0, 0, 24)} textSize={12} color={GREY} />
            <Button
              order={4}
              text={TESTING_WING.placeId > 0 ? "Enter R&D Wing" : "R&D Wing Not Linked Yet"}
              size={UDim2.fromOffset(220, 32)}
              color={DARK}
              borderColor={GOLD}
              textColor={GOLD}
              onClick={requestLab}
            />
            {statusMsg.size() > 0 && <Label order={5} text={statusMsg} size={new UDim2(1, 0, 0, 18)} color={GOLD} textSize={11} mono />}
          </Bay>
        )}
      </Scroll>
    </frame>
  );
}
