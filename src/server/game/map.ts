import { ServerStorage, Workspace } from "@rbxts/services";
import { SETTINGS } from "shared/game/settings";
import { hasStatus } from "shared/game/status";
import { getSpectatorTeam } from "../Teams";
import { banner, fighters, isAlive, match, playSound } from "./state";
import { confetti } from "./silly";
import { award } from "../data/profile";

// A map is a model in ServerStorage.Maps with:
//   Spawns/     parts named "Survivor" or "Killer"
//   Tokens/     one part per mega token station
//   ExitDoors/  parts that open when the tokens are done
//   ExitZones/  invisible parts, touching one = escaped

export interface LoadedMap {
  model: Model;
  survivorSpawns: BasePart[];
  killerSpawns: BasePart[];
}

let current: LoadedMap | undefined;
const connections: RBXScriptConnection[] = [];

function parts(model: Instance, folder: string): BasePart[] {
  const found = model.FindFirstChild(folder);
  if (!found) return [];
  return found.GetChildren().filter((c): c is BasePart => c.IsA("BasePart"));
}

export function loadMap(): LoadedMap | undefined {
  unloadMap();
  const maps = ServerStorage.FindFirstChild("Maps")?.GetChildren() ?? [];
  if (maps.size() === 0) {
    warn("No maps in ServerStorage.Maps, did you open the right place file?");
    return undefined;
  }

  const model = maps[math.random(0, maps.size() - 1)].Clone() as Model;
  model.Parent = Workspace;

  const spawns = parts(model, "Spawns");
  current = {
    model,
    survivorSpawns: spawns.filter((p) => p.Name === "Survivor"),
    killerSpawns: spawns.filter((p) => p.Name === "Killer"),
  };
  match.SetAttribute("Map", model.Name);
  return current;
}

export function openExits() {
  if (!current) return;
  match.SetAttribute("ExitsOpen", true);
  banner("The exits are open!");

  for (const door of parts(current.model, "ExitDoors")) {
    door.CanCollide = false;
    door.CanQuery = false;
    door.Transparency = 1;
    playSound(door, "rbxasset://sounds/unsheath.wav", 1, 0.3);

    const mark = new Instance("Highlight");
    mark.FillTransparency = 1;
    mark.OutlineColor = Color3.fromRGB(35, 190, 255);
    const frame = door.Clone();
    frame.ClearAllChildren();
    frame.Transparency = 0.85;
    frame.Color = mark.OutlineColor;
    mark.Parent = frame;
    frame.Parent = door.Parent!.Parent;
  }

  for (const zone of parts(current.model, "ExitZones")) {
    connections.push(
      zone.Touched.Connect((hit) => {
        // you can noclip in there early, doesn't count
        if (match.GetAttribute("ExitsOpen") !== true) return;
        for (const [player, def] of fighters) {
          if (def.side !== "survivor" || !isAlive(player)) continue;
          if (!player.Character || !hit.IsDescendantOf(player.Character)) continue;
          fighters.delete(player);
          const at = player.Character.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
          if (at) confetti(at.Position);
          match.SetAttribute("Escaped", ((match.GetAttribute("Escaped") as number) ?? 0) + 1);
          banner(`${player.DisplayName} GOT OUT!!`);
          player.SetAttribute("Escaped", true);
          player.SetAttribute("Role", "spectator");
          player.Team = getSpectatorTeam();
          task.defer(() => player.LoadCharacterAsync());
        }
      }),
    );
  }
}

const finishers: (() => void)[] = [];

// admin: fix every token at once
export function fixTokens() {
  for (const finish of finishers) finish();
}

export function startTokens(needed: number) {
  if (!current) return;
  let done = 0;
  match.SetAttribute("Tokens", 0);
  match.SetAttribute("TokensNeeded", needed);
  match.SetAttribute("ExitsOpen", false);

  for (const station of parts(current.model, "Tokens")) {
    const prompt = new Instance("ProximityPrompt");
    prompt.ActionText = "Repair (hold)";
    prompt.ObjectText = "Mega Token";
    // long on purpose, the server counts the progress itself
    prompt.HoldDuration = 600;
    prompt.MaxActivationDistance = 9;
    prompt.RequiresLineOfSight = false;
    prompt.Parent = station;

    const board = new Instance("BillboardGui");
    board.Size = UDim2.fromOffset(90, 20);
    board.StudsOffset = new Vector3(0, 5, 0);
    board.AlwaysOnTop = false;
    board.MaxDistance = 80;
    const label = new Instance("TextLabel");
    label.Size = UDim2.fromScale(1, 1);
    label.BackgroundTransparency = 1;
    label.Font = Enum.Font.GothamBold;
    label.TextSize = 16;
    label.TextColor3 = Color3.fromRGB(255, 255, 255);
    label.TextStrokeTransparency = 0.3;
    label.Text = "0%";
    label.Parent = board;
    board.Parent = station;

    let progress = 0;
    const working = new Set<Player>();

    connections.push(prompt.PromptButtonHoldBegan.Connect((player) => {
      if (fighters.get(player)?.side === "survivor") working.add(player);
    }));
    connections.push(prompt.PromptButtonHoldEnded.Connect((player) => working.delete(player)));

    let finished = false;
    const finish = () => {
      if (finished || !station.IsDescendantOf(Workspace)) return;
      finished = true;
      progress = SETTINGS.tokenWork;
      prompt.Destroy();
      label.Text = "FIXED";
      label.TextColor3 = Color3.fromRGB(90, 220, 255);
      station.Color = Color3.fromRGB(35, 190, 255);
      station.Material = Enum.Material.Neon;
      playSound(station, "rbxasset://sounds/electronicpingshort.wav", 1, 1);

      for (const player of working) award(player, 5);
      done++;
      match.SetAttribute("Tokens", done);
      if (done === needed) openExits();
    };
    finishers.push(finish);

    task.spawn(() => {
      while (station.IsDescendantOf(Workspace) && progress < SETTINGS.tokenWork) {
        const dt = task.wait(0.2);
        for (const player of working) {
          const character = player.Character;
          const root = character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
          if (!character || !root || !isAlive(player) || root.Position.sub(station.Position).Magnitude > 12 || hasStatus(character, "Ragdoll")) {
            working.delete(player);
            continue;
          }
          const speed = fighters.get(player)?.id === "Haylo" ? 1.4 : 1;
          progress += dt * speed;
        }
        label.Text = `${math.floor(math.min(1, progress / SETTINGS.tokenWork) * 100)}%`;
      }

      if (progress >= SETTINGS.tokenWork) finish();
    });
  }
}

export function unloadMap() {
  finishers.clear();
  for (const connection of connections) connection.Disconnect();
  connections.clear();
  current?.model.Destroy();
  current = undefined;
  match.SetAttribute("Tokens", undefined);
  match.SetAttribute("ExitsOpen", false);
}
