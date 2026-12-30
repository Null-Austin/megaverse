import React, { useEffect, useRef, useState } from "@rbxts/react";
import { ReplicatedStorage, RunService, SoundService, UserInputService } from "@rbxts/services";
import { DOWN, flow, LEFT, RIGHT, turn, UP, type Board } from "shared/game/puzzle";
import { sparkle } from "../common/confetti";
import { useFit, useStage } from "../components/use-scale";
import { Token } from "../common/token";

const CELL = 50;
const GAP = 4;
const TRACE = 10;
const GRID_OFFSET_Y = 10;

const BG = Color3.fromRGB(22, 22, 30);
const BOARD_BG = Color3.fromRGB(10, 11, 16);
const CELL_BG = Color3.fromRGB(31, 34, 49);
const CELL_EDGE = Color3.fromRGB(44, 49, 68);
const LINE_OFF = Color3.fromRGB(64, 72, 86);
const LINE_ON = Color3.fromRGB(27, 156, 214);
const LINE_DONE = Color3.fromRGB(244, 247, 251); // solved: the token goes mega
const PIN_OUT = Color3.fromRGB(224, 174, 62);
const TEXT = Color3.fromRGB(228, 232, 236);
const MUTED = Color3.fromRGB(130, 138, 150);
const BORDER = Color3.fromRGB(54, 62, 74);

const WHY: Record<string, string> = { hit: "interrupted", far: "out of range", dead: "", done: "", over: "" };

interface State {
  board: Board;
  turns: number[];
  charge: number;
  total: number;
  dealt: number;
}

const ARMS: [number, UDim2, UDim2][] = [
  [UP, new UDim2(0.5, -TRACE / 2, 0, 0), new UDim2(0, TRACE, 0.5, TRACE / 2)],
  [DOWN, new UDim2(0.5, -TRACE / 2, 0.5, -TRACE / 2), new UDim2(0, TRACE, 0.5, TRACE / 2)],
  [LEFT, new UDim2(0, 0, 0.5, -TRACE / 2), new UDim2(0.5, TRACE / 2, 0, TRACE)],
  [RIGHT, new UDim2(0.5, -TRACE / 2, 0.5, -TRACE / 2), new UDim2(0.5, TRACE / 2, 0, TRACE)],
];

function playTick(pitch: number, volume = 0.25) {
  const s = new Instance("Sound");
  s.SoundId = "rbxasset://sounds/clickfast.wav";
  s.Volume = volume;
  s.PlaybackSpeed = pitch;
  s.Parent = SoundService;
  s.Play();
  s.Ended.Once(() => s.Destroy());
}

function useFreeMouse(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const behavior = UserInputService.MouseBehavior;
    const icon = UserInputService.MouseIconEnabled;
    RunService.BindToRenderStep("TokenMouse", Enum.RenderPriority.Last.Value, () => {
      UserInputService.MouseBehavior = Enum.MouseBehavior.Default;
      UserInputService.MouseIconEnabled = true;
    });
    return () => {
      RunService.UnbindFromRenderStep("TokenMouse");
      UserInputService.MouseBehavior = behavior;
      UserInputService.MouseIconEnabled = icon;
    };
  }, [open]);
}

export function TokenGame() {
  const [state, setState] = useState<State>();
  const [note, setNote] = useState("");
  const panel = useRef<Frame>();
  const stage = useStage();
  const fit = useFit(460, 480);
  useFreeMouse(state !== undefined);

  useEffect(() => {
    const remote = ReplicatedStorage.WaitForChild("TokenGame") as RemoteEvent;
    let clear: thread | undefined;
    const conn = remote.OnClientEvent.Connect((kind: unknown, a: unknown, b: unknown, c: unknown) => {
      if (kind === "board") {
        const board = a as Board;
        if ((b as number) > 0 && panel.current) sparkle(panel.current);
        setNote("");
        setState({ board, turns: board.tiles.map(() => 0), charge: b as number, total: c as number, dealt: os.clock() });
      } else if (kind === "close") {
        setState(undefined);
        setNote(WHY[a as string] ?? "");
        if (clear) task.cancel(clear);
        clear = task.delay(1.5, () => setNote(""));
      }
    });
    return () => conn.Disconnect();
  }, []);

  const tiles = state ? state.board.tiles.map((mask, i) => turn(mask, state.turns[i])) : [];
  const [lit, solved] = state ? flow(state.board, tiles) : [new Set<number>(), false];

  useEffect(() => {
    if (!state || !solved) return;
    playTick(1.45, 0.35);
    const wait = math.max(0.25, 1.2 - (os.clock() - state.dealt));
    const pending = task.delay(wait, () => {
      (ReplicatedStorage.WaitForChild("TokenGame") as RemoteEvent).FireServer("solve", state.turns);
    });
    return () => {
      if (coroutine.status(pending) === "suspended") task.cancel(pending);
    };
  }, [state, solved]);

  const leave = () => {
    (ReplicatedStorage.WaitForChild("TokenGame") as RemoteEvent).FireServer("close");
    setState(undefined);
  };

  const spin = (i: number) => {
    if (!state || solved) return;
    playTick(0.95 + (i % 4) * 0.06, 0.22);
    const turns = [...state.turns];
    turns[i] = (turns[i] + 1) % 4;
    setState({ ...state, turns });
  };

  if (!state && note.size() === 0) return <></>;

  const boardW = state ? state.board.size * CELL + (state.board.size - 1) * GAP : 0;
  const boardH = boardW;
  const rowCenterY = (row: number) => GRID_OFFSET_Y - boardH / 2 + row * (CELL + GAP) + CELL / 2;
  const inIndex = state ? state.board.inRow * state.board.size : -1;
  const outIndex = state ? state.board.outRow * state.board.size + (state.board.size - 1) : -1;

  return (
    <screengui key="TokenGame" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={10}>
      {note.size() > 0 && !state && (
        <textlabel
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.5, 0.42)}
          Size={UDim2.fromOffset(240, 26)}
          BackgroundTransparency={1}
          Font={Enum.Font.Oswald}
          Text={note}
          TextSize={14}
          TextColor3={TEXT}
          TextStrokeTransparency={0.4}
        />
      )}

      {state && (
        <frame
          ref={panel}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.5, 0.5)}
          Size={UDim2.fromOffset(boardW + 76, boardH + 92)}
          BackgroundColor3={BG}
          BorderSizePixel={0}
          Active={true}
        >
          <uiscale Scale={stage.scale * fit} />
          <Token width={60} accent={solved ? LINE_DONE : LINE_ON} position={UDim2.fromOffset(-30, -28)} zindex={4} />
          <uistroke Color={solved ? LINE_DONE : BORDER} Thickness={1} />

          {/* Header strip */}
          <frame Size={new UDim2(1, 0, 0, 30)} BackgroundColor3={BOARD_BG} BorderSizePixel={0}>
            <textlabel
              Position={UDim2.fromOffset(40, 0)}
              Size={new UDim2(1, -90, 1, 0)}
              BackgroundTransparency={1}
              Font={Enum.Font.Oswald}
              Text={solved ? "MEGA!" : `FIX THE TOKEN  ${state.charge}/${state.total}`}
              TextSize={12}
              TextColor3={solved ? LINE_DONE : TEXT}
              TextXAlignment={Enum.TextXAlignment.Left}
            />
            <textbutton
              AnchorPoint={new Vector2(1, 0.5)}
              Position={new UDim2(1, -6, 0.5, 0)}
              Size={UDim2.fromOffset(24, 20)}
              BackgroundColor3={CELL_BG}
              BorderSizePixel={0}
              Font={Enum.Font.Oswald}
              Text="x"
              TextSize={12}
              TextColor3={MUTED}
              Event={{ Activated: leave }}
            >
              <uistroke Color={BORDER} Thickness={1} />
            </textbutton>
          </frame>

          {/* Circuit Grid */}
          <frame
            AnchorPoint={new Vector2(0.5, 0.5)}
            Position={new UDim2(0.5, 0, 0.5, GRID_OFFSET_Y)}
            Size={UDim2.fromOffset(boardW, boardH)}
            BackgroundColor3={BOARD_BG}
            BorderSizePixel={0}
          >
            <uistroke Color={BORDER} Thickness={1} />
            <uigridlayout
              CellSize={UDim2.fromOffset(CELL, CELL)}
              CellPadding={UDim2.fromOffset(GAP, GAP)}
              SortOrder={Enum.SortOrder.LayoutOrder}
            />
            {tiles.map((mask, i) => {
              const powered = lit.has(i);
              const isEndpoint = i === inIndex || i === outIndex;
              const traceColor = powered ? (solved ? LINE_DONE : LINE_ON) : LINE_OFF;
              return (
                <textbutton
                  key={`t${i}`}
                  LayoutOrder={i}
                  Text=""
                  BackgroundColor3={isEndpoint ? CELL_EDGE : CELL_BG}
                  BorderSizePixel={0}
                  AutoButtonColor={false}
                  Event={{ Activated: () => spin(i) }}
                >
                  {isEndpoint && (
                    <uistroke
                      Color={i === inIndex ? (solved ? LINE_DONE : LINE_ON) : solved ? LINE_DONE : PIN_OUT}
                      Thickness={1}
                      Transparency={0.45}
                    />
                  )}
                  {ARMS.map(([bit, pos, size]) =>
                    bit32.band(mask, bit) !== 0 ? (
                      <frame key={`a${bit}`} Position={pos} Size={size} BackgroundColor3={traceColor} BorderSizePixel={0} />
                    ) : undefined,
                  )}
                  <frame
                    AnchorPoint={new Vector2(0.5, 0.5)}
                    Position={UDim2.fromScale(0.5, 0.5)}
                    Size={UDim2.fromOffset(TRACE, TRACE)}
                    BackgroundColor3={traceColor}
                    BorderSizePixel={0}
                  />
                </textbutton>
              );
            })}
          </frame>

          {/* Input pin aligned to board.inRow */}
          <frame
            AnchorPoint={new Vector2(1, 0.5)}
            Position={new UDim2(0.5, -boardW / 2 - 2, 0.5, rowCenterY(state.board.inRow))}
            Size={UDim2.fromOffset(12, TRACE + 4)}
            BackgroundColor3={solved ? LINE_DONE : LINE_ON}
            BorderSizePixel={0}
          />
          <textlabel
            AnchorPoint={new Vector2(1, 0.5)}
            Position={new UDim2(0.5, -boardW / 2 - 16, 0.5, rowCenterY(state.board.inRow))}
            Size={UDim2.fromOffset(14, 14)}
            BackgroundTransparency={1}
            Font={Enum.Font.Oswald}
            Text=">"
            TextSize={13}
            TextColor3={solved ? LINE_DONE : LINE_ON}
          />

          {/* Output pin aligned to board.outRow */}
          <frame
            AnchorPoint={new Vector2(0, 0.5)}
            Position={new UDim2(0.5, boardW / 2 + 2, 0.5, rowCenterY(state.board.outRow))}
            Size={UDim2.fromOffset(12, TRACE + 4)}
            BackgroundColor3={solved ? LINE_DONE : PIN_OUT}
            BorderSizePixel={0}
          />
          <textlabel
            AnchorPoint={new Vector2(0, 0.5)}
            Position={new UDim2(0.5, boardW / 2 + 16, 0.5, rowCenterY(state.board.outRow))}
            Size={UDim2.fromOffset(14, 14)}
            BackgroundTransparency={1}
            Font={Enum.Font.Oswald}
            Text=">"
            TextSize={13}
            TextColor3={solved ? LINE_DONE : PIN_OUT}
          />

          <textlabel
            AnchorPoint={new Vector2(0.5, 1)}
            Position={new UDim2(0.5, 0, 1, -8)}
            Size={new UDim2(1, -20, 0, 14)}
            BackgroundTransparency={1}
            Font={Enum.Font.Oswald}
            Text="turn the pieces until the power reaches the right side"
            TextSize={14}
            TextColor3={MUTED}
          />
        </frame>
      )}
    </screengui>
  );
}
