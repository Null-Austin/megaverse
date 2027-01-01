import { Workspace } from "@rbxts/services";
import { statusLeft, type StatusName } from "shared/game/status";

export function addStatus(character: Model, name: StatusName, seconds: number) {
  if (seconds <= 0) return;
  // never shorten one thats already running
  if (statusLeft(character, name) >= seconds) return;
  character.SetAttribute(`Fx_${name}`, Workspace.GetServerTimeNow() + seconds);
  if (name === "Stun") {
    const ragdollUntil = Workspace.GetServerTimeNow() + seconds;
    const current = (character.GetAttribute("Fx_Ragdoll") as number | undefined) ?? 0;
    if (current < ragdollUntil) character.SetAttribute("Fx_Ragdoll", ragdollUntil);
  }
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
  // puts back whatever was hidden
  undo: (() => void)[];
  added: RBXScriptConnection;
}

const invisRecords = new Map<Model, InvisRecord>();

// everything that would give an invisible body away: limbs, but also outlines, lights and tags
function hide(item: Instance, undo: (() => void)[]) {
  if (item.IsA("BasePart") || item.IsA("Decal")) {
    const was = item.Transparency;
    if (was >= 1) return;
    item.Transparency = 1;
    undo.push(() => (item.Transparency = was));
  } else if (item.IsA("SelectionBox")) {
    item.Visible = false;
    undo.push(() => (item.Visible = true));
  } else if (item.IsA("BillboardGui") || item.IsA("Highlight") || item.IsA("Light") || item.IsA("ParticleEmitter") || item.IsA("Trail")) {
    if (!item.Enabled) return;
    item.Enabled = false;
    undo.push(() => (item.Enabled = true));
  }
}

export function setInvisible(character: Model, seconds: number) {
  addStatus(character, "Invis", seconds);

  let record = invisRecords.get(character);
  if (!record) {
    const undo: (() => void)[] = [];
    for (const item of character.GetDescendants()) hide(item, undo);
    // things that turn up while you're gone (Grid's outlines, a pulled out item) are hidden too
    const added = character.DescendantAdded.Connect((item) => hide(item, undo));
    record = { token: 0, undo, added };
    invisRecords.set(character, record);
    character.Destroying.Once(() => invisRecords.delete(character));
  }

  const token = ++record.token;
  task.delay(seconds, () => {
    const current = invisRecords.get(character);
    if (!current || current.token !== token) return;
    current.added.Disconnect();
    for (const restore of current.undo) restore();
    invisRecords.delete(character);
  });
}
