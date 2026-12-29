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
  FONT_MONO,
  GOLD,
  GREY,
  MUTED,
  playUiSound,
  PUTTY,
  RED,
  WHITE,
} from "../common/theme";
import { Badge, Button, Divider, Label, Panel, ScrollList, TabBar } from "../common/widgets";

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
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 40)} Size={new UDim2(1, 0, 1, -40)}>
      {/* Forsaken-inspired character card grid */}
      <ScrollList size={new UDim2(0, 266, 1, 0)}>
        <uigridlayout CellSize={UDim2.fromOffset(126, 94)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {all.map((def, i) => {
          const isShown = def.id === shown.id;
          const isEquipped = def.id === equipped;
          const cardAccent = def.accentColor ? Color3.fromRGB(...def.accentColor) : accent;
          return (
            <textbutton
              key={def.id}
              LayoutOrder={i}
              Text=""
              BackgroundColor3={isShown ? BG_ELEVATED : BG_SURFACE}
              BorderSizePixel={0}
              AutoButtonColor={false}
              Event={{
                Activated: () => {
                  playUiSound("click");
                  setViewing(def.id);
                },
              }}
            >
              <uicorner CornerRadius={CORNER_CARD} />
              <uistroke Color={isShown ? cardAccent : BORDER} Thickness={isShown ? 2 : 1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
              <frame Size={new UDim2(1, 0, 0, 3)} BackgroundColor3={cardAccent} BorderSizePixel={0} />
              {isEquipped && (
                <Badge
                  text="ACTIVE"
                  color={GOLD}
                  bg={BG_BASE}
                  position={UDim2.fromOffset(6, 9)}
                  size={UDim2.fromOffset(48, 15)}
                />
              )}
              <Label text={def.name} size={new UDim2(1, -12, 0, 22)} position={UDim2.fromOffset(6, 32)} textSize={15} color={WHITE} />
              <Label text={def.style} size={new UDim2(1, -12, 0, 14)} position={UDim2.fromOffset(6, 54)} textSize={10} color={GREY} mono />
              <Label text={def.rigSource === "workspace" ? "WS RIG" : "DEFAULT"} size={new UDim2(1, -12, 0, 12)} position={UDim2.fromOffset(6, 74)} textSize={9} color={MUTED} mono />
            </textbutton>
          );
        })}
      </ScrollList>

      {/* Inspector panel */}
      <Panel position={UDim2.fromOffset(276, 0)} size={new UDim2(1, -276, 1, 0)} accentTop={accent} padding={10}>
        <ScrollList size={new UDim2(1, 0, 1, -110)}>
          <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Label order={0} text={`${shown.name}  //  ${shown.style.upper()}`} size={new UDim2(1, -4, 0, 22)} textSize={16} />
          <Label order={1} text={`"${shown.quote}"`} size={new UDim2(1, -4, 0, 16)} color={GREY} textSize={11} body />
          <Label
            order={2}
            size={new UDim2(1, -4, 0, 16)}
            textSize={11}
            color={PUTTY}
            mono
            text={`${shown.health} HP  •  ${shown.walk}/${shown.sprint} SPD  •  ${string.rep("★", shown.stars)}${string.rep("☆", 5 - shown.stars)}`}
          />
          <Divider order={3} />
          {shown.passive !== undefined && <Label order={4} text={`PASSIVE: ${shown.passive}`} size={new UDim2(1, -4, 0, 28)} color={BLUE} textSize={11} body />}
          {shown.abilities.map((a, i) => (
            <Label
              key={`${shown.id}${i}`}
              order={5 + i}
              size={new UDim2(1, -4, 0, 30)}
              textSize={11}
              color={PUTTY}
              body
              text={`${a.name}${a.lmsOnly ? " [LMS]" : ""} (${a.cooldown}s${a.cost !== undefined ? `, ${a.cost}c` : ""}) — ${a.info}`}
            />
          ))}
        </ScrollList>

        <Label
          text={mine.size() > 0 ? "IDENTITY SKIN" : "IDENTITY SKIN (MORE IN SHOP)"}
          size={new UDim2(1, 0, 0, 14)}
          position={new UDim2(0, 0, 1, -104)}
          textSize={9}
          color={GREY}
          mono
        />
        <scrollingframe
          Position={new UDim2(0, 0, 1, -86)}
          Size={new UDim2(1, 0, 0, 42)}
          BackgroundTransparency={1}
          BorderSizePixel={0}
          ScrollBarThickness={2}
          ScrollBarImageColor3={BORDER}
          CanvasSize={new UDim2()}
          AutomaticCanvasSize={Enum.AutomaticSize.X}
          ScrollingDirection={Enum.ScrollingDirection.X}
        >
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Button
            order={0}
            text="Default"
            size={UDim2.fromOffset(88, 34)}
            color={BG_BASE}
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
              size={UDim2.fromOffset(104, 34)}
              color={BG_BASE}
              borderColor={wearing === skin.id ? accent : BORDER}
              textColor={wearing === skin.id ? WHITE : PUTTY}
              onClick={() => send("wear", skin.id, shown.id)}
            />
          ))}
        </scrollingframe>

        <Button
          size={new UDim2(1, 0, 0, 34)}
          position={new UDim2(0, 0, 1, -34)}
          color={shown.id === equipped ? BG_BASE : accent}
          borderColor={shown.id === equipped ? BORDER : accent}
          textColor={shown.id === equipped ? GREY : WHITE}
          text={!owned ? `Unlock for ${shown.price} PP` : shown.id === equipped ? "EQUIPPED" : "EQUIP"}
          mono
          onClick={() => send(owned ? "equip" : "unlock", shown.id)}
        />
      </Panel>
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
        <uigridlayout CellSize={UDim2.fromOffset(204, 54)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {mine.map((emote, i) => {
          const onWheel = wheel.includes(emote.id);
          return (
            <Button
              key={emote.id}
              order={i}
              size={new UDim2()}
              text={`${emote.text}${onWheel ? "\n[ON WHEEL]" : ""}`}
              color={onWheel ? BG_ELEVATED : BG_SURFACE}
              borderColor={onWheel ? BLUE : BORDER}
              textColor={onWheel ? WHITE : PUTTY}
              onClick={() => send("wheel", emote.id)}
            />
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
      <TabBar
        tabs={[
          { id: "skins", label: "Identity Skins", accent: BLUE },
          { id: "emotes", label: "Emotes", accent: GOLD },
        ]}
        current={tab}
        onSelect={setTab}
        tabWidth={128}
      />
      <ScrollList key={tab} position={UDim2.fromOffset(0, 40)} size={new UDim2(1, 0, 1, -40)}>
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {stock.map((item, i) => (
          <Panel key={item.id} order={i} size={new UDim2(1, -6, 0, 64)} padding={0}>
            <Label text={item.name} size={UDim2.fromOffset(260, 18)} position={UDim2.fromOffset(10, 7)} textSize={14} />
            <Label text={item.sub} size={UDim2.fromOffset(300, 14)} position={UDim2.fromOffset(10, 25)} textSize={11} color={PUTTY} body />
            <Label
              text={item.lore ? `${item.tags.join(" · ")}  //  ${item.lore}` : item.tags.join(" · ")}
              size={new UDim2(1, -150, 0, 14)}
              position={UDim2.fromOffset(10, 43)}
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
              Font={FONT_MONO}
              TextSize={11}
              TextColor3={item.owned ? GREY : WHITE}
              Text={item.owned ? "OWNED" : `${item.price} PP`}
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
        ))}
      </ScrollList>
    </frame>
  );
}
