import { Players } from "@rbxts/services";
import { getItem } from "shared/game/items";
import { getActionRemote } from "shared/game/net";
import { edit, getProfile } from "../data/profile";
import { debuffKiller, flatten, meleeTarget, push } from "./combat";
import { addStatus } from "./status";
import { canAct, fighters, humanoidOf, killerPlayer, playSound, rootOf } from "./state";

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
    if (killer && meleeTarget(root, aim, [killer], 7)) {
      debuffKiller(player, (_, character) => addStatus(character, "Stun", 1.5));
    }
    return true;
  },
  LinkedSword: (player, root, aim) => {
    const killer = killerPlayer();
    playSound(root, "rbxasset://sounds/swordlunge.wav", 0.6, 1);
    if (killer && meleeTarget(root, aim, [killer], 9)) {
      debuffKiller(player, (target) => push(target, flatten(aim).mul(80).add(new Vector3(0, 30, 0))));
    }
    return true;
  },
  Illumina: (player, root, aim) => {
    playSound(root, "rbxasset://sounds/unsheath.wav", 0.6, 1.4);
    push(player, flatten(aim).mul(95).add(new Vector3(0, 18, 0)));
    return true;
  },
};

function use(player: Player, slot: 0 | 1, aim: Vector3) {
  const root = rootOf(player);
  if (fighters.get(player)?.side !== "survivor" || !root || !canAct(player)) return;
  if (os.clock() < (ready.get(player) ?? 0)) return;

  const profile = getProfile(player);
  const item = getItem(profile?.slots[slot]);
  if (!profile || !item || (profile.items[item.id] ?? 0) < 1) return;
  if (!EFFECTS[item.id]?.(player, root, aim)) return;

  ready.set(player, os.clock() + 8);
  edit(player, (p) => (p.items[item.id] -= 1));
}

export function startItems() {
  getActionRemote().OnServerEvent.Connect((player, ...args: unknown[]) => {
    const [kind, slot, aim] = args as [unknown, unknown, unknown];
    if (kind !== "item" || (slot !== 0 && slot !== 1) || !typeIs(aim, "Vector3")) return;
    if (aim.Magnitude !== aim.Magnitude || aim.Magnitude < 0.01 || aim.Magnitude > 2) return;
    use(player, slot, aim.Unit);
  });
  Players.PlayerRemoving.Connect((player) => ready.delete(player));
}
