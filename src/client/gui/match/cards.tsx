// The player cards from the sketch page: effects on top, picture, name, @username, health.
import React, { useEffect, useRef } from "@rbxts/react";
import { Players, StarterGui, Workspace } from "@rbxts/services";
import { getCharacter } from "shared/game/characters";
import { getMatch } from "shared/game/net";
import { hasStatus, type StatusName } from "shared/game/status";
import { useStage } from "../components/use-scale";
import { Portrait } from "../common/paper";
import { BG_BASE, BG_VOID, BORDER, FONT_DISPLAY, FONT_HAND, GOLD, GREEN, GREY, PUTTY, RED, WHITE, BLUE } from "../common/theme";

const player = Players.LocalPlayer;
const match = getMatch();

const EFFECTS: [StatusName, string, Color3][] = [
  ["Stun", "STUN", GOLD],
  ["Ragdoll", "DOWN", GOLD],
  ["Slow", "SLOW", PUTTY],
  ["Speed", "FAST", BLUE],
  ["Invincible", "SAFE", WHITE],
  ["Invis", "HID", GREY],
  ["Strength", "STR", RED],
];

interface Card {
  userId: number;
  user: string;
  id: string;
  health: number;
  effects: [StatusName, string, Color3][];
  gone?: "DEAD" | "ESCAPED";
}

function read(p: Player, viewerIsKiller: boolean): Card | undefined {
  const character = p.Character;
  const id = character?.GetAttribute("CharacterId");
  const humanoid = character?.FindFirstChildOfClass("Humanoid");
  if (!character || !humanoid || !typeIs(id, "string")) return undefined;
  return {
    userId: p.UserId,
    user: p.Name,
    id,
    health: math.clamp(humanoid.Health / humanoid.MaxHealth, 0, 1),
    // the killer doesn't get to read survivor buffs off a card
    effects: viewerIsKiller ? [] : EFFECTS.filter(([name]) => hasStatus(character, name)),
  };
}

function Line(props: { text: string; y: number; x: number; size: number; color: Color3; font?: Enum.Font }) {
  return (
    <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(props.x, props.y)} Size={new UDim2(1, -props.x - 6, 0, props.size)}
      Font={props.font ?? FONT_HAND} Text={props.text} TextSize={props.size} TextColor3={props.color}
      TextXAlignment={Enum.TextXAlignment.Left} TextTruncate={Enum.TextTruncate.AtEnd} />
  );
}

function PlayerCard({ card, killer, small, order }: { card: Card; killer: boolean; small: boolean; order: number }) {
  const def = getCharacter(card.id);
  const pic = small ? 40 : 58;
  const x = pic + 16;
  const dim = card.gone !== undefined;
  return (
    <frame LayoutOrder={order} Size={UDim2.fromOffset(small ? 184 : 230, small ? 50 : 76)} BackgroundColor3={BG_BASE}
      BackgroundTransparency={dim ? 0.5 : 0.08} BorderSizePixel={0}>
      <uicorner CornerRadius={new UDim(0, 6)} />
      <uistroke Color={killer ? RED : BORDER} Thickness={killer ? 2 : 1} />
      <Portrait id={card.id} size={pic} position={new UDim2(0, 6, 1, -pic - (small ? 5 : 6))} />
      <Line text={def?.name ?? card.id} x={x} y={small ? 2 : 6} size={small ? 18 : 22} color={dim ? GREY : WHITE} />
      <Line text={`@${card.user}`} x={x} y={small ? 20 : 29} size={small ? 13 : 15} color={GREY} />
      <frame Position={UDim2.fromOffset(x, small ? 34 : 46)} Size={new UDim2(1, -x - 8, 0, 1)} BackgroundColor3={BORDER} BorderSizePixel={0} />
      {killer ? (
        <Line text={(def?.style ?? "Killer").upper()} x={x} y={small ? 36 : 52} size={small ? 12 : 16} color={RED} font={FONT_DISPLAY} />
      ) : dim ? (
        <Line text={card.gone!} x={x} y={small ? 36 : 52} size={small ? 12 : 16} color={card.gone === "DEAD" ? RED : GREEN} font={FONT_DISPLAY} />
      ) : (
        <frame Position={UDim2.fromOffset(x, small ? 39 : 56)} Size={new UDim2(1, -x - 8, 0, small ? 6 : 9)}
          BackgroundColor3={BG_VOID} BorderSizePixel={0}>
          <frame Size={UDim2.fromScale(card.health, 1)} BackgroundColor3={card.health > 0.35 ? GREEN : RED} BorderSizePixel={0} />
        </frame>
      )}
      {/* "effects", tucked into the top corner like the drawing */}
      <frame AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -4, 0, 3)} Size={UDim2.fromOffset(100, 13)} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} HorizontalAlignment={Enum.HorizontalAlignment.Right} Padding={new UDim(0, 2)} />
        {card.effects.map(([name, label, color]) => (
          <textlabel key={name} Size={UDim2.fromOffset(32, 13)} BackgroundColor3={BG_VOID} BorderSizePixel={0} Font={FONT_DISPLAY}
            Text={label} TextSize={11} TextColor3={color} />
        ))}
      </frame>
    </frame>
  );
}

export function PlayerCards() {
  const stage = useStage();
  const roster = useRef(new Map<number, Card>());
  const live = match.GetAttribute("Phase") === "round";

  // the cards replace the roblox player list while a round is on
  useEffect(() => {
    if (!live) return;
    pcall(() => StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false));
    return () => {
      pcall(() => StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, true));
    };
  }, [live]);

  if (!live) {
    roster.current.clear();
    return <></>;
  }

  const viewerIsKiller = player.GetAttribute("Role") === "killer";
  let killer: Card | undefined;
  const seen = new Set<number>();
  for (const p of Players.GetPlayers()) {
    const role = p.GetAttribute("Role");
    if (role === "killer") killer = read(p, false);
    if (role !== "survivor" || p.GetAttribute("Escaped") === true) continue;
    const card = read(p, viewerIsKiller);
    if (card && card.health > 0) {
      roster.current.set(p.UserId, card);
      seen.add(p.UserId);
    }
  }

  const survivors: Card[] = [];
  for (const [userId, card] of roster.current) {
    if (seen.has(userId)) survivors.push(card);
    else {
      const escaped = Players.GetPlayerByUserId(userId)?.GetAttribute("Escaped") === true;
      survivors.push({ ...card, health: 0, effects: [], gone: escaped ? "ESCAPED" : "DEAD" });
    }
  }
  survivors.sort((a, b) => a.userId < b.userId);

  const small = stage.touch || stage.height < 700 || survivors.size() > 5;
  return (
    <frame AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -10, 0, stage.top + 8)} Size={UDim2.fromOffset(230, 600)}
      BackgroundTransparency={1}>
      <uilistlayout Padding={new UDim(0, small ? 4 : 6)} HorizontalAlignment={Enum.HorizontalAlignment.Right} SortOrder={Enum.SortOrder.LayoutOrder} />
      {killer && <PlayerCard key="killer" card={killer} killer={true} small={small} order={0} />}
      {killer && <frame key="gap" LayoutOrder={1} Size={UDim2.fromOffset(10, 4)} BackgroundTransparency={1} />}
      {survivors.map((card, i) => (
        <PlayerCard key={`s${card.userId}`} card={card} killer={false} small={small} order={i + 2} />
      ))}
    </frame>
  );
}
