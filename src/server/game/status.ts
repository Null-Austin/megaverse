import { Workspace } from "@rbxts/services";
import { statusLeft, type StatusName } from "shared/game/status";

export function addStatus(character: Model, name: StatusName, seconds: number) {
  if (seconds <= 0) return;
  // never shorten one thats already running
  if (statusLeft(character, name) >= seconds) return;
  character.SetAttribute(`Fx_${name}`, Workspace.GetServerTimeNow() + seconds);
}

export function slow(character: Model, seconds: number, to = 0.6) {
  character.SetAttribute("SlowTo", to);
  addStatus(character, "Slow", seconds);
}

export function clearStatus(character: Model, name: StatusName) {
  character.SetAttribute(`Fx_${name}`, undefined);
}

export function setInvisible(character: Model, seconds: number) {
  addStatus(character, "Invis", seconds);

  const hidden = new Map<BasePart | Decal, number>();
  const guis: BillboardGui[] = [];
  for (const item of character.GetDescendants()) {
    if ((item.IsA("BasePart") || item.IsA("Decal")) && item.Transparency < 1) {
      hidden.set(item, item.Transparency);
      item.Transparency = 1;
    } else if (item.IsA("BillboardGui") && item.Enabled) {
      guis.push(item);
      item.Enabled = false;
    }
  }

  task.delay(seconds, () => {
    for (const [item, was] of hidden) item.Transparency = was;
    for (const gui of guis) gui.Enabled = true;
  });
}
