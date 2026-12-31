import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { emotes } from "shared/animations";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { WHEEL_SIZE } from "shared/game/emote-shop";
import { getAllSkins, skinIdentityTags, skinsFor, type SkinDef } from "shared/game/skins";
import { sparkle } from "../common/confetti";
import {
  BG_BASE,
  BG_ELEVATED,
  BG_SURFACE,
  BLUE,
  BORDER,
  CORNER_CARD,
  CORNER_CTRL,
  FONT_BOLD,
  FONT_DISPLAY,
  FONT_HAND,
  FONT_MONO,
  GOLD,
  GRAPE,
  GREEN,
  GREY,
  MUTED,
  PAPER,
  PENCIL,
  PENCIL_SOFT,
  playUiSound,
  PUTTY,
  RED,
  WHITE,
} from "../common/theme";
import { Button, Label, Panel, ScrollList, Sheen, TabBar } from "../common/widgets";
import { art, ICONS } from "../common/art";
import { Paper, Portrait } from "../common/paper";
import { BlotBook, BlotPacks, Mischief } from "./blots";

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

// a few ticks of pencil for the difficulty, out of five
function Stars({ count }: { count: number }) {
  return (
    <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(122, 76)} Size={UDim2.fromOffset(180, 16)} Font={FONT_BOLD}
      Text={`difficulty  ${string.rep("★", count)}${string.rep("☆", 5 - count)}`} TextSize={13} TextColor3={PENCIL_SOFT}
      TextXAlignment={Enum.TextXAlignment.Left} />
  );
}

function Ink(props: { text: string; x?: number; y?: number; w?: number; h: number; size: number; color?: Color3; hand?: boolean; order?: number }) {
  return (
    <textlabel BackgroundTransparency={1} LayoutOrder={props.order} Position={UDim2.fromOffset(props.x ?? 0, props.y ?? 0)}
      Size={props.w !== undefined ? UDim2.fromOffset(props.w, props.h) : new UDim2(1, -(props.x ?? 0) - 6, 0, props.h)}
      Font={props.hand ? FONT_HAND : FONT_BOLD} Text={props.text} TextSize={props.size} TextColor3={props.color ?? PENCIL}
      TextWrapped={true} TextXAlignment={Enum.TextXAlignment.Left} />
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

  const skinButton = (id: string, name: string, order: number) => (
    <textbutton key={id === "" ? "default" : id} LayoutOrder={order} Size={UDim2.fromOffset(100, 30)} Font={FONT_DISPLAY} Text={name}
      TextSize={14} TextColor3={wearing === id ? WHITE : PENCIL} BackgroundColor3={wearing === id ? BG_BASE : PAPER}
      BorderSizePixel={0} TextTruncate={Enum.TextTruncate.AtEnd}
      Event={{ Activated: () => { playUiSound("click"); send("wear", id, shown.id); } }}>
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={PENCIL} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
    </textbutton>
  );

  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 40)} Size={new UDim2(1, 0, 1, -40)}>
      {/* the roster, as cut outs from the sketchbook */}
      <ScrollList size={new UDim2(0, 250, 1, 0)}>
        <uigridlayout CellSize={UDim2.fromOffset(116, 136)} CellPadding={UDim2.fromOffset(8, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
        <uipadding PaddingTop={new UDim(0, 3)} PaddingLeft={new UDim(0, 3)} />
        {all.map((def, i) => (
          <textbutton key={def.id} LayoutOrder={i} Text="" BackgroundColor3={PAPER} BorderSizePixel={0} AutoButtonColor={false}
            Event={{ Activated: () => { playUiSound("click"); setViewing(def.id); } }}>
            <uicorner CornerRadius={new UDim(0, 4)} />
            <uistroke Color={def.id === shown.id ? accent : BORDER} Thickness={def.id === shown.id ? 3 : 1}
              ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <Portrait id={def.id} size={106} position={UDim2.fromOffset(5, 4)} />
            <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(0, 110)} Size={new UDim2(1, 0, 0, 24)} Font={FONT_HAND}
              Text={def.name} TextSize={22} TextColor3={PENCIL} />
            {def.id === equipped && (
              <textlabel Position={UDim2.fromOffset(-3, 6)} Size={UDim2.fromOffset(56, 17)} BackgroundColor3={GOLD} BorderSizePixel={0}
                Font={FONT_DISPLAY} Text="PICKED" TextSize={13} TextColor3={PENCIL} />
            )}
          </textbutton>
        ))}
      </ScrollList>

      {/* their page */}
      <Paper position={UDim2.fromOffset(260, 0)} size={new UDim2(1, -260, 1, -40)} lines={14} gap={20} margin={10}>
        <Portrait id={shown.id} size={100} position={UDim2.fromOffset(16, 6)} />
        <Ink text={shown.name} x={122} y={2} h={38} size={36} hand={true} />
        <Ink text={`"${shown.quote}"`} x={122} y={38} h={22} size={18} hand={true} color={PENCIL_SOFT} />
        <Ink text={`${shown.style}  -  ${shown.health} HP  -  speed ${shown.walk}/${shown.sprint}`} x={122} y={60} h={16} size={13} />
        <Stars count={shown.stars} />
        <ScrollList position={UDim2.fromOffset(16, 112)} size={new UDim2(1, -22, 1, -150)}>
          <uilistlayout Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} />
          {shown.passive !== undefined && <Ink order={0} text={`Passive. ${shown.passive}`} h={30} size={13} color={accent} />}
          {shown.abilities.map((a, i) => {
            const image = art(ICONS, a.name);
            return (
              <frame key={`${shown.id}${i}`} LayoutOrder={i + 1} Size={new UDim2(1, -6, 0, 36)} BackgroundTransparency={1}>
                <frame Size={UDim2.fromOffset(32, 32)} BackgroundColor3={BG_BASE} BorderSizePixel={0}>
                  <uicorner CornerRadius={new UDim(1, 0)} />
                  {image !== undefined ? (
                    <imagelabel BackgroundTransparency={1} Position={UDim2.fromOffset(5, 5)} Size={UDim2.fromOffset(22, 22)} Image={image} />
                  ) : (
                    <textlabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Font={FONT_DISPLAY} Text={a.name.sub(1, 1)}
                      TextSize={18} TextColor3={WHITE} />
                  )}
                </frame>
                <Ink text={`${a.name}${a.lmsOnly ? " (last one standing)" : ""}  ${a.cooldown}s${a.cost !== undefined ? `, ${a.cost} charge` : ""}`}
                  x={40} h={16} size={13} />
                <Ink text={a.info} x={40} y={16} h={20} size={14} hand={true} color={PENCIL_SOFT} />
              </frame>
            );
          })}
        </ScrollList>
        <scrollingframe Position={new UDim2(0, 16, 1, -34)} Size={new UDim2(1, -22, 0, 34)} BackgroundTransparency={1}
          BorderSizePixel={0} ScrollBarThickness={2} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.X}
          ScrollingDirection={Enum.ScrollingDirection.X}>
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <uipadding PaddingTop={new UDim(0, 1)} PaddingLeft={new UDim(0, 1)} />
          {skinButton("", "Default look", 0)}
          {mine.map((skin, i) => skinButton(skin.id, skin.name, i + 1))}
        </scrollingframe>
      </Paper>

      <Button size={new UDim2(1, -260, 0, 34)} position={new UDim2(0, 260, 1, -34)} color={shown.id === equipped ? BG_SURFACE : accent}
        borderColor={shown.id === equipped ? BORDER : accent} textColor={shown.id === equipped ? GREY : WHITE}
        text={!owned ? `Unlock for ${shown.price} Blots` : shown.id === equipped ? "PICKED" : `PLAY AS ${shown.name.upper()}`}
        onClick={() => send(owned ? "equip" : "unlock", shown.id)} />
    </frame>
  );
}

function MyEmotes() {
  const have = list("Emotes");
  const wheel = list("Wheel").filter((id) => id !== "");
  const mine = emotes.filter((e) => have.includes(e.id));

  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 40)} Size={new UDim2(1, 0, 1, -40)}>
      <Label text={`EMOTE WHEEL ${wheel.size()}/${WHEEL_SIZE}  //  Press B in game`} size={new UDim2(1, 0, 0, 18)} textSize={10} color={GREY} mono />
      <ScrollList position={UDim2.fromOffset(0, 24)} size={new UDim2(1, 0, 1, -24)}>
        <uigridlayout CellSize={UDim2.fromOffset(204, 58)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {mine.map((emote, i) => {
          const onWheel = wheel.includes(emote.id);
          return (
            <textbutton
              key={emote.id}
              LayoutOrder={i}
              Text=""
              BackgroundColor3={onWheel ? BG_ELEVATED : BG_SURFACE}
              BorderSizePixel={0}
              AutoButtonColor={false}
              Event={{ Activated: () => { playUiSound("click"); send("wheel", emote.id); } }}
            >
              <uicorner CornerRadius={CORNER_CARD} />
              <uistroke Color={onWheel ? BLUE : BORDER} Thickness={onWheel ? 2 : 1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
              <frame Position={UDim2.fromOffset(8, 8)} Size={UDim2.fromOffset(6, 42)} BorderSizePixel={0} BackgroundColor3={onWheel ? BLUE : MUTED} />
              <Label text={emote.text} position={UDim2.fromOffset(60, 8)} size={new UDim2(1, -66, 0, 22)} textSize={13} color={onWheel ? WHITE : PUTTY} />
              <Label text={onWheel ? "ON WHEEL" : "CLICK TO ADD"} position={UDim2.fromOffset(60, 32)} size={new UDim2(1, -66, 0, 14)} textSize={9} color={onWheel ? BLUE : GREY} mono />
            </textbutton>
          );
        })}
      </ScrollList>
    </frame>
  );
}

export function InventoryPage() {
  const [tab, setTab] = useState<"survivor" | "killer" | "emotes">("survivor");
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <TabBar
        tabs={[
          { id: "survivor", label: "Survivors", accent: BLUE },
          { id: "killer", label: "Killers", accent: RED },
          { id: "emotes", label: "Emotes", accent: GOLD },
        ]}
        current={tab}
        onSelect={setTab}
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
  const [tab, setTab] = useState<"skins" | "emotes" | "blots" | "pranks" | "book">("skins");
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
      <TabBar
        tabs={[
          { id: "skins", label: "Identity Skins", accent: BLUE },
          { id: "emotes", label: "Emotes", accent: GOLD },
          // { id: "blots", label: "Get Blots", accent: GREEN },
          // { id: "pranks", label: "Mischief", accent: RED },
          // { id: "book", label: "Blot Book", accent: GRAPE },
        ]}
        current={tab}
        onSelect={setTab}
        tabWidth={110}
      />
      {tab === "blots" && <BlotPacks />}
      {tab === "pranks" && <Mischief />}
      {tab === "book" && <BlotBook />}
      {(tab === "skins" || tab === "emotes") && <ScrollList key={tab} position={UDim2.fromOffset(0, 40)} size={new UDim2(1, 0, 1, -40)}>
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {stock.map((item, i) => {
          const itemAccent = item.skin?.accentColor ? Color3.fromRGB(...item.skin.accentColor) : tab === "skins" ? BLUE : GOLD;
          return (
            <Panel key={item.id} order={i} size={new UDim2(1, -6, 0, 72)} accentLeft={itemAccent} padding={0}>
              {item.skin && <Portrait id={item.skin.character} size={56} position={UDim2.fromOffset(10, 8)} />}
              <Label text={item.name} size={UDim2.fromOffset(260, 18)} position={UDim2.fromOffset(76, 9)} textSize={14} />
              <Label text={item.sub} size={UDim2.fromOffset(300, 14)} position={UDim2.fromOffset(76, 28)} textSize={11} color={PUTTY} body />
              <Label
                text={item.lore ? `${item.tags.join(" · ")}  //  ${item.lore}` : item.tags.join(" · ")}
                size={new UDim2(1, -210, 0, 14)}
                position={UDim2.fromOffset(76, 48)}
                textSize={10}
                color={GREY}
                mono
              />
              {item.skin && <Swatches skin={item.skin} position={new UDim2(1, -214, 0, 12)} />}
              <textbutton
                AnchorPoint={new Vector2(1, 0.5)}
                Position={new UDim2(1, -10, 0.5, 0)}
                Size={UDim2.fromOffset(104, 34)}
                BorderSizePixel={0}
                AutoButtonColor={false}
                Font={FONT_MONO}
                TextSize={11}
                TextColor3={item.owned ? GREY : WHITE}
                Text={item.owned ? "OWNED" : `${item.price} Blots`}
                BackgroundColor3={!item.owned && points >= item.price ? BLUE : BG_BASE}
                Event={{
                  Activated: (button: TextButton) => {
                    if (item.owned || points < item.price) return;
                    playUiSound("confirm");
                    sparkle(button);
                    send(item.buy, item.id);
                  },
                }}
              >
                <uicorner CornerRadius={CORNER_CTRL} />
                <uistroke Color={!item.owned && points >= item.price ? BLUE : BORDER} Thickness={1} />
              </textbutton>
            </Panel>
          );
        })}
      </ScrollList>}
    </frame>
  );
}
