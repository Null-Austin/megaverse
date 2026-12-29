import React, { useEffect, useRef, useState } from "@rbxts/react";
import { Players, RunService, UserInputService, Workspace } from "@rbxts/services";
import { useScale } from "../components/use-scale";
import { charactersFor, getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { getActionRemote, getEffectRemote, getMatch } from "shared/game/net";

const player = Players.LocalPlayer;
const match = getMatch();
const action = getActionRemote();

const WHITE = Color3.fromRGB(240, 240, 240);
const GREY = Color3.fromRGB(150, 150, 150);
const PANEL = Color3.fromRGB(14, 14, 16);
const RED = Color3.fromRGB(200, 45, 45);
const BLUE = Color3.fromRGB(70, 170, 235);

const KEYS: Record<Side, [string, Enum.KeyCode | Enum.UserInputType, Enum.KeyCode][]> = {
  killer: [
    ["M1", Enum.UserInputType.MouseButton1, Enum.KeyCode.ButtonR2],
    ["Q", Enum.KeyCode.Q, Enum.KeyCode.ButtonX],
    ["E", Enum.KeyCode.E, Enum.KeyCode.ButtonY],
    ["R", Enum.KeyCode.R, Enum.KeyCode.ButtonR1],
  ],
  survivor: [
    ["Q", Enum.KeyCode.Q, Enum.KeyCode.ButtonX],
    ["E", Enum.KeyCode.E, Enum.KeyCode.ButtonY],
    ["R", Enum.KeyCode.R, Enum.KeyCode.ButtonR1],
  ],
};

function myCharacter(): CharacterDef | undefined {
  return getCharacter(player.Character?.GetAttribute("CharacterId"));
}

function use(slot: number) {
  const camera = Workspace.CurrentCamera;
  if (camera) action.FireServer("ability", slot, camera.CFrame.LookVector);
}

interface TextProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  textSize?: number;
  color?: Color3;
  order?: number;
  align?: Enum.TextXAlignment;
  wrap?: boolean;
}

function Text(props: TextProps) {
  return (
    <textlabel
      BackgroundTransparency={1}
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      Font={Enum.Font.GothamBold}
      Text={props.text}
      TextSize={props.textSize ?? 16}
      TextColor3={props.color ?? WHITE}
      TextStrokeTransparency={0.5}
      TextXAlignment={props.align}
      TextWrapped={props.wrap}
    />
  );
}

function clock(seconds: number) {
  const s = math.max(0, math.ceil(seconds));
  return string.format("%d:%02d", math.floor(s / 60), s % 60);
}

// every hud panel shrinks by the same amount on small screens
function Scaled() {
  return <uiscale Scale={useScale(1000, 600, 0.55)} />;
}

function TopBar() {
  const phase = match.GetAttribute("Phase") as string | undefined;
  const endsAt = match.GetAttribute("EndsAt") as number | undefined;
  const left = endsAt !== undefined ? endsAt - Workspace.GetServerTimeNow() : 0;

  let title = "";
  if (phase === "waiting") title = "Waiting for one more player";
  else if (phase === "intermission") title = "Intermission";
  else if (phase === "select") {
    const killer = match.GetAttribute("Killer");
    title = killer === "Nobody" ? "Test round (no killer)" : `${killer} is the killer`;
  }
  else if (phase === "loading") title = "Loading map...";
  else if (match.GetAttribute("LMS") === true) title = match.GetAttribute("LMSName") as string;

  const tokens = match.GetAttribute("Tokens") as number | undefined;
  const needed = match.GetAttribute("TokensNeeded") as number | undefined;
  const open = match.GetAttribute("ExitsOpen") === true;

  return (
    <frame BackgroundTransparency={1} AnchorPoint={new Vector2(0.5, 0)} Position={new UDim2(0.5, 0, 0, 58)} Size={UDim2.fromOffset(420, 90)}>
      <Scaled />
      <uilistlayout HorizontalAlignment={Enum.HorizontalAlignment.Center} SortOrder={Enum.SortOrder.LayoutOrder} />
      {title !== "" && <Text order={1} text={title} size={new UDim2(1, 0, 0, 22)} textSize={18} />}
      {endsAt !== undefined && <Text order={2} text={clock(left)} size={new UDim2(1, 0, 0, 36)} textSize={32} />}
      {phase === "round" && tokens !== undefined && (
        <Text order={3} size={new UDim2(1, 0, 0, 20)} textSize={14} color={GREY}
          text={open ? "EXITS OPEN" : `Mega Tokens ${tokens}/${needed}`} />
      )}
    </frame>
  );
}

function Select() {
  const role = player.GetAttribute("Role") as Side | "spectator";
  if (match.GetAttribute("Phase") !== "select" || role === "spectator" || role === undefined) return <></>;
  const picked = player.GetAttribute("Pick");
  const options = charactersFor(role);
  const current = getCharacter(picked) ?? options[0];

  return (
    <frame AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.55)} Size={UDim2.fromOffset(520, 280)}
      BackgroundColor3={PANEL} BackgroundTransparency={0.1} BorderSizePixel={0}>
      <Scaled />
      <frame BackgroundTransparency={1} Position={UDim2.fromOffset(10, 10)} Size={new UDim2(0, 150, 1, -20)}>
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {options.map((def, i) => (
          <textbutton key={def.id} LayoutOrder={i} Size={new UDim2(1, 0, 0, 40)} BorderSizePixel={0}
            BackgroundColor3={def.id === current.id ? (role === "killer" ? RED : BLUE) : Color3.fromRGB(40, 40, 44)}
            Font={Enum.Font.GothamBold} TextSize={16} TextColor3={WHITE} Text={def.name}
            Event={{ Activated: () => action.FireServer("pick", def.id) }} />
        ))}
      </frame>
      <frame BackgroundTransparency={1} Position={UDim2.fromOffset(176, 10)} Size={new UDim2(1, -186, 1, -20)}>
        <uilistlayout Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
        <Text order={1} text={current.name} size={new UDim2(1, 0, 0, 26)} textSize={24} align={Enum.TextXAlignment.Left} />
        <Text order={2} text={`"${current.quote}"`} size={new UDim2(1, 0, 0, 30)} textSize={13} color={GREY} wrap align={Enum.TextXAlignment.Left} />
        <Text order={3} text={`${current.style}   ${string.rep("★", current.stars)}${string.rep("☆", 5 - current.stars)}   ${current.health} HP`}
          size={new UDim2(1, 0, 0, 20)} textSize={14} align={Enum.TextXAlignment.Left} />
        {current.passive !== undefined && (
          <Text order={4} text={current.passive} size={new UDim2(1, 0, 0, 20)} textSize={12} color={BLUE} wrap align={Enum.TextXAlignment.Left} />
        )}
        {current.abilities.map((a, i) => (
          <Text key={a.name} order={5 + i} size={new UDim2(1, 0, 0, 32)} textSize={12} wrap align={Enum.TextXAlignment.Left}
            text={`${a.name}${a.cost !== undefined ? ` (${a.cost}c)` : ""}${a.lmsOnly ? " [LMS]" : ""} - ${a.info}`} />
        ))}
      </frame>
    </frame>
  );
}

function Health() {
  const humanoid = player.Character?.FindFirstChildOfClass("Humanoid");
  const def = myCharacter();
  if (!humanoid || !def || match.GetAttribute("Phase") !== "round") return <></>;
  const ratio = math.clamp(humanoid.Health / humanoid.MaxHealth, 0, 1);

  return (
    <frame AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 1, -22)} Size={UDim2.fromOffset(316, 18)}
      BackgroundColor3={PANEL} BackgroundTransparency={0.3} BorderSizePixel={0}>
      <Scaled />
      <frame Size={UDim2.fromScale(ratio, 1)} BorderSizePixel={0}
        BackgroundColor3={def.side === "killer" ? RED : ratio > 0.35 ? Color3.fromRGB(90, 190, 90) : RED} />
      <Text text={`${math.ceil(humanoid.Health)} / ${math.floor(humanoid.MaxHealth)}`} size={UDim2.fromScale(1, 1)} textSize={13} />
    </frame>
  );
}

function Abilities() {
  const def = myCharacter();
  if (!def || match.GetAttribute("Phase") !== "round") return <></>;
  const lms = match.GetAttribute("LMS") === true;
  const charges = (player.GetAttribute("Charges") as number | undefined) ?? 0;
  const gamepad = UserInputService.GetLastInputType() === Enum.UserInputType.Gamepad1;

  return (
    <frame AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 0.885, -30)} Size={UDim2.fromOffset(440, 90)} BackgroundTransparency={1}>
      <Scaled />
      <uilistlayout FillDirection={Enum.FillDirection.Horizontal} HorizontalAlignment={Enum.HorizontalAlignment.Center}
        VerticalAlignment={Enum.VerticalAlignment.Bottom} Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {def.abilities.map((ability, slot) => {
        if (ability.lmsOnly && !lms) return undefined;
        const ready = (player.GetAttribute(`Cd${slot}`) as number | undefined) ?? 0;
        const len = (player.GetAttribute(`CdLen${slot}`) as number | undefined) ?? 1;
        const left = math.max(0, ready - Workspace.GetServerTimeNow());
        const broke = ability.cost !== undefined && charges < ability.cost;
        const key = KEYS[def.side][slot];

        return (
          <textbutton key={ability.name} LayoutOrder={slot} Size={UDim2.fromOffset(68, 68)} Text="" AutoButtonColor={false}
            BackgroundColor3={PANEL} BackgroundTransparency={0.2} BorderSizePixel={0} Event={{ Activated: () => use(slot) }}>
            <uistroke Color={left > 0 || broke ? GREY : WHITE} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <frame AnchorPoint={new Vector2(0, 1)} Position={UDim2.fromScale(0, 1)} Size={UDim2.fromScale(1, len > 0 ? left / len : 0)}
              BackgroundColor3={new Color3(0, 0, 0)} BackgroundTransparency={0.4} BorderSizePixel={0} />
            <Text text={ability.name} size={new UDim2(1, -4, 0, 30)} position={UDim2.fromOffset(2, 18)} textSize={11} wrap
              color={broke ? GREY : WHITE} />
            <Text text={gamepad ? key[2].Name.gsub("Button", "")[0] : key[0]} size={new UDim2(1, -6, 0, 14)} position={UDim2.fromOffset(4, 3)}
              textSize={11} color={GREY} align={Enum.TextXAlignment.Left} />
            {left > 0 && <Text text={`${math.ceil(left)}`} size={new UDim2(1, 0, 0, 18)} position={UDim2.fromOffset(0, 48)} textSize={16} />}
          </textbutton>
        );
      })}
      {/* phones have no C key */}
      {def.side === "killer" && UserInputService.TouchEnabled && (
        <textbutton LayoutOrder={9} Size={UDim2.fromOffset(68, 68)} Text="SLAM" Font={Enum.Font.GothamBold} TextSize={14}
          TextColor3={WHITE} BackgroundColor3={PANEL} BackgroundTransparency={0.2} BorderSizePixel={0}
          Event={{ Activated: () => player.SetAttribute("Slam", os.clock()) }} />
      )}
      {def.id === "Bacon" && <Text order={10} text={`${charges}c`} size={UDim2.fromOffset(34, 68)} textSize={22} color={Color3.fromRGB(255, 205, 90)} />}
    </frame>
  );
}

function Spectate() {
  const [index, setIndex] = useState<number>();
  const watching = player.GetAttribute("Role") === "spectator" && match.GetAttribute("Phase") === "round";
  const targets = Players.GetPlayers().filter((p) => p !== player && p.GetAttribute("Role") !== "spectator" && p.Character !== undefined);
  const target = watching && index !== undefined && targets.size() > 0 ? targets[index % targets.size()] : undefined;

  // only touch the camera if we're the ones who moved it
  const moved = useRef(false);
  const camera = Workspace.CurrentCamera;
  if (camera && (target || moved.current)) {
    const subject = (target ?? player).Character?.FindFirstChildOfClass("Humanoid");
    if (subject) {
      camera.CameraSubject = subject;
      moved.current = target !== undefined;
    }
  }

  if (!watching) return <></>;

  const step = (by: number) => setIndex(((index ?? 0) + by + targets.size()) % math.max(1, targets.size()));

  return (
    <frame AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 1, -40)} Size={UDim2.fromOffset(300, 34)} BackgroundTransparency={1}>
      <Scaled />
      <textbutton Size={UDim2.fromOffset(34, 34)} Text="<" Font={Enum.Font.GothamBold} TextSize={18} TextColor3={WHITE}
        BackgroundColor3={PANEL} BorderSizePixel={0} Event={{ Activated: () => step(-1) }} />
      <textbutton Position={UDim2.fromOffset(40, 0)} Size={UDim2.fromOffset(220, 34)} Font={Enum.Font.GothamBold} TextSize={14}
        TextColor3={WHITE} BackgroundColor3={PANEL} BorderSizePixel={0}
        Text={target ? target.DisplayName : "Spectate"} Event={{ Activated: () => setIndex(index === undefined ? 0 : undefined) }} />
      <textbutton Position={UDim2.fromOffset(266, 0)} Size={UDim2.fromOffset(34, 34)} Text=">" Font={Enum.Font.GothamBold} TextSize={18}
        TextColor3={WHITE} BackgroundColor3={PANEL} BorderSizePixel={0} Event={{ Activated: () => step(1) }} />
    </frame>
  );
}

export function MatchHud() {
  const [, setFrame] = useState(0);
  const [message, setMessage] = useState<{ text: string; at: number }>();
  const [flash, setFlash] = useState<{ at: number; length: number }>();

  useEffect(() => {
    // everything reads attributes, so just redraw 15 times a second
    let waited = 0;
    const beat = RunService.Heartbeat.Connect((dt) => {
      waited += dt;
      if (waited < 1 / 15) return;
      waited = 0;
      setFrame((n) => n + 1);
    });

    const remote = getEffectRemote().OnClientEvent.Connect((kind: unknown, value: unknown) => {
      if (kind === "banner" && typeIs(value, "string")) setMessage({ text: value, at: os.clock() });
      if (kind === "flash" && typeIs(value, "number")) setFlash({ at: os.clock(), length: value });
    });

    const input = UserInputService.InputBegan.Connect((key, processed) => {
      if (processed) return;
      const def = myCharacter();
      if (!def) return;
      KEYS[def.side].forEach(([, main, pad], slot) => {
        if (key.KeyCode === main || key.UserInputType === main || key.KeyCode === pad) use(slot);
      });
    });

    return () => {
      beat.Disconnect();
      remote.Disconnect();
      input.Disconnect();
    };
  }, []);

  const flashLeft = flash ? 1 - (os.clock() - flash.at) / flash.length : 0;

  return (
    <screengui key="Match" ResetOnSpawn={false} IgnoreGuiInset={true} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <TopBar />
      <Select />
      <Health />
      <Abilities />
      <Spectate />
      {message && os.clock() - message.at < 3 && (
        <Text text={message.text} size={new UDim2(1, 0, 0, 40)} position={UDim2.fromScale(0, 0.25)} textSize={28} />
      )}
      {flashLeft > 0 && (
        <frame Size={UDim2.fromScale(1, 1)} BackgroundColor3={new Color3(1, 1, 1)} BorderSizePixel={0}
          BackgroundTransparency={1 - math.min(1, flashLeft * 2)} ZIndex={10} />
      )}
    </screengui>
  );
}
