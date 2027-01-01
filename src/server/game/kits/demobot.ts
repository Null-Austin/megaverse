import { RunService, TweenService } from "@rbxts/services";
import { hasStatus } from "shared/game/status";
import { damage, flatten, meleeTarget, push } from "../combat";
import { addStatus, slow } from "../status";
import { debrisFolder, effects, playSound, rootOf, survivors } from "../state";
import { stillUp, type AbilityFn, type UseInfo } from "./types";

const PINK = Color3.fromRGB(214, 43, 160);
const RED = Color3.fromRGB(196, 20, 20);

const traps: BasePart[] = [];

function power(info: UseInfo) {
  return hasStatus(info.character, "Strength") ? 1.3 : 1;
}

// stunned mid windup = the attack is gone
function interrupted(info: UseInfo) {
  return !stillUp(info) || hasStatus(info.character, "Stun") || hasStatus(info.character, "Ragdoll");
}

const crush: AbilityFn = (info) => {
  effects.FireClient(info.player, "anim", "heavy");
  slow(info.character, 0.7, 0.55);
  playSound(info.root, "rbxasset://sounds/swordlunge.wav", 0.4, 0.6);

  task.delay(0.55, () => {
    if (interrupted(info)) return;
    const look = info.root.CFrame.LookVector;
    const target = meleeTarget(info.root, look, survivors(), 8.5, 7);
    if (target) damage(target, 30 * power(info));
  });
};

const grab: AbilityFn = (info) => {
  effects.FireClient(info.player, "anim", "lunge");
  addStatus(info.character, "Rooted", 0.9);
  playSound(info.root, "rbxasset://sounds/unsheath.wav", 0.8, 0.5);

  task.delay(0.9, () => {
    if (interrupted(info)) return;

    const spike = new Instance("Part");
    spike.Anchored = true;
    spike.CanCollide = false;
    spike.CanQuery = false;
    spike.Material = Enum.Material.Neon;
    spike.Color = PINK;
    spike.Size = new Vector3(0.6, 0.6, 9);
    spike.CFrame = info.root.CFrame.mul(new CFrame(1.2, 0, -5));
    spike.Parent = debrisFolder();
    task.delay(0.25, () => spike.Destroy());

    const target = meleeTarget(info.root, info.root.CFrame.LookVector, survivors(), 12, 4);
    if (!target) return;
    const victim = target.Character;
    if (!victim || !damage(target, 5 * power(info))) return;

    addStatus(victim, "Ragdoll", 1.6);
    addStatus(info.character, "Rooted", 0.6);

    task.delay(0.6, () => {
      if (!stillUp(info)) return;
      const throwDir = flatten(info.root.CFrame.LookVector);
      push(target, throwDir.mul(75).add(new Vector3(0, 35, 0)));

      // did they land by a subspace ball?
      task.delay(0.55, () => {
        const landed = rootOf(target);
        if (!landed) return;
        const inTrap = traps.some((t) => t.Parent !== undefined && t.Position.sub(landed.Position).Magnitude < 14);
        damage(target, (inTrap ? 35 : 20) * power(info));
      });
    });
  });
};

function explode(ball: Part, mult: number) {
  const blast = new Instance("Part");
  blast.Shape = Enum.PartType.Ball;
  blast.Anchored = true;
  blast.CanCollide = false;
  blast.CanQuery = false;
  blast.Material = Enum.Material.ForceField;
  blast.Color = PINK;
  blast.Size = Vector3.one;
  blast.Position = ball.Position;
  blast.Parent = debrisFolder();
  TweenService.Create(blast, new TweenInfo(0.3), { Size: Vector3.one.mul(22), Transparency: 1 }).Play();
  task.delay(0.35, () => blast.Destroy());

  for (const target of survivors()) {
    const root = rootOf(target);
    if (!root || root.Position.sub(ball.Position).Magnitude > 11) continue;
    damage(target, 20 * mult);
    push(target, flatten(root.Position.sub(ball.Position)).mul(40).add(new Vector3(0, 30, 0)));
  }
}

const subspace: AbilityFn = (info) => {
  // only 3 out at once
  if (traps.size() >= 3) traps.shift()?.Destroy();

  const ball = new Instance("Part");
  ball.Name = "Subspace";
  ball.Shape = Enum.PartType.Ball;
  ball.Size = new Vector3(2.4, 2.4, 2.4);
  ball.Color = Color3.fromRGB(20, 12, 24);
  ball.Material = Enum.Material.Metal;
  ball.Anchored = true;
  ball.CanCollide = false;
  ball.Position = info.root.Position.add(flatten(info.root.CFrame.LookVector).mul(5));

  for (const face of [Vector3.xAxis, Vector3.yAxis, Vector3.zAxis]) {
    const spike = new Instance("Part");
    spike.Anchored = true;
    spike.CanCollide = false;
    spike.CanQuery = false;
    spike.Color = PINK;
    spike.Material = Enum.Material.Neon;
    spike.Size = new Vector3(0.35, 0.35, 0.35).add(face.mul(3.2));
    spike.Position = ball.Position;
    spike.Parent = ball;
  }

  ball.Parent = debrisFolder();
  traps.push(ball);

  const mult = power(info);
  task.spawn(() => {
    let shots = 0;
    task.wait(1.5);
    while (ball.Parent && shots < 4) {
      let closest: Player | undefined;
      let best = 22;
      for (const target of survivors()) {
        const root = rootOf(target);
        const character = target.Character;
        if (!root || !character || hasStatus(character, "Invis")) continue;
        const dist = root.Position.sub(ball.Position).Magnitude;
        if (dist < best) {
          best = dist;
          closest = target;
        }
      }

      if (closest) {
        shots++;
        const root = rootOf(closest)!;
        const shot = new Instance("Part");
        shot.Anchored = true;
        shot.CanCollide = false;
        shot.CanQuery = false;
        shot.Color = PINK;
        shot.Material = Enum.Material.Neon;
        shot.Size = new Vector3(0.25, 0.25, best);
        shot.CFrame = CFrame.lookAt(ball.Position, root.Position).mul(new CFrame(0, 0, -best / 2));
        shot.Parent = debrisFolder();
        task.delay(0.12, () => shot.Destroy());
        playSound(ball, "rbxasset://sounds/clickfast.wav", 1, 0.5);
        damage(closest, 10 * mult);
        task.wait(1.4);
      } else {
        task.wait(0.2);
      }
    }

    // 5th time it just explodes
    if (ball.Parent) {
      explode(ball, mult);
      const index = traps.indexOf(ball);
      if (index >= 0) traps.remove(index);
      ball.Destroy();
    }
  });
};

const rsod: AbilityFn = (info) => {
  addStatus(info.character, "Rooted", 2);
  playSound(info.root, "rbxasset://sounds/electronicpingshort.wav", 1, 0.45);

  const screen = info.character.FindFirstChild("Screen", true) as BasePart | undefined;
  const glow = new Instance("PointLight");
  glow.Color = RED;
  glow.Range = 4;
  glow.Brightness = 1;
  glow.Parent = screen ?? info.root;
  TweenService.Create(glow, new TweenInfo(1.6), { Range: 24, Brightness: 6 }).Play();

  task.delay(1.6, () => {
    glow.Destroy();
    if (interrupted(info)) return;

    const length = 225;
    const start = info.root.CFrame.mul(new CFrame(0, 1, -2));

    // stays behind for a few seconds as a wall
    const beam = new Instance("Part");
    beam.Name = "RSoD";
    beam.Anchored = true;
    beam.CanCollide = true;
    beam.Material = Enum.Material.Neon;
    beam.Color = RED;
    beam.Transparency = 0.25;
    beam.Size = new Vector3(2, 1000, length);
    beam.CFrame = start.mul(new CFrame(0, -0.5, -length / 2 - 2));
    beam.Parent = debrisFolder();

    const hit = new Set<Player>();
    const conn = RunService.Heartbeat.Connect(() => {
      for (const target of survivors()) {
        const root = rootOf(target);
        if (!root || hit.has(target)) continue;
        const p = beam.CFrame.PointToObjectSpace(root.Position);
        if (math.abs(p.X) < 3 && math.abs(p.Y) < 500 && math.abs(p.Z) < length / 2) {
          hit.add(target);
          damage(target, 35 * power(info));
          push(target, beam.CFrame.RightVector.mul(p.X >= 0 ? 45 : -45));
        }
      }
    });

    task.delay(0.4, () => {
      conn.Disconnect();
      beam.Transparency = 0.7;
    });
    task.delay(8.75, () => beam.Destroy());
  });
};

export function resetTraps() {
  traps.clear();
}

export const demobot: AbilityFn[] = [crush, grab, subspace, rsod];
