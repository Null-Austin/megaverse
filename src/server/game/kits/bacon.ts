import { Workspace } from "@rbxts/services";
import { hasStatus } from "shared/game/status";
import { debuffKiller, flatten, meleeTarget, push } from "../combat";
import { addStatus, slow } from "../status";
import { banner, debrisFolder, effects, killerPlayer, playSound, rootOf, survivors } from "../state";
import { stillUp, type AbilityFn } from "./types";

const encouragement: AbilityFn = (info) => {
  playSound(info.root, "rbxasset://sounds/uuhhh.mp3", 1, 1.3);
  effects.FireClient(info.player, "anim", "cheer");

  let reached = 0;
  for (const other of survivors()) {
    if (other === info.player) continue;
    const root = rootOf(other);
    if (!root || !other.Character || root.Position.sub(info.root.Position).Magnitude > 25) continue;
    addStatus(other.Character, "Speed", 2);
    banner("Bacon yelled at you. Go go go", other);
    reached++;
  }

  if (reached > 0) return 30;
  addStatus(info.character, "Speed", 3);
  return 50;
};

const holding = new Map<Model, Part>();

const token: AbilityFn = (info) => {
  // pressing it again puts it away
  const out = holding.get(info.character);
  if (out) {
    out.Destroy();
    holding.delete(info.character);
    return false;
  }

  const hand = (info.character.FindFirstChild("RightHand") ?? info.character.FindFirstChild("Right Arm") ?? info.root) as BasePart;

  const part = new Instance("Part");
  part.Name = "MegaToken";
  part.Shape = Enum.PartType.Cylinder;
  part.Size = new Vector3(0.3, 1.8, 1.8);
  part.Color = Color3.fromRGB(35, 190, 255);
  part.Material = Enum.Material.Neon;
  part.CanCollide = false;
  part.Massless = true;
  part.CFrame = hand.CFrame.mul(new CFrame(0, -0.3, -1));
  const weld = new Instance("WeldConstraint");
  weld.Part0 = hand;
  weld.Part1 = part;
  weld.Parent = part;

  const prompt = new Instance("ProximityPrompt");
  prompt.ActionText = "Take";
  prompt.ObjectText = "Mega Token";
  prompt.MaxActivationDistance = 8;
  prompt.RequiresLineOfSight = false;
  // E and X are abilities
  prompt.KeyboardKeyCode = Enum.KeyCode.F;
  prompt.GamepadKeyCode = Enum.KeyCode.ButtonL1;
  prompt.Parent = part;

  part.Parent = info.character;
  holding.set(info.character, part);
  const since = Workspace.GetServerTimeNow();

  let taken = false;
  prompt.Triggered.Connect((other) => {
    if (taken || other === info.player || !survivors().includes(other)) return;
    const humanoid = other.Character?.FindFirstChildOfClass("Humanoid");
    if (!humanoid || humanoid.Health >= humanoid.MaxHealth) return;
    taken = true;
    humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + 30);
    playSound(part, "rbxasset://sounds/electronicpingshort.wav", 0.7, 1.5);
    part.Transparency = 1;
    task.delay(0.5, () => part.Destroy());
  });

  task.spawn(() => {
    while (part.Parent && !taken && stillUp(info)) {
      const hitAt = info.character.GetAttribute("Interrupted");
      if (typeIs(hitAt, "number") && hitAt > since) break;
      if (hasStatus(info.character, "Stun")) break;
      task.wait(0.1);
    }
    if (!taken) part.Destroy();
    if (holding.get(info.character) === part) holding.delete(info.character);
  });
};

const punch: AbilityFn = (info) => {
  effects.FireClient(info.player, "anim", "heavy");

  const arm = (info.character.FindFirstChild("RightLowerArm") ?? info.character.FindFirstChild("Right Arm") ?? info.root) as BasePart;
  const glow = new Instance("PointLight");
  glow.Range = 8;
  glow.Brightness = 4;
  glow.Parent = arm;
  const was = arm.Color;
  const material = arm.Material;
  arm.Color = Color3.fromRGB(255, 255, 255);
  arm.Material = Enum.Material.Neon;

  task.delay(0.45, () => {
    glow.Destroy();
    arm.Color = was;
    arm.Material = material;
    if (!stillUp(info) || hasStatus(info.character, "Stun")) return;

    playSound(info.root, "rbxasset://sounds/swordslash.wav", 0.9, 0.5);
    const killer = killerPlayer();
    if (!killer) return;
    const hit = meleeTarget(info.root, info.root.CFrame.LookVector, [killer], 8, 6);
    if (!hit) return;

    debuffKiller(info.player, (target, character) => {
      addStatus(character, "Stun", 3);
      addStatus(character, "Ragdoll", 3);
      push(target, flatten(info.root.CFrame.LookVector).mul(35).add(new Vector3(0, 25, 0)));
    });
  });
};

export function resetTokens() {
  holding.clear();
}

export const bacon: AbilityFn[] = [encouragement, token, punch];
