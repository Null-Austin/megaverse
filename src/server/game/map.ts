import { ServerStorage, Workspace } from "@rbxts/services";
import { getSpectatorTeam } from "../Teams";
import { banner, fighters, isAlive, match, playSound } from "./state";
import { confetti } from "./silly";
import { edit } from "../data/profile";

// A map is a model in ServerStorage.Maps with:
//   Spawns/     parts named "Survivor" or "Killer"
//   Tokens/     one part per mega token station
//   ExitDoors/  parts that open when the tokens are done
//   ExitZones/  invisible parts, touching one = escaped
//   ItemSpots/  invisible parts, pickups show up on some of them

export interface LoadedMap {
  model: Model;
  survivorSpawns: BasePart[];
  killerSpawns: BasePart[];
  tokens: BasePart[];
  itemSpots: BasePart[];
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
    tokens: parts(model, "Tokens"),
    itemSpots: parts(model, "ItemSpots"),
  };
  match.SetAttribute("Map", model.Name);
  return current;
}

export function openExits() {
  // opening twice would count one escape twice
  if (!current || match.GetAttribute("ExitsOpen") === true) return;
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
          edit(player, (profile) => profile.escapes++);
          player.SetAttribute("Role", "spectator");
          player.Team = getSpectatorTeam();
          task.defer(() => player.LoadCharacterAsync());
        }
      }),
    );
  }
}

export function exitSpots(): Vector3[] {
  return current ? parts(current.model, "ExitZones").map((zone) => zone.Position) : [];
}

export function unloadMap() {
  for (const connection of connections) connection.Disconnect();
  connections.clear();
  current?.model.Destroy();
  current = undefined;
  match.SetAttribute("ExitsOpen", false);
}
