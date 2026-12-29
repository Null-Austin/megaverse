import { RunService, TweenService, Workspace } from "@rbxts/services";
import { hasStatus } from "shared/game/status";
import { debuffKiller, flatten, meleeTarget, push } from "../combat";
import { addStatus, setInvisible, slow } from "../status";
import { debrisFolder, effects, killerPlayer, playSound, rootOf } from "../state";
import { stillUp, type AbilityFn } from "./types";

const screenshot: AbilityFn = (info) => {
  slow(info.character, 0.5, 0.7);

  task.delay(0.5, () => {
    if (!stillUp(info) || hasStatus(info.character, "Stun")) return;
    playSound(info.root, "rbxasset://sounds/clickfast.wav", 1, 1.4);

    const flash = new Instance("PointLight");
    flash.Range = 30;
    flash.Brightness = 10;
    flash.Parent = info.root;
    task.delay(0.15, () => flash.Destroy());

    const killer = killerPlayer();
    const root = killer ? rootOf(killer) : undefined;
    // has to actually be looking at haylo
    if (killer && root) {
      const offset = info.root.Position.sub(root.Position);
      if (offset.Magnitude < 40 && flatten(offset).Dot(flatten(root.CFrame.LookVector)) > 0.2) {
        debuffKiller(info.player, (target) => effects.FireClient(target, "flash", 1.5));
      }
    }

    setInvisible(info.character, 2);
  });
};

const grid: AbilityFn = (info) => {
  const humanoid = info.character.FindFirstChildOfClass("Humanoid");
  if (!humanoid || humanoid.Health >= humanoid.MaxHealth) return false;

  const boxes: SelectionBox[] = [];
  for (const part of info.character.GetChildren()) {
    if (!part.IsA("BasePart") || part.Transparency >= 1) continue;
    const box = new Instance("SelectionBox");
    box.Adornee = part;
    box.Color3 = Color3.fromRGB(70, 255, 90);
    box.LineThickness = 0.03;
    box.Parent = part;
    boxes.push(box);
  }

  const slowAt = Workspace.GetServerTimeNow();
  slow(info.character, 6, 0.55);

  task.spawn(() => {
    let healed = 0;
    while (healed < 30 && stillUp(info) && humanoid.Health < humanoid.MaxHealth) {
      task.wait(0.4);
      humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + 2);
      healed += 2;
    }
    for (const box of boxes) box.Destroy();
    const endsAt = info.character.GetAttribute("Fx_Slow") as number | undefined;
    if (endsAt !== undefined && endsAt <= slowAt + 6.1) {
      info.character.SetAttribute("Fx_Slow", undefined);
    }
  });
};

const blast: AbilityFn = (info) => {
  const shot = new Instance("Part");
  shot.Shape = Enum.PartType.Ball;
  shot.Size = new Vector3(1.4, 1.4, 1.4);
  shot.Material = Enum.Material.Neon;
  shot.Color = Color3.fromRGB(90, 200, 255);
  shot.Anchored = true;
  shot.CanCollide = false;
  shot.CanQuery = false;
  shot.Position = info.root.Position.add(flatten(info.aim).mul(2));
  shot.Parent = debrisFolder();
  playSound(info.root, "rbxasset://sounds/swordlunge.wav", 0.6, 1.8);

  const dir = flatten(info.aim);
  let travelled = 0;
  const conn = RunService.Heartbeat.Connect((dt) => {
    travelled += 110 * dt;
    shot.Position = shot.Position.add(dir.mul(110 * dt));

    const killer = killerPlayer();
    const root = killer ? rootOf(killer) : undefined;
    const hit = root !== undefined && root.Position.sub(shot.Position).Magnitude < 4.5;
    if (hit) {
      debuffKiller(info.player, (target) => {
        push(target, dir.mul(70).add(new Vector3(0, 25, 0)));
        slow(target.Character!, 1, 0.5);
      });
    }

    if (hit || travelled > 70) {
      conn.Disconnect();
      TweenService.Create(shot, new TweenInfo(0.15), { Transparency: 1, Size: shot.Size.mul(2.5) }).Play();
      task.delay(0.2, () => shot.Destroy());
    }
  });
};

export const haylo: AbilityFn[] = [screenshot, grid, blast];
