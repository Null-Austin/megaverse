import React, { useEffect, useRef, useState } from "@rbxts/react";
import { Players, RunService, UserInputService, Workspace } from "@rbxts/services";
import { useStage } from "../components/use-scale";
import { art, ICONS } from "../common/art";
import { Portrait } from "../common/paper";
import { Stage } from "../common/stage";
import { cut, Hex, hexHeight, HexBar, LongHex, Plate, Token } from "../common/token";
import * as T from "../common/theme";
import { PlayerCards } from "./cards";
import { getCharacter, type CharacterDef, type Side } from "shared/game/characters";
import { getItem } from "shared/game/items";
import { optionValue } from "shared/game/options";
import { getActionRemote, getEffectRemote, getMatch } from "shared/game/net";

const player = Players.LocalPlayer;
const match = getMatch();
const action = getActionRemote();

const SLOTS = [0, 1];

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

function holding() {
  return (player.GetAttribute("Holding") as number | undefined) ?? -1;
}

function item(what: "hold" | "use" | "drop", slot?: number) {
  const camera = Workspace.CurrentCamera;
  if (camera) action.FireServer("item", what, slot ?? holding(), camera.CFrame.LookVector);
}

function use(slot: number) {
  const camera = Workspace.CurrentCamera;
  if (camera) action.FireServer("ability", slot, camera.CFrame.LookVector);
}

// bottom dock, measured up from the bottom of the screen
const BUTTON = 90;
const STEP = 76;
const DOCK = 78;

function Text(props: {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  textSize?: number;
  color?: Color3;
  font?: Enum.Font;
  zindex?: number;
}) {
  return (
    <textlabel BackgroundTransparency={1} Size={props.size} Position={props.position} AnchorPoint={props.anchor}
      Font={props.font ?? T.FONT_DISPLAY} Text={props.text} TextSize={props.textSize ?? 16} TextColor3={props.color ?? T.WHITE}
      TextStrokeTransparency={0.4} TextWrapped={true} ZIndex={props.zindex} />
  );
}

const mid = new Vector2(0.5, 0.5);
const center = UDim2.fromScale(0.5, 0.5);
const top = new Vector2(0.5, 0);

/** an invisible button over a token */
function Press({ onClick }: { onClick: () => void }) {
  return (
    <textbutton AnchorPoint={mid} Position={center} Size={UDim2.fromScale(0.8, 1)} BackgroundTransparency={1} Text="" ZIndex={8}
      Event={{ Activated: onClick }} />
  );
}

function clock(seconds: number) {
  const s = math.max(0, math.ceil(seconds));
  return string.format("%d:%02d", math.floor(s / 60), s % 60);
}

function TopBar() {
  const stage = useStage();
  const phase = match.GetAttribute("Phase") as string | undefined;
  const endsAt = match.GetAttribute("EndsAt") as number | undefined;
  const left = endsAt !== undefined ? endsAt - Workspace.GetServerTimeNow() : 0;
  const lms = match.GetAttribute("LMS") === true;

  let title = "";
  if (phase === "waiting") title = "Waiting for one more player";
  else if (phase === "intermission") title = "Intermission";
  else if (phase === "loading") title = "Loading map...";
  else if (lms) title = match.GetAttribute("LMSName") as string;

  const tokens = match.GetAttribute("Tokens") as number | undefined;
  const needed = match.GetAttribute("TokensNeeded") as number | undefined;
  const cutBy = match.GetAttribute("TokenTimeCut") as number | undefined;
  const open = match.GetAttribute("ExitsOpen") === true;
  const hot = lms || (phase === "round" && left <= 30);
  const pip = math.min(22, 300 / math.max(1, needed ?? 1));

  return (
    // on narrow screens the roblox buttons own the top row, so drop under them
    <frame AnchorPoint={top} Position={new UDim2(0.5, 0, 0, stage.width < 1000 ? stage.top + 4 : 8)}
      Size={UDim2.fromOffset(420, 110)} BackgroundTransparency={1}>
      {endsAt !== undefined && (
        <LongHex width={190} height={52} anchor={top} position={UDim2.fromScale(0.5, 0)} edge={hot ? T.RED : T.BLUE}>
          <Text text={clock(left)} size={UDim2.fromScale(1, 1)} textSize={36} color={hot ? T.RED : T.WHITE} />
        </LongHex>
      )}
      {title !== "" && <Text text={title} size={new UDim2(1, 0, 0, 24)} position={UDim2.fromOffset(0, 56)} textSize={20}
        color={lms ? T.RED : T.WHITE} />}
      {phase === "round" && !lms && tokens !== undefined && needed !== undefined && (
        <>
          {open ? (
            <Text text="EXITS OPEN" size={new UDim2(1, 0, 0, 24)} position={UDim2.fromOffset(0, 58)} textSize={22} color={T.GOLD} />
          ) : (
            <>
              {/* one little token per repair: white once it has gone mega */}
              {new Array<number>(needed, 0).map((_, i) => (
                <Hex key={`t${i}`} width={pip} color={i < tokens ? T.WHITE : T.CLAMP}
                  position={new UDim2(0.5, (i - needed / 2) * (pip + 3), 0, 60)} />
              ))}
              {cutBy !== undefined && <Text text={`each token: -${cutBy}s`} size={new UDim2(1, 0, 0, 16)}
                position={UDim2.fromOffset(0, 84)} textSize={13} color={T.PUTTY} />}
            </>
          )}
        </>
      )}
    </frame>
  );
}

// who is hunting this round, shown as their page from the sketchbook
function Intro() {
  if (match.GetAttribute("Phase") !== "intro") return <></>;
  const killer = match.GetAttribute("Killer") as string | undefined;
  const def = getCharacter(match.GetAttribute("KillerAs"));
  if (killer === undefined || killer === "Nobody" || !def) {
    return <Text text="Test round (no killer)" size={new UDim2(1, 0, 0, 40)} position={UDim2.fromScale(0, 0.25)} textSize={30} />;
  }
  return (
    <frame AnchorPoint={mid} Position={UDim2.fromScale(0.5, 0.42)} Size={UDim2.fromOffset(480, 200)} BackgroundTransparency={1}>
      <Plate color={T.BG_BASE} edge={T.RED} />
      <Portrait id={def.id} size={164} position={UDim2.fromOffset(18, 18)} />
      <frame Position={UDim2.fromOffset(200, 20)} Size={UDim2.fromOffset(262, 160)} BackgroundTransparency={1}>
        <Text text="THIS ROUND'S KILLER" size={new UDim2(1, 0, 0, 24)} textSize={20} color={T.RED} />
        <Text text={def.name} size={new UDim2(1, 0, 0, 52)} position={UDim2.fromOffset(0, 28)} textSize={50} font={T.FONT_HAND} />
        <Text text={`played by ${killer}`} size={new UDim2(1, 0, 0, 20)} position={UDim2.fromOffset(0, 82)} textSize={16} color={T.GREY} />
        <Text text={`"${def.quote}"`} size={new UDim2(1, 0, 0, 52)} position={UDim2.fromOffset(0, 108)} textSize={21}
          color={T.PUTTY} font={T.FONT_HAND} />
      </frame>
    </frame>
  );
}

function ItemToken({ slot, x, y }: { slot: number; x: number; y: number }) {
  const def = getItem(player.GetAttribute(`Held${slot}`));
  const image = def ? art(ICONS, def.id) : undefined;
  return (
    <Token width={70} accent={holding() === slot ? T.WHITE : def ? T.BLUE : T.BORDER} anchor={new Vector2(0.5, 1)}
      position={new UDim2(0.5, x, 1, y)}>
      {image !== undefined ? (
        <imagelabel BackgroundTransparency={1} AnchorPoint={mid} Position={center} Size={UDim2.fromOffset(34, 34)} Image={image} />
      ) : (
        <Text text={def ? def.name : ""} anchor={mid} position={center} size={UDim2.fromOffset(44, 40)} textSize={11} />
      )}
      <Text text={`${slot + 1}`} size={UDim2.fromOffset(16, 16)} position={UDim2.fromOffset(2, 0)} textSize={15} color={T.PUTTY} />
      <Press onClick={() => item("hold", slot)} />
    </Token>
  );
}

// your pockets: two small tokens beside the ability dock
function Backpack({ dockHalf }: { dockHalf: number }) {
  const def = myCharacter();
  if (!def || def.side !== "survivor" || match.GetAttribute("Phase") !== "round") return <></>;
  const heldItem = getItem(player.GetAttribute(`Held${holding()}`));
  const touch = UserInputService.TouchEnabled;
  const x = -dockHalf - 46;

  return (
    <>
      <ItemToken slot={0} x={x} y={-DOCK - 56} />
      <ItemToken slot={1} x={x} y={-DOCK + 6} />
      {heldItem && (
        <frame AnchorPoint={new Vector2(1, 1)} Position={new UDim2(0.5, x - 42, 1, -DOCK)} Size={UDim2.fromOffset(150, 120)}
          BackgroundTransparency={1}>
          <Text text={`${heldItem.info} Abilities are off while you hold it.`} size={new UDim2(1, 0, 0, 48)} textSize={13}
            color={T.PUTTY} font={T.FONT_BOLD} />
          <LongHex width={140} height={32} color={T.BLUE} position={UDim2.fromOffset(5, 52)}>
            <Text text={touch ? "USE" : "USE  (M1)"} size={UDim2.fromScale(1, 1)} textSize={17} />
            <Press onClick={() => item("use")} />
          </LongHex>
          <LongHex width={140} height={28} position={UDim2.fromOffset(5, 90)} edge={T.BORDER}>
            <Text text={touch ? "DROP" : "DROP  (G)"} size={UDim2.fromScale(1, 1)} textSize={15} />
            <Press onClick={() => item("drop")} />
          </LongHex>
        </frame>
      )}
    </>
  );
}

// shows what the debug boxes mean
function DebugKey() {
  if (optionValue(player, "debug") <= 0) return <></>;
  return (
    <Text text="DEBUG  white: you on the server   blue: your reach   red/yellow: last swing hit/missed"
      size={new UDim2(0, 320, 0, 40)} position={new UDim2(0, 8, 1, -48)} textSize={13} />
  );
}

function Health() {
  const humanoid = player.Character?.FindFirstChildOfClass("Humanoid");
  const def = myCharacter();
  if (!humanoid || !def || match.GetAttribute("Phase") !== "round") return <></>;
  const ratio = math.clamp(humanoid.Health / humanoid.MaxHealth, 0, 1);
  return (
    <HexBar width={340} height={28} ratio={ratio} anchor={new Vector2(0.5, 1)} position={new UDim2(0.5, 0, 1, -20)}
      color={def.side === "killer" || ratio <= 0.35 ? T.RED : T.GREEN}
      label={`${math.ceil(humanoid.Health)} / ${math.floor(humanoid.MaxHealth)}`} />
  );
}

/** an ability is a token: its ring goes out while it recharges and the shade drains off it */
function AbilityToken(props: {
  name: string;
  keyName: string;
  left: number;
  ratio: number;
  blocked: boolean;
  accent: Color3;
  cost?: number;
  x: number;
  y: number;
  onClick: () => void;
}) {
  const image = art(ICONS, props.name);
  const ready = props.left <= 0 && !props.blocked;
  const h = hexHeight(BUTTON);
  return (
    <frame BackgroundTransparency={1} Position={UDim2.fromOffset(props.x, props.y)} Size={UDim2.fromOffset(BUTTON, h)}>
      <Token width={BUTTON} accent={ready ? props.accent : T.BORDER}>
        {image !== undefined ? (
          <imagelabel BackgroundTransparency={1} AnchorPoint={mid} Position={center} Size={UDim2.fromOffset(46, 46)} Image={image}
            ImageTransparency={ready ? 0 : 0.5} />
        ) : (
          <Text text={props.name} anchor={mid} position={center} size={UDim2.fromOffset(56, 44)}
            textSize={props.name.size() > 8 ? 11 : 16} color={ready ? T.WHITE : T.GREY} />
        )}
        {props.left > 0 && (
          <canvasgroup BackgroundTransparency={1} AnchorPoint={mid} Position={center}
            Size={UDim2.fromOffset(BUTTON * 0.65, hexHeight(BUTTON * 0.65))}>
            <uigradient Rotation={90} Transparency={cut(props.ratio, 0.3, 1, false)} />
            <Hex width={BUTTON * 0.65} color={T.BG_VOID} />
          </canvasgroup>
        )}
        {props.left > 0 && <Text text={`${math.ceil(props.left)}`} size={UDim2.fromScale(1, 1)} textSize={32} zindex={4} />}
        {props.cost !== undefined &&
          new Array<number>(props.cost, 0).map((_, i) => (
            <Hex key={`p${i}`} width={10} color={props.blocked ? T.GREY : T.GOLD}
              position={new UDim2(0.5, (i - props.cost! / 2) * 11, 0, 14)} zindex={5} />
          ))}
        <textlabel AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 1, 7)} Size={UDim2.fromOffset(28, 17)} ZIndex={6}
          BackgroundColor3={T.PAPER} BorderSizePixel={0} Font={T.FONT_DISPLAY} Text={props.keyName} TextSize={14}
          TextColor3={T.PENCIL}>
          <uicorner CornerRadius={T.CORNER_CTRL} />
        </textlabel>
        <Press onClick={props.onClick} />
      </Token>
    </frame>
  );
}

function Abilities() {
  const def = myCharacter();
  if (!def || match.GetAttribute("Phase") !== "round") return <></>;
  const lms = match.GetAttribute("LMS") === true;
  const charges = (player.GetAttribute("Charges") as number | undefined) ?? 0;
  const gamepad = UserInputService.GetLastInputType() === Enum.UserInputType.Gamepad1;
  const busy = def.side === "survivor" && holding() >= 0;
  const accent = def.side === "killer" ? T.RED : T.BLUE;

  const shown = def.abilities.map((ability, slot) => ({ ability, slot })).filter(({ ability }) => !ability.lmsOnly || lms);
  // phones have no C key
  const slam = def.side === "killer" && UserInputService.TouchEnabled;
  const count = shown.size() + (slam ? 1 : 0);
  const h = hexHeight(BUTTON);
  const width = BUTTON + (count - 1) * STEP;
  // honeycomb: every other token sits half a step higher
  const height = h + (count > 1 ? h / 2 + 4 : 0);
  const rise = (i: number) => (i % 2 === 0 ? height - h : 0);

  return (
    <>
      <frame AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 1, -DOCK)} Size={UDim2.fromOffset(width, height)}
        BackgroundTransparency={1}>
        {shown.map(({ ability, slot }, i) => {
          const ready = (player.GetAttribute(`Cd${slot}`) as number | undefined) ?? 0;
          const len = (player.GetAttribute(`CdLen${slot}`) as number | undefined) ?? 1;
          const left = math.max(0, ready - Workspace.GetServerTimeNow());
          const broke = ability.cost !== undefined && charges < ability.cost;
          const key = KEYS[def.side][slot];
          return (
            <AbilityToken key={ability.name} name={ability.name} x={i * STEP} y={rise(i)} accent={accent} cost={ability.cost}
              left={left} ratio={len > 0 ? left / len : 0} blocked={broke || busy}
              keyName={gamepad ? key[2].Name.gsub("Button", "")[0] : key[0]} onClick={() => use(slot)} />
          );
        })}
        {slam && (
          <AbilityToken key="slam" name="SLAM" x={shown.size() * STEP} y={rise(shown.size())} accent={accent} left={0} ratio={0}
            blocked={false} keyName="C" onClick={() => player.SetAttribute("Slam", os.clock())} />
        )}
      </frame>
      {def.id === "Bacon" &&
        new Array<number>(5, 0).map((_, i) => (
          <Hex key={`m${i}`} width={18} color={i < charges ? T.GOLD : T.CLAMP}
            position={new UDim2(0.5, (i - 2.5) * 21, 1, -DOCK - height - 24)} />
        ))}
      <Backpack dockHalf={width / 2} />
    </>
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
  const arrow = (text: string, x: number, by: number) => (
    <Token width={46} position={new UDim2(0.5, x, 0.5, 0)} anchor={mid}>
      <Text text={text} size={UDim2.fromScale(1, 1)} textSize={22} />
      <Press onClick={() => step(by)} />
    </Token>
  );

  return (
    <frame AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 1, -30)} Size={UDim2.fromOffset(340, 44)} BackgroundTransparency={1}>
      {arrow("<", -146, -1)}
      <LongHex width={220} height={40} anchor={mid} position={center} edge={T.BLUE}>
        <Text text={target ? target.DisplayName : "Spectate"} size={UDim2.fromScale(1, 1)} textSize={20} />
        <Press onClick={() => setIndex(index === undefined ? 0 : undefined)} />
      </LongHex>
      {arrow(">", 146, 1)}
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
      if (def.side === "survivor") {
        if (key.KeyCode === Enum.KeyCode.One || key.KeyCode === Enum.KeyCode.DPadLeft) item("hold", 0);
        if (key.KeyCode === Enum.KeyCode.Two || key.KeyCode === Enum.KeyCode.DPadRight) item("hold", 1);
        if (holding() >= 0) {
          if (key.UserInputType === Enum.UserInputType.MouseButton1 || key.KeyCode === Enum.KeyCode.ButtonR2) item("use");
          if (key.KeyCode === Enum.KeyCode.G || key.KeyCode === Enum.KeyCode.ButtonL2) item("drop");
        }
      }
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
      <Stage>
        <TopBar />
        <Intro />
        <PlayerCards />
        <Health />
        <Abilities />
        <Spectate />
        <DebugKey />
        {message && os.clock() - message.at < 3 && (
          <LongHex width={math.clamp(message.text.size() * 13 + 90, 280, 640)} height={48} edge={T.BLUE}
            anchor={mid} position={UDim2.fromScale(0.5, 0.27)}>
            <Text text={message.text} size={UDim2.fromScale(1, 1)} textSize={24} />
          </LongHex>
        )}
      </Stage>
      {flashLeft > 0 && (
        <frame Size={UDim2.fromScale(1, 1)} BackgroundColor3={new Color3(1, 1, 1)} BorderSizePixel={0}
          BackgroundTransparency={1 - math.min(1, flashLeft * 2)} ZIndex={10} />
      )}
    </screengui>
  );
}
