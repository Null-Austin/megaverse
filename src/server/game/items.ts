import { Players, Workspace } from "@rbxts/services";
import { getItem, ITEMS, MAX_HELD } from "shared/game/items";
import { getActionRemote } from "shared/game/net";
import { buildModel, place } from "shared/models/kit";
import { debuffKiller, flatten, meleeTarget, push } from "./combat";
import { addStatus } from "./status";
import { canAct, debrisFolder, effects, fighters, humanoidOf, killerPlayer, playSound, rootOf } from "./state";

const ready = new Map<Player, number>();

// false = nothing happened, keep the item
const EFFECTS: Record<string, (player: Player, root: BasePart, aim: Vector3) => boolean> = {
  Burger: (player, root) => {
    const humanoid = humanoidOf(player);
    if (!humanoid || humanoid.Health >= humanoid.MaxHealth) return false;
    humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + 30);
    playSound(root, "rbxasset://sounds/electronicpingshort.wav", 0.6, 0.8);
    return true;
  },
  Knife: (player, root, aim) => {
    const killer = killerPlayer();
    playSound(root, "rbxasset://sounds/swordslash.wav", 0.6, 1.3);
    // swinging and missing still breaks it
    const hit = meleeTarget(root, aim, killer ? [killer] : [], 7, 6);
    if (hit) debuffKiller(player, (_, character) => addStatus(character, "Stun", 1.5));
    return true;
  },
  LinkedSword: (player, root, aim) => {
    const killer = killerPlayer();
    playSound(root, "rbxasset://sounds/swordlunge.wav", 0.6, 1);
    const hit = meleeTarget(root, aim, killer ? [killer] : [], 9, 6);
    if (hit) debuffKiller(player, (target) => push(target, flatten(aim).mul(80).add(new Vector3(0, 30, 0))));
    return true;
  },
  Illumina: (player, root, aim) => {
    playSound(root, "rbxasset://sounds/unsheath.wav", 0.6, 1.4);
    push(player, flatten(aim).mul(95).add(new Vector3(0, 18, 0)));
    return true;
  },
  MedBag: (player, root) => {
    const humanoid = humanoidOf(player);
    if (!humanoid || humanoid.Health >= humanoid.MaxHealth) return false;
    task.spawn(() => {
      for (let i = 0; i < 6 && humanoid.Parent && humanoid.Health > 0 && humanoid.Health < humanoid.MaxHealth; i++) {
        humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + 10);
        playSound(root, "rbxasset://sounds/electronicpingshort.wav", 0.5, 1.2);
        task.wait(0.5);
      }
    });
    return true;
  },
  GualaCola: (player, root) => {
    const character = player.Character;
    if (!character) return false;
    addStatus(character, "Speed", 8);
    effects.FireClient(player, "flash", 0.8);
    playSound(root, "rbxasset://sounds/electronicpingshort.wav", 0.8, 1.8);
    return true;
  },
  Flashbang: (player, root, aim) => {
    const killer = killerPlayer();
    if (!killer) return true;
    const hit = meleeTarget(root, aim, [killer], 24, 14);
    if (hit) debuffKiller(player, (target) => effects.FireClient(target, "flash", 3));
    playSound(root, "rbxasset://sounds/electronicpingshort.wav", 0.9, 0.6);
    return true;
  },
  Freezeray: (player, root, aim) => {
    const killer = killerPlayer();
    if (!killer) return true;
    const hit = meleeTarget(root, aim, [killer], 12, 8);
    if (!hit) return true;
    debuffKiller(player, (target, character) => {
      addStatus(character, "Stun", 3);
      addStatus(character, "Ragdoll", 3);
      const killerRoot = rootOf(target);
      if (!killerRoot) return;
      const ice = new Instance("Part");
      ice.Name = "FreezerayIce";
      ice.Shape = Enum.PartType.Ball;
      ice.Size = new Vector3(7, 8, 7);
      ice.Color = Color3.fromRGB(150, 230, 255);
      ice.Material = Enum.Material.Ice;
      ice.Transparency = 0.15;
      ice.Anchored = true;
      ice.CanCollide = true;
      ice.Position = killerRoot.Position;
      ice.Parent = debrisFolder();
      task.delay(3, () => ice.Destroy());
    });
    playSound(root, "rbxasset://sounds/unsheath.wav", 1, 1.2);
    return true;
  },
};

// Held0 / Held1 = what's in your two slots, Holding = which one is in your hand
const slotName = (slot: number) => `Held${slot}`;

function holding(player: Player): number {
  return (player.GetAttribute("Holding") as number | undefined) ?? -1;
}

function inHand(player: Player) {
  const character = player.Character;
  character?.FindFirstChild("HeldItem")?.Destroy();
  const slot = holding(player);
  const id = slot >= 0 ? (player.GetAttribute(slotName(slot)) as string | undefined) : undefined;
  if (!character || !id) return;

  const hand = (character.FindFirstChild("RightHand") ?? character.FindFirstChild("Right Arm") ?? character.FindFirstChild("HumanoidRootPart")) as BasePart | undefined;
  if (!hand) return;
  const grip = hand.FindFirstChild("RightGripAttachment") as Attachment | undefined;
  const offset = grip ? grip.CFrame : new CFrame(0, hand.Name === "Right Arm" ? -1 : -0.15, 0).mul(CFrame.Angles(math.rad(-90), 0, 0));
  const model = buildModel(id);
  model.Name = "HeldItem";
  place(model, hand.CFrame.mul(offset));
  const weld = new Instance("WeldConstraint");
  weld.Part0 = hand;
  weld.Part1 = model.PrimaryPart!;
  weld.Parent = model.PrimaryPart;
  model.Parent = character;
}

function put(player: Player, slot: number) {
  player.SetAttribute("Holding", slot);
  inHand(player);
}

export function clearItems(player: Player) {
  for (let i = 0; i < MAX_HELD; i++) player.SetAttribute(slotName(i), undefined);
  put(player, -1);
  ready.delete(player);
}

export function spawnPickup(id: string, at: Vector3) {
  const def = getItem(id);
  if (!def) return;

  // the invisible handle is the thing that's anchored; everything hangs off it
  const model = buildModel(id);
  const part = model.PrimaryPart!;
  const tilt = id === "Burger" || id === "TNT" ? 0 : 160;
  place(model, new CFrame(at.add(new Vector3(0, id === "Burger" ? 0.4 : 2.6, 0))).mul(CFrame.Angles(0, math.rad(math.random(0, 359)), math.rad(tilt))));
  part.Anchored = true;

  const glow = new Instance("PointLight");
  glow.Color = Color3.fromRGB(255, 220, 140);
  glow.Range = 7;
  glow.Parent = part;

  const prompt = new Instance("ProximityPrompt");
  prompt.ActionText = "Pick up";
  prompt.ObjectText = def.name;
  prompt.HoldDuration = 0.4;
  prompt.MaxActivationDistance = 8;
  prompt.RequiresLineOfSight = false;
  // E and X are abilities
  prompt.KeyboardKeyCode = Enum.KeyCode.F;
  prompt.GamepadKeyCode = Enum.KeyCode.ButtonL1;
  prompt.Parent = part;

  prompt.Triggered.Connect((player) => {
    if (!model.Parent || fighters.get(player)?.side !== "survivor" || !canAct(player)) return;
    const root = rootOf(player);
    if (!root || root.Position.sub(part.Position).Magnitude > 12) return;
    for (let i = 0; i < MAX_HELD; i++) {
      if (player.GetAttribute(slotName(i)) !== undefined) continue;
      player.SetAttribute(slotName(i), id);
      playSound(root, "rbxasset://sounds/clickfast.wav", 0.8, 1.2);
      model.Destroy();
      return;
    }
  });

  model.Parent = debrisFolder();
}

// a handful of random items in random spots
export function scatterItems(spots: BasePart[], count: number) {
  const open = [...spots];
  for (let i = 0; i < count && open.size() > 0; i++) {
    const spot = open.remove(math.random(0, open.size() - 1))!;
    spawnPickup(ITEMS[math.random(0, ITEMS.size() - 1)].id, spot.Position);
  }
}

// whatever you were carrying falls where you did
export function dropAll(player: Player, at: Vector3) {
  for (let i = 0; i < MAX_HELD; i++) {
    const id = player.GetAttribute(slotName(i)) as string | undefined;
    if (id !== undefined) spawnPickup(id, at.add(new Vector3(i * 2 - 1, -3, 0)));
  }
  clearItems(player);
}

function floorUnder(position: Vector3, character: Model) {
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [character, debrisFolder()];
  const hit = Workspace.Raycast(position, new Vector3(0, -40, 0), params);
  return hit ? hit.Position : position.sub(new Vector3(0, 3, 0));
}

function act(player: Player, what: unknown, slot: unknown, aim: unknown) {
  const root = rootOf(player);
  const character = player.Character;
  if (fighters.get(player)?.side !== "survivor" || !root || !character || !canAct(player)) return;

  if (what === "hold" && (slot === 0 || slot === 1)) {
    if (player.GetAttribute(slotName(slot)) === undefined) return;
    put(player, holding(player) === slot ? -1 : slot);
    return;
  }

  const held = holding(player);
  if (held < 0) return;
  const id = player.GetAttribute(slotName(held)) as string | undefined;
  if (id === undefined) return;

  if (what === "drop") {
    player.SetAttribute(slotName(held), undefined);
    put(player, -1);
    const front = root.Position.add(flatten(root.CFrame.LookVector).mul(3));
    spawnPickup(id, floorUnder(front, character));
  } else if (what === "use" && typeIs(aim, "Vector3")) {
    if (aim.Magnitude !== aim.Magnitude || aim.Magnitude < 0.01 || aim.Magnitude > 2) return;
    if (os.clock() < (ready.get(player) ?? 0)) return;
    if (!EFFECTS[id]?.(player, root, aim.Unit)) return;
    ready.set(player, os.clock() + 2);
    player.SetAttribute(slotName(held), undefined);
    put(player, -1);
  }
}

export function startItems() {
  getActionRemote().OnServerEvent.Connect((player, ...args: unknown[]) => {
    const [kind, what, slot, aim] = args as [unknown, unknown, unknown, unknown];
    if (kind === "item") act(player, what, slot, aim);
  });
  Players.PlayerRemoving.Connect((player) => ready.delete(player));
}
