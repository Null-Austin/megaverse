import React, { useEffect, useRef, useState } from "@rbxts/react";
import { Players, ReplicatedStorage, RunService, Workspace } from "@rbxts/services";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { ITEMS } from "shared/game/items";
import { getMatch } from "shared/game/net";
import { useScale } from "../components/use-scale";

const player = Players.LocalPlayer;
const match = getMatch();

const WHITE = Color3.fromRGB(240, 240, 240);
const GREY = Color3.fromRGB(150, 150, 150);
const DARK = Color3.fromRGB(14, 14, 16);
const CARD = Color3.fromRGB(34, 34, 38);
const RED = Color3.fromRGB(200, 45, 45);
const BLUE = Color3.fromRGB(70, 170, 235);
const GOLD = Color3.fromRGB(255, 205, 90);

type Page = "characters" | "inventory" | "shop";

function send(kind: string, id: string, slot?: number) {
  (ReplicatedStorage.WaitForChild("Profile") as RemoteEvent).FireServer(kind, id, slot);
}

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;

interface LabelProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  textSize?: number;
  color?: Color3;
  order?: number;
  center?: boolean;
}

function Label(props: LabelProps) {
  return (
    <textlabel BackgroundTransparency={1} Size={props.size} Position={props.position} LayoutOrder={props.order}
      Font={Enum.Font.GothamBold} Text={props.text} TextSize={props.textSize ?? 14} TextColor3={props.color ?? WHITE} TextWrapped={true}
      TextXAlignment={props.center ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left} />
  );
}

interface ButtonProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  color?: Color3;
  order?: number;
  onClick: () => void;
}

function Button(props: ButtonProps) {
  return (
    <textbutton Size={props.size} Position={props.position} LayoutOrder={props.order} BorderSizePixel={0}
      BackgroundColor3={props.color ?? CARD} Font={Enum.Font.GothamBold} TextSize={14} TextColor3={WHITE} Text={props.text}
      Event={{ Activated: props.onClick }}>
      <uicorner CornerRadius={new UDim(0, 4)} />
    </textbutton>
  );
}

function CharacterPage() {
  const [side, setSide] = useState<Side>("survivor");
  const [viewing, setViewing] = useState<string>();
  const list = charactersFor(side);
  const equipped = attr(side === "killer" ? "EquipKiller" : "EquipSurvivor", "");
  const shown: CharacterDef = list.find((c) => c.id === viewing) ?? getCharacter(equipped) ?? list[0];
  const owned = shown.price === 0 || attr("Owned", "").split(",").includes(shown.id);
  const accent = side === "killer" ? RED : BLUE;

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <Button text="Survivors" size={UDim2.fromOffset(130, 30)} color={side === "survivor" ? BLUE : CARD} onClick={() => setSide("survivor")} />
      <Button text="Killers" size={UDim2.fromOffset(130, 30)} position={UDim2.fromOffset(136, 0)} color={side === "killer" ? RED : CARD}
        onClick={() => setSide("killer")} />

      {/* cards */}
      <scrollingframe Position={UDim2.fromOffset(0, 40)} Size={new UDim2(0, 270, 1, -40)} BackgroundTransparency={1}
        ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
        <uigridlayout CellSize={UDim2.fromOffset(126, 110)} CellPadding={UDim2.fromOffset(8, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {list.map((def, i) => (
          <textbutton key={def.id} LayoutOrder={i} Text="" BackgroundColor3={CARD} BorderSizePixel={0}
            Event={{ Activated: () => setViewing(def.id) }}>
            <uistroke Color={def.id === shown.id ? accent : CARD} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <Label text={def.name} size={new UDim2(1, 0, 0, 24)} position={UDim2.fromOffset(0, 34)} textSize={18} center />
            <Label text={def.style} size={new UDim2(1, 0, 0, 16)} position={UDim2.fromOffset(0, 60)} textSize={11} color={GREY} center />
            {def.id === equipped && <Label text="EQUIPPED" size={new UDim2(1, 0, 0, 16)} position={UDim2.fromOffset(0, 4)} textSize={11} color={GOLD} center />}
          </textbutton>
        ))}
      </scrollingframe>

      {/* info about the picked one */}
      <frame Position={UDim2.fromOffset(284, 0)} Size={new UDim2(1, -284, 1, 0)} BackgroundColor3={CARD} BorderSizePixel={0}>
        <uipadding PaddingTop={new UDim(0, 10)} PaddingBottom={new UDim(0, 10)} PaddingLeft={new UDim(0, 12)} PaddingRight={new UDim(0, 12)} />
        <scrollingframe Size={new UDim2(1, 0, 1, -44)} BackgroundTransparency={1} ScrollBarThickness={4} CanvasSize={new UDim2()}
          AutomaticCanvasSize={Enum.AutomaticSize.Y}>
          <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <Label order={1} text={shown.name} size={new UDim2(1, -8, 0, 28)} textSize={24} />
          <Label order={2} text={`"${shown.quote}"`} size={new UDim2(1, -8, 0, 20)} color={GREY} textSize={13} />
          <Label order={3} size={new UDim2(1, -8, 0, 20)} textSize={13}
            text={`${string.rep("★", shown.stars)}${string.rep("☆", 5 - shown.stars)}   ${shown.health} HP   speed ${shown.walk}/${shown.sprint}`} />
          {shown.passive !== undefined && <Label order={4} text={shown.passive} size={new UDim2(1, -8, 0, 32)} color={BLUE} textSize={12} />}
          {shown.abilities.map((a, i) => (
            <Label key={`${shown.id}${i}`} order={5 + i} size={new UDim2(1, -8, 0, 36)} textSize={12}
              text={`${a.name}${a.lmsOnly ? " [LMS]" : ""} (${a.cooldown}s${a.cost !== undefined ? `, ${a.cost}c` : ""}) - ${a.info}`} />
          ))}
        </scrollingframe>
        <Button size={new UDim2(1, 0, 0, 36)} position={new UDim2(0, 0, 1, -36)}
          color={shown.id === equipped ? DARK : accent}
          text={!owned ? `Unlock for ${shown.price} PP` : shown.id === equipped ? "Equipped" : "Equip"}
          onClick={() => send(owned ? "equip" : "unlock", shown.id)} />
      </frame>
    </frame>
  );
}

function ItemList({ shop }: { shop: boolean }) {
  const slots = [attr("Slot0", ""), attr("Slot1", "")];
  const points = attr("Points", 0);
  const list = shop ? ITEMS : ITEMS.filter((i) => attr(`Item_${i.id}`, 0) > 0 || slots.includes(i.id));

  return (
    <scrollingframe Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} ScrollBarThickness={4} CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}>
      <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {!shop && <Label order={0} size={new UDim2(1, 0, 0, 22)} color={GREY}
        text={list.size() > 0 ? "Put up to two in your slots. Survivors only, used up when you use them." : "Nothing yet. Check the shop."} />}
      {list.map((item, i) => {
        const count = attr(`Item_${item.id}`, 0);
        return (
          <frame key={item.id} LayoutOrder={i + 1} Size={new UDim2(1, -8, 0, 60)} BackgroundColor3={CARD} BorderSizePixel={0}>
            <Label text={`${item.name}   x${count}`} size={new UDim2(1, -220, 0, 22)} position={UDim2.fromOffset(10, 6)} textSize={15} />
            <Label text={item.info} size={new UDim2(1, -220, 0, 28)} position={UDim2.fromOffset(10, 28)} textSize={12} color={GREY} />
            {shop ? (
              <Button text={`${item.price} PP`} size={UDim2.fromOffset(110, 36)} position={new UDim2(1, -120, 0, 12)}
                color={points >= item.price ? BLUE : DARK} onClick={() => send("buy", item.id)} />
            ) : (
              <frame BackgroundTransparency={1} Position={new UDim2(1, -200, 0, 12)} Size={UDim2.fromOffset(190, 36)}>
                {[0, 1].map((slot) => (
                  <Button key={`s${slot}`} size={UDim2.fromOffset(92, 36)} position={UDim2.fromOffset(slot * 98, 0)}
                    text={slots[slot] === item.id ? `In slot ${slot + 1}` : `Slot ${slot + 1}`}
                    color={slots[slot] === item.id ? BLUE : DARK}
                    onClick={() => send("slot", slots[slot] === item.id ? "" : item.id, slot)} />
                ))}
              </frame>
            )}
          </frame>
        );
      })}
    </scrollingframe>
  );
}

export function Menu() {
  const [page, setPage] = useState<Page>();
  const [, redraw] = useState(0);
  const lastPhase = useRef<string>();
  const scale = useScale(760, 500, 0.3, 1.2);

  useEffect(() => {
    let waited = 0;
    const beat = RunService.Heartbeat.Connect((dt) => {
      waited += dt;
      if (waited < 0.2) return;
      waited = 0;
      redraw((n) => n + 1);
    });
    return () => beat.Disconnect();
  }, []);

  const phase = match.GetAttribute("Phase") as string | undefined;
  const playing = player.GetAttribute("Role") !== "spectator" && (phase === "intro" || phase === "loading" || phase === "round");

  // pops up when intermission starts, gets out of the way when you're in a round
  useEffect(() => {
    if (phase === lastPhase.current) return;
    lastPhase.current = phase;
    if (phase === "intermission") setPage("characters");
    else if (phase === "intro") setPage(undefined);
  });

  if (playing) return <></>;

  const pages: [Page, string][] = [["characters", "Characters"], ["inventory", "Inventory"], ["shop", "Shop"]];
  const endsAt = match.GetAttribute("EndsAt") as number | undefined;

  return (
    <screengui key="Menu" ResetOnSpawn={false} DisplayOrder={5} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* left rail */}
      <frame AnchorPoint={new Vector2(0, 0.5)} Position={new UDim2(0, 12, 0.5, 0)} Size={UDim2.fromOffset(110, 132)} BackgroundTransparency={1}>
        <uiscale Scale={math.max(0.7, scale)} />
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {pages.map(([id, label], i) => (
          <Button key={id} order={i} text={label} size={UDim2.fromOffset(110, 40)} color={page === id ? BLUE : DARK}
            onClick={() => setPage(page === id ? undefined : id)} />
        ))}
      </frame>

      {page !== undefined && (
        <frame AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.55)} Size={UDim2.fromOffset(620, 380)}
          BackgroundColor3={DARK} BackgroundTransparency={0.05} BorderSizePixel={0} Active={true}>
          <uiscale Scale={scale} />
          <uicorner CornerRadius={new UDim(0, 8)} />
          <Label text={phase === "intermission" && endsAt !== undefined ? `Round starts in ${math.max(0, math.ceil(endsAt - Workspace.GetServerTimeNow()))}` : "Lobby"}
            size={new UDim2(1, -200, 0, 24)} position={UDim2.fromOffset(14, 8)} textSize={16} />
          <Label text={`${attr("Points", 0)} PP`} size={UDim2.fromOffset(120, 24)} position={new UDim2(1, -180, 0, 8)} color={GOLD} textSize={16} />
          <Button text="X" size={UDim2.fromOffset(30, 26)} position={new UDim2(1, -40, 0, 8)} onClick={() => setPage(undefined)} />

          <frame BackgroundTransparency={1} Position={UDim2.fromOffset(12, 42)} Size={new UDim2(1, -24, 1, -54)}>
            {page === "characters" && <CharacterPage />}
            {page === "inventory" && <ItemList key="inv" shop={false} />}
            {page === "shop" && <ItemList key="shop" shop={true} />}
          </frame>
        </frame>
      )}
    </screengui>
  );
}
