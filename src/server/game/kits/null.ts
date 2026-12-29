import { applyEffect } from "shared/poisonEffects";
import { hasStatus } from "shared/game/status";
import { addStatus, setInvisible } from "../status";
import { damage, flatten, meleeTarget, push } from "../combat";
import { effects, playSound, survivors } from "../state";
import { stillUp, type AbilityFn, type UseInfo } from "./types";

function interrupted(info: UseInfo) {
  return !stillUp(info) || hasStatus(info.character, "Stun") || hasStatus(info.character, "Ragdoll");
}

// Slot 0: Slash — fast close swing
const slash: AbilityFn = (info: UseInfo) => {
  effects.FireClient(info.player, "anim", "slash");
  playSound(info.root, "rbxasset://sounds/swordslash.wav", 1.15, 0.45);
  task.delay(0.12, () => {
    if (interrupted(info)) return;
    const hit = meleeTarget(info.root, info.root.CFrame.LookVector, survivors(), 7.5, 4.5);
    if (hit) damage(hit, 22);
  });
};

// Slot 1: Corrupt — short lunge that applies stacking poison
const corrupt: AbilityFn = (info: UseInfo) => {
  effects.FireClient(info.player, "anim", "lunge");
  const dir = flatten(info.aim);
  push(info.player, dir.mul(52).add(new Vector3(0, 10, 0)));
  playSound(info.root, "rbxasset://sounds/electronicpingshort.wav", 0.55, 0.6);
  task.delay(0.2, () => {
    if (interrupted(info)) return;
    const hit = meleeTarget(info.root, info.root.CFrame.LookVector, survivors(), 9, 5);
    if (hit) {
      damage(hit, 14);
      const hum = hit.Character?.FindFirstChildOfClass("Humanoid");
      if (hum) applyEffect(hum, "poison", 5, 1, 4);
    }
  });
};

// Slot 2: Static — brief invisibility for ambush positioning
const staticCloak: AbilityFn = (info: UseInfo) => {
  setInvisible(info.character, 3.5);
  playSound(info.root, "rbxasset://sounds/electronicpingshort.wav", 2.2, 0.3);
};

// Slot 3: Desync — speed surge for Null, slow nearby survivors
const desync: AbilityFn = (info: UseInfo) => {
  addStatus(info.character, "Speed", 5);
  const hum = info.character.FindFirstChildOfClass("Humanoid");
  if (hum) applyEffect(hum, "speed", 5, 1, 1);
  playSound(info.root, "rbxasset://sounds/action_jump_land.mp3", 0.6, 0.7);

  for (const p of survivors()) {
    const tRoot = p.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
    if (!tRoot || !p.Character) continue;
    if (tRoot.Position.sub(info.root.Position).Magnitude <= 30) {
      addStatus(p.Character, "Slow", 3);
    }
  }
};

export const nullKit: AbilityFn[] = [slash, corrupt, staticCloak, desync];
