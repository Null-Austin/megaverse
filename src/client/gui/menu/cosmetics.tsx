import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { emotes } from "shared/animations";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { WHEEL_SIZE } from "shared/game/emote-shop";
import { getAllSkins, skinIdentityTags, skinsFor, type SkinDef } from "shared/game/skins";
import { sparkle } from "../common/confetti";
import { BLUE, BORDER, CARD, CORNER_CTRL, DARK, GOLD, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { Button, Label } from "../common/widgets";

// Dynamic loadout & supply interface. Characters come from Workspace.characters via `charactersFor`.

const player = Players.LocalPlayer;

function send(kind: string, id: string, value?: string) {
  (ReplicatedStorage.WaitForChild("Profile") as RemoteEvent).FireServer(kind, id, value);
}

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;
const list = (name: string) => attr(name, "").split(",");

function Swatches({ skin, position }: { skin: SkinDef; position: UDim2 }) {
  const accent = skin.accentColor ? Color3.fromRGB(...skin.accentColor) : undefined;
  return (
    <frame Position={position} Size={UDim2.fromOffset(78, 12)} BackgroundTransparency={1}>
      <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 3)} />
      {skin.swap.size() > 0
        ? skin.swap.map(([, to], i) =>
            i < 4 ? (
              <frame key={`c${i}`} Size={UDim2.fromOffset(12, 12)} BorderSizePixel={0} BackgroundColor3={Color3.fromRGB(...to)}>
                <uistroke Color={BORDER} Thickness={1} />
              </frame>
            ) : undefined,
          )
        : accent && (
            <frame Size={UDim2.fromOffset(26, 12)} BorderSizePixel={0} BackgroundColor3={accent}>
              <uistroke Color={BORDER} Thickness={1} />
            </frame>
          )}
    </frame>
  );
}

function Tabs<T extends string>({ tabs, current, pick }: { tabs: [T, string, Color3][]; current: T; pick: (tab: T) => void }) {
  return (
    <frame Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1}>
      <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {tabs.map(([id, label, color], i) => (
        <Button
          key={id}
          order={i}
          text={label}
          size={UDim2.fromOffset(118, 28)}
          color={current === id ? DARK : CARD}
          borderColor={current === id ? color : BORDER}
          textColor={current === id ? color : PUTTY}
          onClick={() => pick(id)}
        />
      ))}
    </frame>
  );
}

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

function Characters({ side }: { side: Side }) {
  const [viewing, setViewing] = useState<string>();
  const all = charactersFor(side);
  const equipped = attr(side === "killer" ? "EquipKiller" : "EquipSurvivor", "");
  const shown: CharacterDef = all.find((c) => c.id === viewing) ?? getCharacter(equipped) ?? all[0];
  const owned = shown.price === 0 || list("Owned").includes(shown.id);
  const accent = side === "killer" ? RED : BLUE;
  const wearing = attr(`Wearing_${shown.id}`, "");
  const mine = skinsFor(shown.id).filter((s) => list("Skins").includes(s.id));

  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 36)} Size={new UDim2(1, 0, 1, -36)}>
      {/* Character Grid */}
      <Scroll size={new UDim2(0, 260, 1, 0)}>
        <uigridlayout CellSize={UDim2.fromOffset(124, 90)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {all.map((def, i) => {
          const isShown = def.id === shown.id;
          const cardAccent = def.accentColor ? Color3.fromRGB(...def.accentColor) : accent;
          return (
            <textbutton
              key={def.id}
              LayoutOrder={i}
              Text=""
              BackgroundColor3={CARD}
              BorderSizePixel={0}
              AutoButtonColor={false}
              Event={{ Activated: () => setViewing(def.id) }}
            >
              <uicorner CornerRadius={CORNER_CTRL} />
              <uistroke Color={isShown ? cardAccent : BORDER} Thickness={isShown ? 2 : 1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
              {def.id === equipped && <Label text="ACTIVE" size={new UDim2(1, -10, 0, 12)} position={UDim2.fromOffset(6, 6)} textSize={9} color={GOLD} mono />}
              <Label text={def.name} size={new UDim2(1, -10, 0, 22)} position={UDim2.fromOffset(6, 28)} textSize={16} color={WHITE} />
              <Label text={def.style} size={new UDim2(1, -10, 0, 14)} position={UDim2.fromOffset(6, 52)} textSize={10} color={GREY} mono />
              <Label text={def.rigSource === "workspace" ? "WS RIG" : "DEFAULT"} size={new UDim2(1, -10, 0, 12)} position={UDim2.fromOffset(6, 70)} textSize={9} color={BORDER} mono />
            </textbutton>
          );
        })}
      </Scroll>

      {/* Detail Inspector */}
      <frame Position={UDim2.fromOffset(272, 0)} Size={new UDim2(1, -272, 1, 0)} BackgroundColor3={CARD} BorderSizePixel={0}>
        <uicorner CornerRadius={CORNER_CTRL} />
        <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
        <uipadding PaddingTop={new UDim(0, 8)} PaddingBottom={new UDim(0, 8)} PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
        <Scroll size={new UDim2(1, 0, 1, -108)}>
          <uilistlayout Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Label order={0} text={`${shown.name}  //  ${shown.style.upper()}`} size={new UDim2(1, -6, 0, 22)} textSize={17} />
          <Label order={1} text={`"${shown.quote}"`} size={new UDim2(1, -6, 0, 16)} color={GREY} textSize={12} />
          <Label
            order={2}
            size={new UDim2(1, -6, 0, 16)}
            textSize={11}
            color={PUTTY}
            mono
            text={`${shown.health} HP  •  ${shown.walk}/${shown.sprint} SPD  •  ${string.rep("★", shown.stars)}${string.rep("☆", 5 - shown.stars)}`}
          />
          {shown.passive !== undefined && <Label order={3} text={`PASSIVE: ${shown.passive}`} size={new UDim2(1, -6, 0, 28)} color={BLUE} textSize={11} />}
          {shown.abilities.map((a, i) => (
            <Label
              key={`${shown.id}${i}`}
              order={4 + i}
              size={new UDim2(1, -6, 0, 30)}
              textSize={11}
              color={PUTTY}
              text={`${a.name}${a.lmsOnly ? " [LMS]" : ""} (${a.cooldown}s${a.cost !== undefined ? `, ${a.cost}c` : ""}) — ${a.info}`}
            />
          ))}
        </Scroll>

        <Label
          text={mine.size() > 0 ? "IDENTITY SKIN" : "IDENTITY SKIN (MORE IN SHOP)"}
          size={new UDim2(1, 0, 0, 14)}
          position={new UDim2(0, 0, 1, -102)}
          textSize={10}
          color={GREY}
          mono
        />
        <scrollingframe
          Position={new UDim2(0, 0, 1, -86)}
          Size={new UDim2(1, 0, 0, 44)}
          BackgroundTransparency={1}
          BorderSizePixel={0}
          ScrollBarThickness={2}
          CanvasSize={new UDim2()}
          AutomaticCanvasSize={Enum.AutomaticSize.X}
          ScrollingDirection={Enum.ScrollingDirection.X}
        >
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Button
            order={0}
            text="Default"
            size={UDim2.fromOffset(88, 36)}
            color={DARK}
            borderColor={wearing === "" ? accent : BORDER}
            textColor={wearing === "" ? WHITE : PUTTY}
            onClick={() => send("wear", "", shown.id)}
          />
          {mine.map((skin, i) => (
            <Button
              key={skin.id}
              order={i + 1}
              text={skin.name}
              textSize={11}
              size={UDim2.fromOffset(104, 36)}
              color={DARK}
              borderColor={wearing === skin.id ? accent : BORDER}
              textColor={wearing === skin.id ? WHITE : PUTTY}
              onClick={() => send("wear", skin.id, shown.id)}
            />
          ))}
        </scrollingframe>

        <Button
          size={new UDim2(1, 0, 0, 34)}
          position={new UDim2(0, 0, 1, -34)}
          color={shown.id === equipped ? DARK : accent}
          borderColor={shown.id === equipped ? BORDER : accent}
          text={!owned ? `Unlock for ${shown.price} PP` : shown.id === equipped ? "EQUIPPED" : "EQUIP"}
          mono
          onClick={() => send(owned ? "equip" : "unlock", shown.id)}
        />
      </frame>
    </frame>
  );
}

function MyEmotes() {
  const have = list("Emotes");
  const wheel = list("Wheel").filter((id) => id !== "");
  const mine = emotes.filter((e) => have.includes(e.id));

  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 36)} Size={new UDim2(1, 0, 1, -36)}>
      <Label text={`EMOTE WHEEL ${wheel.size()}/${WHEEL_SIZE}  //  Press B in game`} size={new UDim2(1, 0, 0, 18)} textSize={11} color={GREY} mono />
      <Scroll position={UDim2.fromOffset(0, 24)} size={new UDim2(1, 0, 1, -24)}>
        <uigridlayout CellSize={UDim2.fromOffset(200, 56)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {mine.map((emote, i) => {
          const onWheel = wheel.includes(emote.id);
          return (
            <Button
              key={emote.id}
              order={i}
              size={new UDim2()}
              text={`${emote.text}${onWheel ? "\n[ON WHEEL]" : ""}`}
              color={CARD}
              borderColor={onWheel ? BLUE : BORDER}
              textColor={onWheel ? WHITE : PUTTY}
              onClick={() => send("wheel", emote.id)}
            />
          );
        })}
      </Scroll>
    </frame>
  );
}

export function InventoryPage() {
  const [tab, setTab] = useState<"survivor" | "killer" | "emotes">("survivor");
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <Tabs
        tabs={[
          ["survivor", "Survivors", BLUE],
          ["killer", "Killers", RED],
          ["emotes", "Emotes", GOLD],
        ]}
        current={tab}
        pick={setTab}
      />
      {tab === "emotes" ? <MyEmotes /> : <Characters key={tab} side={tab} />}
    </frame>
  );
}

interface Listing {
  id: string;
  name: string;
  sub: string;
  lore?: string;
  tags: string[];
  price: number;
  owned: boolean;
  skin?: SkinDef;
  buy: string;
}

export function ShopPage() {
  const [tab, setTab] = useState<"skins" | "emotes">("skins");
  const points = attr("Points", 0);

  const stock: Listing[] =
    tab === "skins"
      ? getAllSkins().map((s) => ({
          id: s.id,
          name: s.name,
          sub: `${s.character}${s.subtitle ? ` — ${s.subtitle}` : ""}`,
          lore: s.loreNote,
          tags: skinIdentityTags(s),
          price: s.price,
          owned: list("Skins").includes(s.id),
          skin: s,
          buy: "buySkin",
        }))
      : emotes
          .filter((e) => e.price > 0)
          .map((e) => ({
            id: e.id,
            name: e.text,
            sub: "Emote animation",
            tags: ["Wheel"],
            price: e.price,
            owned: list("Emotes").includes(e.id),
            buy: "buyEmote",
          }));

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <Tabs
        tabs={[
          ["skins", "Identity Skins", BLUE],
          ["emotes", "Emotes", GOLD],
        ]}
        current={tab}
        pick={setTab}
      />
      <Scroll key={tab} position={UDim2.fromOffset(0, 36)} size={new UDim2(1, 0, 1, -36)}>
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {stock.map((item, i) => (
          <frame key={item.id} LayoutOrder={i} Size={new UDim2(1, -6, 0, 62)} BackgroundColor3={CARD} BorderSizePixel={0}>
            <uicorner CornerRadius={CORNER_CTRL} />
            <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <Label text={item.name} size={UDim2.fromOffset(260, 18)} position={UDim2.fromOffset(10, 6)} textSize={14} />
            <Label text={item.sub} size={UDim2.fromOffset(290, 14)} position={UDim2.fromOffset(10, 24)} textSize={11} color={PUTTY} />
            <Label
              text={item.lore ? `${item.tags.join(" · ")}  //  ${item.lore}` : item.tags.join(" · ")}
              size={new UDim2(1, -150, 0, 14)}
              position={UDim2.fromOffset(10, 41)}
              textSize={10}
              color={GREY}
              mono
            />
            {item.skin && <Swatches skin={item.skin} position={new UDim2(1, -214, 0, 10)} />}
            <textbutton
              AnchorPoint={new Vector2(1, 0.5)}
              Position={new UDim2(1, -10, 0.5, 0)}
              Size={UDim2.fromOffset(104, 34)}
              BorderSizePixel={0}
              AutoButtonColor={false}
              Font={Enum.Font.RobotoMono}
              TextSize={12}
              TextColor3={item.owned ? GREY : WHITE}
              Text={item.owned ? "OWNED" : `${item.price} PP`}
              BackgroundColor3={!item.owned && points >= item.price ? BLUE : DARK}
              Event={{
                Activated: (button: TextButton) => {
                  if (item.owned || points < item.price) return;
                  sparkle(button);
                  send(item.buy, item.id);
                },
              }}
            >
              <uicorner CornerRadius={CORNER_CTRL} />
              <uistroke Color={!item.owned && points >= item.price ? BLUE : BORDER} Thickness={1} />
            </textbutton>
          </frame>
        ))}
      </Scroll>
    </frame>
  );
}
