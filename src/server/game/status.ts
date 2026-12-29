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

interface InvisRecord {
  token: number;
  hidden: Map<BasePart | Decal, number>;
  guis: BillboardGui[];
}

const invisRecords = new Map<Model, InvisRecord>();

export function setInvisible(character: Model, seconds: number) {
  addStatus(character, "Invis", seconds);

  let record = invisRecords.get(character);
  if (!record) {
    record = {
      token: 0,
      hidden: new Map<BasePart | Decal, number>(),
      guis: [],
    };
    for (const item of character.GetDescendants()) {
      if ((item.IsA("BasePart") || item.IsA("Decal")) && item.Transparency < 1) {
        record.hidden.set(item, item.Transparency);
        item.Transparency = 1;
      } else if (item.IsA("BillboardGui") && item.Enabled) {
        record.guis.push(item);
        item.Enabled = false;
      }
    }
    invisRecords.set(character, record);
    character.Destroying.Once(() => invisRecords.delete(character));
  }

  const token = ++record.token;
  task.delay(seconds, () => {
    const current = invisRecords.get(character);
    if (!current || current.token !== token) return;
    for (const [item, was] of current.hidden) {
      if (item.Parent) item.Transparency = was;
    }
    for (const gui of current.guis) {
      if (gui.Parent) gui.Enabled = true;
    }
    invisRecords.delete(character);
  });
}
