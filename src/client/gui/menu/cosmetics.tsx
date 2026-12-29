import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import { emotes } from "shared/animations";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { WHEEL_SIZE } from "shared/game/emote-shop";
import { SKINS, skinsFor, type SkinDef } from "shared/game/skins";
import { sparkle } from "../common/confetti";
import { BLUE, CARD, DARK, GOLD, GREY, RED } from "../common/theme";
import { Button, Label } from "../common/widgets";

// what the lobby inventory and shop show. cosmetics only, pickups live in the match

const player = Players.LocalPlayer;

function send(kind: string, id: string, value?: string) {
  (ReplicatedStorage.WaitForChild("Profile") as RemoteEvent).FireServer(kind, id, value);
}

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;
const list = (name: string) => attr(name, "").split(",");

function Swatches({ skin, position }: { skin: SkinDef; position: UDim2 }) {
  return (
    <frame Position={position} Size={UDim2.fromOffset(80, 14)} BackgroundTransparency={1}>
      <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 3)} />
      {skin.swap.map(([, to], i) =>
        i < 4 ? <frame key={`c${i}`} Size={UDim2.fromOffset(14, 14)} BorderSizePixel={1} BackgroundColor3={Color3.fromRGB(...to)} /> : undefined,
      )}
    </frame>
  );
}

function Tabs<T extends string>({ tabs, current, pick }: { tabs: [T, string, Color3][]; current: T; pick: (tab: T) => void }) {
  return (
    <frame Size={new UDim2(1, 0, 0, 30)} BackgroundTransparency={1}>
      <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {tabs.map(([id, label, color], i) => (
        <Button key={id} order={i} text={label} size={UDim2.fromOffset(120, 30)} color={current === id ? color : CARD} onClick={() => pick(id)} />
      ))}
    </frame>
  );
}

function Scroll({ children, position, size }: React.PropsWithChildren<{ position?: UDim2; size: UDim2 }>) {
  return (
    <scrollingframe Position={position} Size={size} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={4}
      CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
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
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 38)} Size={new UDim2(1, 0, 1, -38)}>
      <Scroll size={new UDim2(0, 270, 1, 0)}>
        <uigridlayout CellSize={UDim2.fromOffset(126, 100)} CellPadding={UDim2.fromOffset(8, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {all.map((def, i) => (
          <textbutton key={def.id} LayoutOrder={i} Text="" BackgroundColor3={CARD} BorderSizePixel={0}
            Event={{ Activated: () => setViewing(def.id) }}>
            <uicorner CornerRadius={new UDim(0, 6)} />
            <uistroke Color={def.id === shown.id ? accent : CARD} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <Label text={def.name} size={new UDim2(1, 0, 0, 24)} position={UDim2.fromOffset(0, 30)} textSize={18} center />
            <Label text={def.style} size={new UDim2(1, 0, 0, 16)} position={UDim2.fromOffset(0, 56)} textSize={11} color={GREY} center />
            {def.id === equipped && <Label text="EQUIPPED" size={new UDim2(1, 0, 0, 16)} position={UDim2.fromOffset(0, 6)} textSize={11} color={GOLD} center />}
          </textbutton>
        ))}
      </Scroll>

      <frame Position={UDim2.fromOffset(284, 0)} Size={new UDim2(1, -284, 1, 0)} BackgroundColor3={CARD} BorderSizePixel={0}>
        <uicorner CornerRadius={new UDim(0, 6)} />
        <uipadding PaddingTop={new UDim(0, 8)} PaddingBottom={new UDim(0, 8)} PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
        <Scroll size={new UDim2(1, 0, 1, -114)}>
          <uilistlayout Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Label order={1} text={shown.name} size={new UDim2(1, -8, 0, 26)} textSize={22} />
          <Label order={2} text={`"${shown.quote}"`} size={new UDim2(1, -8, 0, 18)} color={GREY} textSize={12} />
          <Label order={3} size={new UDim2(1, -8, 0, 18)} textSize={12}
            text={`${string.rep("★", shown.stars)}${string.rep("☆", 5 - shown.stars)}   ${shown.health} HP   speed ${shown.walk}/${shown.sprint}`} />
          {shown.passive !== undefined && <Label order={4} text={shown.passive} size={new UDim2(1, -8, 0, 30)} color={BLUE} textSize={11} />}
          {shown.abilities.map((a, i) => (
            <Label key={`${shown.id}${i}`} order={5 + i} size={new UDim2(1, -8, 0, 32)} textSize={11}
              text={`${a.name}${a.lmsOnly ? " [LMS]" : ""} (${a.cooldown}s${a.cost !== undefined ? `, ${a.cost}c` : ""}) - ${a.info}`} />
          ))}
        </Scroll>

        <Label text={mine.size() > 0 ? "Skin" : "Skin (more in the shop)"} size={new UDim2(1, 0, 0, 16)} position={new UDim2(0, 0, 1, -110)}
          textSize={12} color={GREY} />
        <scrollingframe Position={new UDim2(0, 0, 1, -92)} Size={new UDim2(1, 0, 0, 50)} BackgroundTransparency={1} BorderSizePixel={0}
          ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.X} ScrollingDirection={Enum.ScrollingDirection.X}>
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Button order={0} text="Default" size={UDim2.fromOffset(90, 40)} color={wearing === "" ? accent : DARK} onClick={() => send("wear", "", shown.id)} />
          {mine.map((skin, i) => (
            <Button key={skin.id} order={i + 1} text={skin.name} textSize={12} size={UDim2.fromOffset(100, 40)}
              color={wearing === skin.id ? accent : DARK} onClick={() => send("wear", skin.id, shown.id)} />
          ))}
        </scrollingframe>
        <Button size={new UDim2(1, 0, 0, 36)} position={new UDim2(0, 0, 1, -36)} color={shown.id === equipped ? DARK : accent}
          text={!owned ? `Unlock for ${shown.price} PP` : shown.id === equipped ? "Equipped" : "Equip"}
          onClick={() => send(owned ? "equip" : "unlock", shown.id)} />
      </frame>
    </frame>
  );
}

function MyEmotes() {
  const have = list("Emotes");
  const wheel = list("Wheel").filter((id) => id !== "");
  const mine = emotes.filter((e) => have.includes(e.id));

  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 38)} Size={new UDim2(1, 0, 1, -38)}>
      <Label text={`Emote wheel ${wheel.size()}/${WHEEL_SIZE}. Click to put one on or take it off (B in game).`} size={new UDim2(1, 0, 0, 20)}
        textSize={13} color={GREY} />
      <Scroll position={UDim2.fromOffset(0, 28)} size={new UDim2(1, 0, 1, -28)}>
        <uigridlayout CellSize={UDim2.fromOffset(190, 64)} CellPadding={UDim2.fromOffset(8, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {mine.map((emote, i) => (
          <Button key={emote.id} order={i} size={new UDim2()} text={`${emote.text}${wheel.includes(emote.id) ? "\non wheel" : ""}`}
            color={wheel.includes(emote.id) ? BLUE : CARD} onClick={() => send("wheel", emote.id)} />
        ))}
      </Scroll>
    </frame>
  );
}

export function InventoryPage() {
  const [tab, setTab] = useState<"survivor" | "killer" | "emotes">("survivor");

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <Tabs tabs={[["survivor", "Survivors", BLUE], ["killer", "Killers", RED], ["emotes", "Emotes", BLUE]]} current={tab} pick={setTab} />
      {tab === "emotes" ? <MyEmotes /> : <Characters key={tab} side={tab} />}
    </frame>
  );
}

interface Listing {
  id: string;
  name: string;
  sub: string;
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
      ? SKINS.map((s) => ({ id: s.id, name: s.name, sub: s.character, price: s.price, owned: list("Skins").includes(s.id), skin: s, buy: "buySkin" }))
      : emotes
          .filter((e) => e.price > 0)
          .map((e) => ({ id: e.id, name: e.text, sub: "emote", price: e.price, owned: list("Emotes").includes(e.id), buy: "buyEmote" }));

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <Tabs tabs={[["skins", "Skins", BLUE], ["emotes", "Emotes", BLUE]]} current={tab} pick={setTab} />
      <Scroll key={tab} position={UDim2.fromOffset(0, 38)} size={new UDim2(1, 0, 1, -38)}>
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {stock.map((item, i) => (
          <frame key={item.id} LayoutOrder={i} Size={new UDim2(1, -8, 0, 52)} BackgroundColor3={CARD} BorderSizePixel={0}>
            <uicorner CornerRadius={new UDim(0, 6)} />
            <Label text={item.name} size={UDim2.fromOffset(220, 22)} position={UDim2.fromOffset(10, 6)} textSize={15} />
            <Label text={item.sub} size={UDim2.fromOffset(220, 16)} position={UDim2.fromOffset(10, 30)} textSize={11} color={GREY} />
            {item.skin && <Swatches skin={item.skin} position={UDim2.fromOffset(240, 19)} />}
            <textbutton AnchorPoint={new Vector2(1, 0.5)} Position={new UDim2(1, -10, 0.5, 0)} Size={UDim2.fromOffset(110, 36)}
              BorderSizePixel={0} Font={Enum.Font.GothamBold} TextSize={14} TextColor3={item.owned ? GREY : new Color3(1, 1, 1)}
              Text={item.owned ? "Owned" : `${item.price} PP`} BackgroundColor3={!item.owned && points >= item.price ? BLUE : DARK}
              Event={{
                Activated: (button: TextButton) => {
                  if (item.owned || points < item.price) return;
                  sparkle(button);
                  send(item.buy, item.id);
                },
              }}>
              <uicorner CornerRadius={new UDim(0, 6)} />
            </textbutton>
          </frame>
        ))}
      </Scroll>
    </frame>
  );
}
