import { Players, ReplicatedStorage, Workspace } from "@rbxts/services";
import { SETTINGS } from "shared/game/settings";
import { getActionRemote } from "shared/game/net";
import { bacon } from "./kits/bacon";
import { demobot } from "./kits/demobot";
import { haylo } from "./kits/haylo";
import { nullKit } from "./kits/null";
import type { AbilityFn } from "./kits/types";
import { damage, slamTargets } from "./combat";
import { addStatus } from "./status";
import { canAct, fighters, match, playSound, rootOf, survivors } from "./state";

const KITS: Record<string, AbilityFn[]> = { DemoBot: demobot, Null: nullKit, Haylo: [haylo[1], haylo[2], haylo[0]], Bacon: bacon };

const poundReady = new Map<Player, number>();

function duplicates(id: string) {
  let count = 0;
  for (const [, def] of fighters) {
    if (def.id === id) count++;
  }
  return math.max(0, count - 1);
}

function useAbility(player: Player, slot: number, aim: Vector3) {
  const def = fighters.get(player);
  const ability = def?.abilities[slot];
  const run = def ? KITS[def.id]?.[slot] : undefined;
  const character = player.Character;
  const root = rootOf(player);
  if (!def || !ability || !run || !character || !root || !canAct(player)) return;
  if (ability.lmsOnly && match.GetAttribute("LMS") !== true) return;
  // hands are full
  if (((player.GetAttribute("Holding") as number | undefined) ?? -1) >= 0) return;

  const now = Workspace.GetServerTimeNow();
  const ready = (player.GetAttribute(`Cd${slot}`) as number | undefined) ?? 0;
  if (now < ready) {
    // token can always be cancelled
    if (def.id === "Bacon" && slot === 1 && character.FindFirstChild("MegaToken")) run({ player, character, root, aim });
    return;
  }

  const charges = (player.GetAttribute("Charges") as number | undefined) ?? 0;
  if (ability.cost !== undefined && charges < ability.cost) return;

  const result = run({ player, character, root, aim });
  if (result === false) return;

  if (ability.cost !== undefined) player.SetAttribute("Charges", charges - ability.cost);

  let cooldown = typeIs(result, "number") ? result : ability.cooldown;
  if (def.id === "Bacon") cooldown = 0;
  const matchFolder = ReplicatedStorage.FindFirstChild("Match");
  const globalMultiplier = (matchFolder?.GetAttribute("CooldownMultiplier") as number | undefined) ?? 1;
  if (globalMultiplier === globalMultiplier && globalMultiplier > 0) cooldown *= globalMultiplier;
  if (def.side === "survivor" && !ability.lmsOnly) cooldown += duplicates(def.id) * SETTINGS.duplicatePenalty;
  // killer rage (crashout)
  if (def.side === "killer" && character.GetAttribute("Fx_Strength") !== undefined) {
    const left = (character.GetAttribute("Fx_Strength") as number) - now;
    if (left > 0) cooldown *= 0.5;
  }

  player.SetAttribute(`Cd${slot}`, now + cooldown);
  player.SetAttribute(`CdLen${slot}`, cooldown);
}

// killer only: slam down out of a jump
function groundPound(player: Player) {
  const def = fighters.get(player);
  const root = rootOf(player);
  if (!def || def.side !== "killer" || !root || !canAct(player)) return;
  if (os.clock() < (poundReady.get(player) ?? 0)) return;
  poundReady.set(player, os.clock() + 8);

  playSound(root, "rbxasset://sounds/action_jump_land.mp3", 1, 0.5);
  for (const target of slamTargets(root, survivors())) damage(target, 15);
}

export function resetCooldowns(player: Player) {
  for (let i = 0; i < 4; i++) {
    player.SetAttribute(`Cd${i}`, undefined);
    player.SetAttribute(`CdLen${i}`, undefined);
  }
  player.SetAttribute("Charges", 0);
  poundReady.delete(player);
}

export function startAbilities() {
  getActionRemote().OnServerEvent.Connect((player, ...args: unknown[]) => {
    const [kind, a, b, c] = args as [unknown, unknown, unknown, unknown];

    if (kind === "ability" && typeIs(a, "number") && typeIs(b, "Vector3")) {
      // NaN checks itself unequal
      if (b.Magnitude !== b.Magnitude || b.Magnitude < 0.01 || b.Magnitude > 2) return;
      useAbility(player, a, b.Unit);
    } else if (kind === "pound") {
      groundPound(player);
    } else if (kind === "stagger") {
      const character = player.Character;
      if (character) addStatus(character, "Ragdoll", 1.2);
    } else if (kind === "parkour" && (a === "vault" || a === "climb") && typeIs(b, "number") && b === b) {
      // only for show: lets other players see the climbing pose
      const body = player.Character;
      if (!body || body.GetAttribute("Parkour") !== undefined) return;
      body.SetAttribute("ParkourTime", math.clamp(b, 0.2, 1.4));
      body.SetAttribute("Parkour", a);
      if (typeIs(c, "number")) {
        const stamina = math.max(0, ((player.GetAttribute("StaminaPercentage") as number | undefined) ?? 100) - c);
        player.SetAttribute("StaminaPercentage", stamina);
        body.SetAttribute("VaultCost", c);
        if (stamina <= 0) {
          const character = player.Character;
          if (character) {
            character.SetAttribute("SlowTo", 0.55);
            addStatus(character, "Slow", 4);
          }
        }
      }
      task.delay(math.clamp(b, 0.2, 1.4), () => body.SetAttribute("Parkour", undefined));
    }
  });

  Players.PlayerRemoving.Connect((player) => poundReady.delete(player));
}
