import React, { useEffect, useRef, useState } from "@rbxts/react";
import { ReplicatedStorage, RunService, UserInputService } from "@rbxts/services";
import { DOWN, flow, LEFT, RIGHT, turn, UP, type Board } from "shared/game/puzzle";
import { sparkle } from "../common/confetti";
import { BLUE, DARK, GOLD, GREY } from "../common/theme";
import { Button, Label, PopIn } from "../common/widgets";
import { useScale } from "../components/use-scale";

const CELL = 62;
const WIRE = 12;
const PIPS = [0, 1, 2, 3, 4];
const OFF = Color3.fromRGB(92, 96, 110);
const TILE = Color3.fromRGB(30, 36, 52);

const WHY: Record<string, string> = { hit: "you got hit!", far: "too far away", dead: "", done: "", over: "" };

interface State {
  board: Board;
  turns: number[];
  charge: number;
  total: number;
  dealt: number;
}

const ARMS: [number, UDim2, UDim2][] = [
  [UP, new UDim2(0.5, -WIRE / 2, 0, 0), new UDim2(0, WIRE, 0.5, WIRE / 2)],
  [DOWN, new UDim2(0.5, -WIRE / 2, 0.5, -WIRE / 2), new UDim2(0, WIRE, 0.5, WIRE / 2)],
  [LEFT, new UDim2(0, 0, 0.5, -WIRE / 2), new UDim2(0.5, WIRE / 2, 0, WIRE)],
  [RIGHT, new UDim2(0.5, -WIRE / 2, 0.5, -WIRE / 2), new UDim2(0.5, WIRE / 2, 0, WIRE)],
];

// shift lock holds the mouse in the middle, let it go while the board is up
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
  const scale = useScale(460, 500, 0.45, 1.15);
  useFreeMouse(state !== undefined);

  useEffect(() => {
    const remote = ReplicatedStorage.WaitForChild("TokenGame") as RemoteEvent;
    let clear: thread | undefined;
    const conn = remote.OnClientEvent.Connect((kind: unknown, a: unknown, b: unknown, c: unknown) => {
      if (kind === "board") {
        const board = a as Board;
        // not the first one = the last one counted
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

  // send it once, after a beat so you can see it light up
  useEffect(() => {
    if (!state || !solved) return;
    const wait = math.max(0.25, 1.35 - (os.clock() - state.dealt));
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
    const turns = [...state.turns];
    turns[i] = (turns[i] + 1) % 4;
    setState({ ...state, turns });
  };

  const size = state?.board.size ?? 4;
  const grid = size * CELL + (size - 1) * 4;

  return (
    <screengui key="TokenGame" ResetOnSpawn={false} DisplayOrder={8} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {note !== "" && !state && <Label text={note} size={new UDim2(1, 0, 0, 24)} position={UDim2.fromScale(0, 0.65)} textSize={18} center />}
      {state && (
        <frame ref={panel} AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.5)} Size={UDim2.fromOffset(360, 420)}
          BackgroundColor3={DARK} BorderSizePixel={0} Active={true}>
          <PopIn scale={scale} />
          <uicorner CornerRadius={new UDim(0, 28)} />
          <uistroke Color={solved ? BLUE : GOLD} Thickness={4} />
          {/* modal keeps the mouse free in first person */}
          <textbutton Modal={true} Text="" BackgroundTransparency={1} Size={new UDim2()} />

          <Label text="MEGA TOKEN" size={new UDim2(1, 0, 0, 30)} position={UDim2.fromOffset(0, 14)} textSize={24} color={GOLD} center />
          <Button text="X" size={UDim2.fromOffset(30, 30)} position={new UDim2(1, -44, 0, 12)} onClick={leave} />
          <Label text={solved ? "powered!" : "click tiles to turn them. get power across."} size={new UDim2(1, -20, 0, 20)}
            position={UDim2.fromOffset(10, 48)} textSize={12} color={solved ? BLUE : GREY} center />

          <frame AnchorPoint={new Vector2(0.5, 0.5)} Position={new UDim2(0.5, 0, 0.5, 8)} Size={UDim2.fromOffset(grid, grid)}
            BackgroundTransparency={1}>
            {tiles.map((mask, i) => {
              const row = math.floor(i / size);
              const col = i % size;
              const color = lit.has(i) ? BLUE : OFF;
              return (
                <textbutton key={`t${size}_${i}`} Text="" AutoButtonColor={false} BorderSizePixel={0} BackgroundColor3={TILE}
                  Position={UDim2.fromOffset(col * (CELL + 4), row * (CELL + 4))} Size={UDim2.fromOffset(CELL, CELL)}
                  Event={{ Activated: () => spin(i) }}>
                  <uicorner CornerRadius={new UDim(0, 8)} />
                  {ARMS.map(([arm, position, armSize]) =>
                    bit32.band(mask, arm) !== 0 ? (
                      <frame key={`a${arm}`} Position={position} Size={armSize} BackgroundColor3={color} BorderSizePixel={0} />
                    ) : undefined,
                  )}
                </textbutton>
              );
            })}
            {/* where power comes in and where it has to leave */}
            <frame Position={UDim2.fromOffset(-14, state.board.inRow * (CELL + 4) + CELL / 2 - 11)} Size={UDim2.fromOffset(12, 22)}
              BackgroundColor3={BLUE} BorderSizePixel={0} />
            <frame Position={UDim2.fromOffset(grid + 2, state.board.outRow * (CELL + 4) + CELL / 2 - 11)} Size={UDim2.fromOffset(12, 22)}
              BackgroundColor3={solved ? BLUE : GOLD} BorderSizePixel={0} />
          </frame>

          {/* charge pips */}
          <frame AnchorPoint={new Vector2(0.5, 1)} Position={new UDim2(0.5, 0, 1, -18)} Size={UDim2.fromOffset(state.total * 34, 14)}
            BackgroundTransparency={1}>
            {PIPS.filter((i) => i < state.total).map((i) => (
              <frame key={`p${i}`} Position={UDim2.fromOffset(i * 34 + 4, 0)} Size={UDim2.fromOffset(26, 14)} BorderSizePixel={0}
                BackgroundColor3={i < state.charge ? BLUE : Color3.fromRGB(60, 62, 70)}>
                <uicorner CornerRadius={new UDim(0, 7)} />
              </frame>
            ))}
          </frame>
        </frame>
      )}
    </screengui>
  );
}
