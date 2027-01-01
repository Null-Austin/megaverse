import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { flow, makeBoard, turn, type Board } from "shared/game/puzzle";
import { hasStatus } from "shared/game/status";
import { award } from "../data/profile";
import { fighters, isAlive, match, playSound, rootOf } from "./state";

// Mega Tokens. Each one needs a few boards solved on it, from anyone.

const BOARDS = 3;
const REACH = 12;
// nobody solves one faster than this by hand
const FASTEST = 1.2;

interface Station {
  part: BasePart;
  visual?: Instance;
  charge: number;
  done: boolean;
  workers: Set<Player>;
  prompt: ProximityPrompt;
  label: TextLabel;
}

interface Session {
  station: Station;
  board: Board;
  started: number;
  opened: number;
}

const remote = new Instance("RemoteEvent");
remote.Name = "TokenGame";
remote.Parent = ReplicatedStorage;

let stations: Station[] = [];
const sessions = new Map<Player, Session>();
let needed = 0;
let fixed = 0;
let onEnough: (() => void) | undefined;
let onEach: (() => void) | undefined;

function close(player: Player, reason: string) {
  if (!sessions.delete(player)) return;
  if (player.Parent) remote.FireClient(player, "close", reason);
}

function deal(player: Player, station: Station, opened: number) {
  // haylo gets smaller boards
  const size = fighters.get(player)?.id === "Haylo" ? 3 : 4;
  const board = makeBoard(size);
  sessions.set(player, { station, board, started: os.clock(), opened });
  remote.FireClient(player, "board", board, station.charge, BOARDS);
}

function finish(station: Station) {
  if (station.done || !station.part.IsDescendantOf(Workspace)) return;
  if (fixed >= needed) return;
  station.done = true;
  station.charge = BOARDS;
  station.prompt.Destroy();
  station.label.Text = "FIXED";
  station.label.TextColor3 = Color3.fromRGB(90, 220, 255);
  station.part.Color = Color3.fromRGB(35, 190, 255);
  station.part.Material = Enum.Material.Neon;
  if (station.visual) {
    const pieces = station.visual.IsA("BasePart") ? [station.visual] : station.visual.GetDescendants().filter((item): item is BasePart => item.IsA("BasePart"));
    for (const piece of pieces) {
      piece.Color = Color3.fromRGB(90, 220, 255);
      piece.Material = Enum.Material.Neon;
    }
  }
  playSound(station.part, "rbxasset://sounds/electronicpingshort.wav", 1, 1);

  for (const player of station.workers) if (player.Parent) award(player, 5, "Fixed a token");
  for (const [player, session] of sessions) {
    if (session.station === station) close(player, "done");
  }

  fixed++;
  match.SetAttribute("Tokens", fixed);
  onEach?.();
  if (fixed >= needed) {
    // lock out any leftover unfixed stations once the match cap is reached
    for (const s of stations) {
      if (!s.done && s.prompt.Parent) s.prompt.Enabled = false;
    }
    for (const [player] of sessions) close(player, "done");
    onEnough?.();
  }
}

function open(player: Player, station: Station) {
  const character = player.Character;
  if (
    station.done ||
    fixed >= needed ||
    !character ||
    fighters.get(player)?.side !== "survivor" ||
    !isAlive(player) ||
    hasStatus(character, "Stun") ||
    hasStatus(character, "Ragdoll") ||
    hasStatus(character, "Rooted")
  ) return;
  deal(player, station, Workspace.GetServerTimeNow());
}

remote.OnServerEvent.Connect((player, ...args: unknown[]) => {
  const [kind, turns] = args as [unknown, unknown];
  const session = sessions.get(player);
  if (!session) return;
  if (kind === "close") {
    sessions.delete(player);
    return;
  }
  if (kind !== "solve" || !typeIs(turns, "table")) return;

  const { board, station } = session;
  const root = rootOf(player);
  if (!root || !isAlive(player) || root.Position.sub(station.part.Position).Magnitude > REACH) return close(player, "far");
  if (os.clock() - session.started < FASTEST) return deal(player, station, session.opened);

  // we apply their turns to our copy, they don't get to tell us it's solved
  const list = turns as unknown[];
  const tiles: number[] = [];
  for (let i = 0; i < board.tiles.size(); i++) {
    const t = list[i];
    if (!typeIs(t, "number") || t < 0 || t > 3 || t % 1 !== 0) return;
    tiles.push(turn(board.tiles[i], t));
  }
  if (!flow(board, tiles)[1]) return;

  station.workers.add(player);
  station.charge++;
  station.label.Text = `${station.charge}/${BOARDS}`;
  playSound(station.part, "rbxasset://sounds/clickfast.wav", 0.8, 1.6);
  if (station.charge >= BOARDS) finish(station);
  else deal(player, station, session.opened);
});

// getting hit, stunned or walking off drops you out
task.spawn(() => {
  while (true) {
    task.wait(0.2);
    for (const [player, session] of sessions) {
      const character = player.Character;
      const root = rootOf(player);
      if (!character || !root || !isAlive(player)) close(player, "dead");
      else if (root.Position.sub(session.station.part.Position).Magnitude > REACH) close(player, "far");
      else if (hasStatus(character, "Ragdoll") || hasStatus(character, "Stun")) close(player, "hit");
      else if (((character.GetAttribute("Interrupted") as number | undefined) ?? 0) > session.opened) close(player, "hit");
    }
  }
});

Players.PlayerRemoving.Connect((player) => sessions.delete(player));

function label(station: BasePart) {
  const board = new Instance("BillboardGui");
  board.Size = UDim2.fromOffset(90, 20);
  board.StudsOffset = new Vector3(0, 5, 0);
  board.MaxDistance = 80;
  const text = new Instance("TextLabel");
  text.Size = UDim2.fromScale(1, 1);
  text.BackgroundTransparency = 1;
  text.Font = Enum.Font.GothamBold;
  text.TextSize = 16;
  text.TextColor3 = Color3.fromRGB(255, 255, 255);
  text.TextStrokeTransparency = 0.3;
  text.Text = `0/${BOARDS}`;
  text.Parent = board;
  board.Parent = station;
  return text;
}

function showToken(part: BasePart): Instance | undefined {
  const props = ReplicatedStorage.FindFirstChild("props");
  const template = props?.FindFirstChild("mega-token") ?? props?.FindFirstChild("Mega Token") ?? props?.FindFirstChild("MegaToken");
  if (!template || (!template.IsA("Model") && !template.IsA("BasePart"))) {
    warn("Mega Token prop is missing or is not a model/basepart; keeping map token visual");
    return undefined;
  }

  const visual = template.Clone();
  visual.Parent = part.Parent;
  if (visual.IsA("Model")) visual.PivotTo(part.CFrame);
  else visual.CFrame = part.CFrame;
  for (const descendant of visual.GetDescendants()) {
    if (descendant.IsA("BasePart")) {
      descendant.Anchored = true;
      descendant.CanCollide = false;
      descendant.CanTouch = false;
      descendant.CanQuery = false;
    }
  }
  if (visual.IsA("BasePart")) {
    visual.Anchored = true;
    visual.CanCollide = false;
    visual.CanTouch = false;
    visual.CanQuery = false;
  }
  part.Transparency = 1;
  return visual;
}

// spots = every token part on the map. spawn up to `cap` tokens for the round
export function startTokens(spots: BasePart[], cap: number, enough: () => void, each?: () => void) {
  clearTokens();
  onEnough = enough;
  onEach = each;

  const pool = [...spots];
  const count = math.min(pool.size(), cap);
  while (pool.size() > count) pool.remove(math.random(0, pool.size() - 1))!.Destroy();

  needed = math.min(cap, pool.size());
  match.SetAttribute("Tokens", 0);
  match.SetAttribute("TokensNeeded", needed);

  for (const part of pool) {
    const prompt = new Instance("ProximityPrompt");
    prompt.ActionText = "Fix";
    prompt.ObjectText = "Mega Token";
    prompt.MaxActivationDistance = 9;
    prompt.RequiresLineOfSight = false;
    // E and X are abilities
    prompt.KeyboardKeyCode = Enum.KeyCode.F;
    prompt.GamepadKeyCode = Enum.KeyCode.ButtonL1;
    prompt.Parent = part;

    const visual = showToken(part);
    const station: Station = { part, visual, charge: 0, done: false, workers: new Set(), prompt, label: label(part) };
    stations.push(station);
    prompt.Triggered.Connect((player) => open(player, station));
  }
}

// admin: fix every token at once
export function fixTokens() {
  for (const station of stations) finish(station);
}

export function clearTokens() {
  for (const [player] of sessions) close(player, "over");
  stations = [];
  fixed = 0;
  needed = 0;
  onEnough = undefined;
  onEach = undefined;
  match.SetAttribute("Tokens", undefined);
  match.SetAttribute("TokenTimeCut", undefined);
}
