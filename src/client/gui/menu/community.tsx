import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { COMMENDATION_KINDS, COMMUNITY_PEOPLE, CREDITS, PATCH_NOTES } from "shared/game/community";
import { DONATE_MILESTONES, DONATE_TIERS } from "shared/game/donate";
import { BLUE, BORDER, CARD, DARK, GOLD, GREEN, GREY, PUTTY, WHITE } from "../common/theme";
import { Button, Label } from "../common/widgets";

type Tab = "notes" | "people" | "respect" | "donate" | "leaderboard" | "credits";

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

export function CommunityBoard() {
  const [tab, setTab] = useState<Tab>("notes");
  const [selectedPatch, setSelectedPatch] = useState(PATCH_NOTES[0].version);
  const [note, setNote] = useState("");
  const me = Players.LocalPlayer;
  const others = Players.GetPlayers().filter((p) => p !== me);
  const donated = (me.GetAttribute("TotalDonated") as number | undefined) ?? 0;
  const nextMilestone = DONATE_MILESTONES.find((m) => donated < m.target) ?? DONATE_MILESTONES[DONATE_MILESTONES.size() - 1];
  const milestoneRatio = math.clamp(nextMilestone.target > 0 ? donated / nextMilestone.target : 1, 0, 1);
  const currentPatch = PATCH_NOTES.find((p) => p.version === selectedPatch) ?? PATCH_NOTES[0];
  const patchAccent = currentPatch.accent ? Color3.fromRGB(...currentPatch.accent) : BLUE;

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
            ["leaderboard", "Leaderboard"],
            ["credits", "Credits"],
            // ["respect", "Respect"],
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

      {/* Two-column Update Log reader (Forsaken-inspired structure, Megaverse dark utility aesthetic) */}
      {tab === "notes" && (
        <frame Position={UDim2.fromOffset(0, 34)} Size={new UDim2(1, 0, 1, -34)} BackgroundTransparency={1}>
          <Scroll size={new UDim2(0, 178, 1, 0)}>
            <uilistlayout Padding={new UDim(0, 5)} />
            {PATCH_NOTES.map((patch, idx) => {
              const active = patch.version === currentPatch.version;
              const barColor = patch.accent ? Color3.fromRGB(...patch.accent) : BLUE;
              return (
                <textbutton
                  key={patch.version}
                  LayoutOrder={idx}
                  Size={new UDim2(1, -4, 0, 58)}
                  BackgroundColor3={active ? DARK : CARD}
                  BorderSizePixel={0}
                  AutoButtonColor={false}
                  Text=""
                  Event={{ Activated: () => setSelectedPatch(patch.version) }}
                >
                  <uistroke Color={active ? barColor : BORDER} Thickness={1} />
                  {patch.bannerImage !== undefined && patch.bannerImage.size() > 0 && (
                    <imagelabel
                      Size={UDim2.fromScale(1, 1)}
                      Image={patch.bannerImage}
                      ImageTransparency={active ? 0.45 : 0.72}
                      ScaleType={Enum.ScaleType.Crop}
                      BackgroundTransparency={1}
                    />
                  )}
                  <frame Size={new UDim2(0, 3, 1, 0)} BackgroundColor3={barColor} BorderSizePixel={0} />
                  <Label text={patch.version} size={new UDim2(1, -14, 0, 15)} position={UDim2.fromOffset(10, 6)} color={active ? WHITE : PUTTY} textSize={12} mono />
                  <Label text={patch.date} size={new UDim2(1, -14, 0, 12)} position={UDim2.fromOffset(10, 22)} color={GREY} textSize={10} mono />
                  <Label text={patch.title} size={new UDim2(1, -14, 0, 16)} position={UDim2.fromOffset(10, 36)} color={active ? PUTTY : GREY} textSize={10} />
                </textbutton>
              );
            })}
          </Scroll>

          <frame Position={UDim2.fromOffset(186, 0)} Size={new UDim2(1, -186, 1, 0)} BackgroundColor3={CARD} BorderSizePixel={0}>
            <uistroke Color={BORDER} Thickness={1} />
            <frame Size={new UDim2(1, 0, 0, 64)} BackgroundColor3={DARK} BorderSizePixel={0}>
              {currentPatch.bannerImage !== undefined && currentPatch.bannerImage.size() > 0 && (
                <imagelabel
                  Size={UDim2.fromScale(1, 1)}
                  Image={currentPatch.bannerImage}
                  ImageTransparency={0.45}
                  ScaleType={Enum.ScaleType.Crop}
                  BackgroundTransparency={1}
                />
              )}
              <frame AnchorPoint={new Vector2(0, 1)} Position={UDim2.fromScale(0, 1)} Size={new UDim2(1, 0, 0, 2)} BackgroundColor3={patchAccent} BorderSizePixel={0} />
              <Label text={`${currentPatch.version}  //  ${currentPatch.date}`} size={new UDim2(1, -20, 0, 14)} position={UDim2.fromOffset(12, 10)} color={patchAccent} textSize={10} mono />
              <Label text={currentPatch.title} size={new UDim2(1, -20, 0, 24)} position={UDim2.fromOffset(12, 26)} color={WHITE} textSize={16} />
            </frame>

            <Scroll position={UDim2.fromOffset(12, 74)} size={new UDim2(1, -24, 1, -82)}>
              <uilistlayout Padding={new UDim(0, 6)} />
              {currentPatch.notes.map((line, i) => (
                <textlabel
                  key={`${currentPatch.version}_${i}`}
                  Size={new UDim2(1, -4, 0, 0)}
                  AutomaticSize={Enum.AutomaticSize.Y}
                  BackgroundTransparency={1}
                  Font={Enum.Font.GothamMedium}
                  Text={`- ${line}`}
                  TextColor3={PUTTY}
                  TextSize={12}
                  TextWrapped={true}
                  TextXAlignment={Enum.TextXAlignment.Left}
                />
              ))}
            </Scroll>
          </frame>
        </frame>
      )}

      {tab !== "notes" && (
        <Scroll key={tab} position={UDim2.fromOffset(0, 34)} size={new UDim2(1, 0, 1, -34)}>
          <uilistlayout Padding={new UDim(0, 6)} />

          {tab === "people" &&
            COMMUNITY_PEOPLE.map((person, idx) => (
              <frame key={person.name} LayoutOrder={idx} Size={new UDim2(1, -6, 0, 52)} BackgroundColor3={CARD} BorderSizePixel={0}>
                <uistroke Color={BORDER} Thickness={1} />
                <Label text={`${person.name}  —  ${person.role}`} size={new UDim2(1, -16, 0, 18)} position={UDim2.fromOffset(10, 8)} color={GOLD} textSize={13} />
                <Label text={person.note} size={new UDim2(1, -16, 0, 18)} position={UDim2.fromOffset(10, 26)} color={PUTTY} textSize={12} />
              </frame>
            ))}

          {tab === "leaderboard" &&
            [...Players.GetPlayers()].sort((a, b) => ((b.GetAttribute("Points") as number) ?? 0) < ((a.GetAttribute("Points") as number) ?? 0)).map((p, idx) => {
              const points = (p.GetAttribute("Points") as number) ?? 0;
              const level = (p.GetAttribute("Level") as number) ?? 1;
              const kills = (p.GetAttribute("StatKills") as number) ?? 0;
              const wins = (p.GetAttribute("StatSurvivorWins") as number) ?? 0;
              return (
                <frame key={p.Name} LayoutOrder={idx} Size={new UDim2(1, -6, 0, 48)} BackgroundColor3={CARD} BorderSizePixel={0}>
                  <uistroke Color={BORDER} Thickness={1} />
                  <Label text={`#${idx + 1}  ${p.DisplayName}`} size={new UDim2(0.45, -10, 1, 0)} position={UDim2.fromOffset(10, 0)} color={idx < 3 ? GOLD : WHITE} textSize={13} />
                  <Label text={`LV ${level}  •  ${points} Blots`} size={new UDim2(0.55, -10, 0, 18)} position={new UDim2(0.45, 0, 0, 6)} color={PUTTY} textSize={12} right />
                  <Label text={`${kills} kills  •  ${wins} survivor wins`} size={new UDim2(0.55, -10, 0, 14)} position={new UDim2(0.45, 0, 0, 27)} color={GREY} textSize={10} mono right />
                </frame>
              );
            })}

          {tab === "credits" &&
            CREDITS.map((entry, idx) => (
              <frame key={entry.name} LayoutOrder={idx} Size={new UDim2(1, -6, 0, 44)} BackgroundColor3={CARD} BorderSizePixel={0}>
                <uistroke Color={BORDER} Thickness={1} />
                <Label text={entry.name} size={new UDim2(1, -16, 0, 18)} position={UDim2.fromOffset(10, 4)} color={GOLD} textSize={13} />
                <Label text={entry.credit} size={new UDim2(1, -16, 0, 16)} position={UDim2.fromOffset(10, 23)} color={PUTTY} textSize={11} />
              </frame>
            ))}
          {tab === "credits" &&
            COMMUNITY_PEOPLE.map((person, idx) => (
              <frame key={`credit-${person.name}`} LayoutOrder={CREDITS.size() + idx} Size={new UDim2(1, -6, 0, 44)} BackgroundColor3={CARD} BorderSizePixel={0}>
                <uistroke Color={BORDER} Thickness={1} />
                <Label text={`${person.name} — ${person.role}`} size={new UDim2(1, -16, 0, 18)} position={UDim2.fromOffset(10, 4)} color={GOLD} textSize={13} />
                <Label text={person.note} size={new UDim2(1, -16, 0, 16)} position={UDim2.fromOffset(10, 23)} color={PUTTY} textSize={11} />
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

          {tab === "donate" && (
            <>
              {/* Cumulative milestone bar (Valley Prison-inspired) */}
              <frame LayoutOrder={0} Size={new UDim2(1, -6, 0, 52)} BackgroundColor3={CARD} BorderSizePixel={0}>
                <uistroke Color={BORDER} Thickness={1} />
                <Label
                  text={
                    donated >= nextMilestone.target
                      ? `${nextMilestone.label} reached`
                      : `${nextMilestone.target - donated} R$ to ${nextMilestone.label}`
                  }
                  size={new UDim2(0.65, -10, 0, 18)}
                  position={UDim2.fromOffset(10, 8)}
                  color={BLUE}
                  textSize={12}
                />
                <Label
                  text={`${donated} / ${nextMilestone.target}`}
                  size={new UDim2(0.35, -10, 0, 18)}
                  position={new UDim2(0.65, 0, 0, 8)}
                  color={GREY}
                  textSize={11}
                  mono
                />
                <frame Position={UDim2.fromOffset(10, 32)} Size={new UDim2(1, -20, 0, 8)} BackgroundColor3={DARK} BorderSizePixel={0}>
                  <frame Size={UDim2.fromScale(milestoneRatio, 1)} BackgroundColor3={BLUE} BorderSizePixel={0} />
                </frame>
              </frame>

              {DONATE_TIERS.map((tier, idx) => (
                <frame key={tier.id} LayoutOrder={idx + 1} Size={new UDim2(1, -6, 0, 52)} BackgroundColor3={CARD} BorderSizePixel={0}>
                  <uistroke Color={BORDER} Thickness={1} />
                  <Label
                    text={tier.badge ? `${tier.label}  [${tier.badge}]` : tier.label}
                    size={new UDim2(0, 260, 0, 18)}
                    position={UDim2.fromOffset(10, 7)}
                    color={tier.badge ? GOLD : WHITE}
                    textSize={14}
                  />
                  <Label text={tier.note} size={new UDim2(0, 340, 0, 16)} position={UDim2.fromOffset(10, 27)} color={GREY} textSize={11} />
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
            </>
          )}
        </Scroll>
      )}
    </frame>
  );
}
