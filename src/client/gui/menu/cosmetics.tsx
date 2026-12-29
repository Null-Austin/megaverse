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
  DEFAULT_PREVIEW_IMAGE,
  FONT_MONO,
  GOLD,
  GREY,
  MUTED,
  playUiSound,
  PUTTY,
  RED,
  WHITE,
} from "../common/theme";
import { Badge, Button, Divider, Label, Panel, PreviewImage, ScrollList, Sheen, TabBar } from "../common/widgets";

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
  const shownAccent = shown.accentColor ? Color3.fromRGB(...shown.accentColor) : accent;

  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 40)} Size={new UDim2(1, 0, 1, -40)}>
      {/* Character portrait grid */}
      <ScrollList size={new UDim2(0, 266, 1, 0)}>
        <uigridlayout CellSize={UDim2.fromOffset(126, 118)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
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
              <Sheen />
              <PreviewImage
                image={DEFAULT_PREVIEW_IMAGE}
                position={UDim2.fromOffset(4, 4)}
                size={new UDim2(1, -8, 0, 62)}
                accent={cardAccent}
                overlayText={def.rigSource === "workspace" ? "WS RIG" : "DEFAULT"}
              />
              {isEquipped && (
                <Badge
                  text="EQUIPPED"
                  color={GOLD}
                  bg={BG_BASE}
                  anchor={new Vector2(1, 0)}
                  position={new UDim2(1, -7, 0, 7)}
                  size={UDim2.fromOffset(54, 15)}
                />
              )}
              <Label text={def.name} size={new UDim2(1, -12, 0, 18)} position={UDim2.fromOffset(6, 72)} textSize={14} color={WHITE} />
              <Label text={def.style} size={new UDim2(1, -12, 0, 14)} position={UDim2.fromOffset(6, 92)} textSize={10} color={GREY} mono />
            </textbutton>
          );
        })}
      </ScrollList>

      {/* Detail Inspector with framed hero preview */}
      <Panel position={UDim2.fromOffset(276, 0)} size={new UDim2(1, -276, 1, 0)} accentTop={shownAccent} padding={10}>
        <ScrollList size={new UDim2(1, 0, 1, -122)}>
          <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <frame LayoutOrder={0} Size={new UDim2(1, -4, 0, 68)} BackgroundTransparency={1}>
            <PreviewImage
              image={DEFAULT_PREVIEW_IMAGE}
              size={UDim2.fromOffset(68, 68)}
              accent={shownAccent}
              overlayText={shown.style.sub(1, 8).upper()}
            />
            <Label text={`${shown.name}`} position={UDim2.fromOffset(78, 2)} size={new UDim2(1, -80, 0, 22)} textSize={17} />
            <Label text={`"${shown.quote}"`} position={UDim2.fromOffset(78, 24)} size={new UDim2(1, -80, 0, 20)} color={GREY} textSize={11} body />
            <Label
              position={UDim2.fromOffset(78, 46)}
              size={new UDim2(1, -80, 0, 16)}
              textSize={10}
              color={PUTTY}
              mono
              text={`${shown.health} HP  •  ${shown.walk}/${shown.sprint} SPD  •  ${string.rep("★", shown.stars)}${string.rep("☆", 5 - shown.stars)}`}
            />
          </frame>
          <Divider order={1} />
          {shown.passive !== undefined && <Label order={2} text={`PASSIVE: ${shown.passive}`} size={new UDim2(1, -4, 0, 26)} color={BLUE} textSize={11} body />}
          {shown.abilities.map((a, i) => (
            <Label
              key={`${shown.id}${i}`}
              order={3 + i}
              size={new UDim2(1, -4, 0, 28)}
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
          position={new UDim2(0, 0, 1, -116)}
          textSize={9}
          color={GREY}
          mono
        />
        <scrollingframe
          Position={new UDim2(0, 0, 1, -98)}
          Size={new UDim2(1, 0, 0, 56)}
          BackgroundTransparency={1}
          BorderSizePixel={0}
          ScrollBarThickness={2}
          ScrollBarImageColor3={BORDER}
          CanvasSize={new UDim2()}
          AutomaticCanvasSize={Enum.AutomaticSize.X}
          ScrollingDirection={Enum.ScrollingDirection.X}
        >
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <textbutton
            LayoutOrder={0}
            Text=""
            Size={UDim2.fromOffset(96, 52)}
            BackgroundColor3={BG_BASE}
            BorderSizePixel={0}
            AutoButtonColor={false}
            Event={{ Activated: () => { playUiSound("click"); send("wear", "", shown.id); } }}
          >
            <uicorner CornerRadius={CORNER_CTRL} />
            <uistroke Color={wearing === "" ? shownAccent : BORDER} Thickness={wearing === "" ? 2 : 1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <PreviewImage image={DEFAULT_PREVIEW_IMAGE} position={UDim2.fromOffset(3, 3)} size={UDim2.fromOffset(46, 46)} accent={shownAccent} />
            <Label text="Default" position={UDim2.fromOffset(53, 0)} size={UDim2.fromOffset(40, 52)} textSize={10} color={wearing === "" ? WHITE : PUTTY} />
          </textbutton>
          {mine.map((skin, i) => (
            <textbutton
              key={skin.id}
              LayoutOrder={i + 1}
              Text=""
              Size={UDim2.fromOffset(118, 52)}
              BackgroundColor3={BG_BASE}
              BorderSizePixel={0}
              AutoButtonColor={false}
              Event={{ Activated: () => { playUiSound("click"); send("wear", skin.id, shown.id); } }}
            >
              <uicorner CornerRadius={CORNER_CTRL} />
              <uistroke Color={wearing === skin.id ? shownAccent : BORDER} Thickness={wearing === skin.id ? 2 : 1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
              <PreviewImage
                image={DEFAULT_PREVIEW_IMAGE}
                position={UDim2.fromOffset(3, 3)}
                size={UDim2.fromOffset(46, 46)}
                accent={skin.accentColor ? Color3.fromRGB(...skin.accentColor) : shownAccent}
              />
              <Label text={skin.name} position={UDim2.fromOffset(53, 4)} size={UDim2.fromOffset(62, 44)} textSize={10} color={wearing === skin.id ? WHITE : PUTTY} />
            </textbutton>
          ))}
        </scrollingframe>

        <Button
          size={new UDim2(1, 0, 0, 34)}
          position={new UDim2(0, 0, 1, -34)}
          color={shown.id === equipped ? BG_BASE : shownAccent}
          borderColor={shown.id === equipped ? BORDER : shownAccent}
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
              <PreviewImage image={DEFAULT_PREVIEW_IMAGE} position={UDim2.fromOffset(5, 5)} size={UDim2.fromOffset(48, 48)} accent={onWheel ? BLUE : MUTED} />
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
        {stock.map((item, i) => {
          const itemAccent = item.skin?.accentColor ? Color3.fromRGB(...item.skin.accentColor) : tab === "skins" ? BLUE : GOLD;
          return (
            <Panel key={item.id} order={i} size={new UDim2(1, -6, 0, 72)} accentLeft={itemAccent} padding={0}>
              <PreviewImage
                image={DEFAULT_PREVIEW_IMAGE}
                position={UDim2.fromOffset(10, 8)}
                size={UDim2.fromOffset(56, 56)}
                accent={itemAccent}
              />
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
          );
        })}
      </ScrollList>
    </frame>
  );
}
