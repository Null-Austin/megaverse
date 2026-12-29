import { Players, RunService, StarterGui, UserInputService, Workspace } from "@rbxts/services";
import { getCharacter, type CharacterDef } from "shared/game/characters";
import { getActionRemote, getEffectRemote } from "shared/game/net";
import { hasStatus } from "shared/game/status";

// jump / wallkick / fall types from the doc, plus the killer's double jump and slam

const player = Players.LocalPlayer;
const action = getActionRemote();
const effects = getEffectRemote();

let character: Model | undefined;
let humanoid: Humanoid | undefined;
let root: BasePart | undefined;

let lastRequest = 0;
let jumpedAt = 0;
let holdingJump = 0;
let doubleUsed = false;
let pounding = false;
let lastWall: Vector3 | undefined;
let gripUntil = 0;
let gripNormal: Vector3 | undefined;
let ragdolled = false;

function def(): CharacterDef | undefined {
  return getCharacter(character?.GetAttribute("CharacterId"));
}

function airborne() {
  const state = humanoid?.GetState();
  return state === Enum.HumanoidStateType.Freefall || state === Enum.HumanoidStateType.Jumping;
}

function findWall(): Vector3 | undefined {
  if (!root || !character) return undefined;
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [character];

  const cf = root.CFrame;
  for (const dir of [cf.LookVector, cf.RightVector, cf.RightVector.mul(-1), cf.LookVector.mul(-1)]) {
    const hit = Workspace.Raycast(root.Position, dir.mul(2.6), params);
    if (hit && hit.Instance.CanCollide && math.abs(hit.Normal.Y) < 0.3) return hit.Normal;
  }
  return undefined;
}

function kick(normal: Vector3) {
  if (!root) return;
  gripUntil = 0;
  gripNormal = undefined;
  lastWall = normal;
  root.AssemblyLinearVelocity = normal.mul(32).add(new Vector3(0, 48, 0));
}

function jumpPressed() {
  if (!humanoid || !root || humanoid.Health <= 0) return;
  const info = def();
  if (!info || !character || hasStatus(character, "Stun") || hasStatus(character, "Ragdoll")) return;

  if (gripNormal) {
    kick(gripNormal);
    return;
  }
  if (!airborne() || os.clock() - jumpedAt < 0.2 || pounding) return;

  const wall = info.wallKick !== "None" ? findWall() : undefined;
  // same wall twice in a row doesn't count
  if (wall && (!lastWall || wall.Dot(lastWall) < 0.9)) {
    if (info.wallKick === "Grip") {
      gripNormal = wall;
      gripUntil = os.clock() + 2.5;
    } else {
      kick(wall);
    }
    return;
  }

  if (info.side === "killer" && !doubleUsed) {
    doubleUsed = true;
    const v = root.AssemblyLinearVelocity;
    root.AssemblyLinearVelocity = new Vector3(v.X, 50, v.Z);
  }
}

// fires every frame while held, so a gap means it's a new press
UserInputService.JumpRequest.Connect(() => {
  const now = os.clock();
  const fresh = now - lastRequest > 0.15;
  lastRequest = now;
  if (fresh) jumpPressed();
});

function slam() {
  if (!root || def()?.side !== "killer" || !airborne() || pounding) return;
  if (os.clock() - jumpedAt < 0.15) return;
  pounding = true;
  root.AssemblyLinearVelocity = new Vector3(0, -110, 0);
}

UserInputService.InputBegan.Connect((input) => {
  if (input.KeyCode !== Enum.KeyCode.C && input.KeyCode !== Enum.KeyCode.ButtonB) return;
  if (UserInputService.GetFocusedTextBox()) return;
  slam();
});

// the touch button in the hud
player.GetAttributeChangedSignal("Slam").Connect(slam);

function onCharacter(model: Model) {
  character = model;
  humanoid = model.WaitForChild("Humanoid") as Humanoid;
  root = model.WaitForChild("HumanoidRootPart") as BasePart;
  doubleUsed = false;
  pounding = false;
  gripNormal = undefined;
  lastWall = undefined;
  ragdolled = false;

  humanoid.StateChanged.Connect((_, state) => {
    if (state === Enum.HumanoidStateType.Jumping) jumpedAt = os.clock();
    if (state === Enum.HumanoidStateType.Landed || state === Enum.HumanoidStateType.Running) {
      doubleUsed = false;
      lastWall = undefined;
      gripNormal = undefined;
      if (pounding) {
        pounding = false;
        action.FireServer("pound");
      }
    }
  });
}

if (player.Character) task.spawn(onCharacter, player.Character);
player.CharacterAdded.Connect(onCharacter);

RunService.Heartbeat.Connect((dt) => {
  if (!character || !humanoid || !root || humanoid.Health <= 0) return;
  const info = def();
  if (!info) return;

  const down = hasStatus(character, "Ragdoll");
  if (down !== ragdolled) {
    ragdolled = down;
    humanoid.PlatformStand = down;
    if (down) {
      root.AssemblyAngularVelocity = root.CFrame.RightVector.mul(6);
    } else {
      humanoid.ChangeState(Enum.HumanoidStateType.GettingUp);
    }
  }

  const stuck = down || hasStatus(character, "Stun") || hasStatus(character, "Rooted");
  humanoid.UseJumpPower = true;
  humanoid.JumpPower = stuck ? 0 : info.jump === "Light" ? 60 : 48;

  if (gripNormal) {
    if (os.clock() > gripUntil || stuck) {
      lastWall = gripNormal;
      gripNormal = undefined;
    } else {
      root.AssemblyLinearVelocity = new Vector3(0, -1, 0);
    }
    return;
  }

  if (!airborne()) return;
  const v = root.AssemblyLinearVelocity;

  if (info.jump === "Boost" && os.clock() - jumpedAt < 0.28 && os.clock() - lastRequest < 0.1) {
    root.AssemblyLinearVelocity = v.add(new Vector3(0, 110 * dt, 0));
  } else if (info.fall === "Flutter" && v.Y < -26) {
    root.AssemblyLinearVelocity = new Vector3(v.X, -26, v.Z);
  } else if (info.fall === "Glitched" && v.Y < 0) {
    root.AssemblyLinearVelocity = v.add(new Vector3(0, -70 * dt, 0));
  }
});

// --- things the server asks us to do to ourselves ---

const ANIMS_R15: Record<string, [string, number]> = {
  slash: ["rbxassetid://522635514", 1.25],
  heavy: ["rbxassetid://522635514", 0.7],
  lunge: ["rbxassetid://522638767", 0.9],
  cheer: ["rbxassetid://507770677", 1.4],
};
const ANIMS_R6: Record<string, [string, number]> = {
  slash: ["rbxassetid://129967390", 1.2],
  heavy: ["rbxassetid://129967390", 0.7],
  lunge: ["rbxassetid://129967478", 0.95],
  cheer: ["rbxassetid://129423030", 1.3],
};
const loaded = new Map<string, Animation>();

effects.OnClientEvent.Connect((kind: unknown, value: unknown) => {
  if (kind === "push" && typeIs(value, "Vector3") && root && humanoid) {
    humanoid.ChangeState(Enum.HumanoidStateType.Freefall);
    root.AssemblyLinearVelocity = value;
  } else if (kind === "anim" && typeIs(value, "string")) {
    if (!humanoid) return;
    const isR6 = humanoid.RigType === Enum.HumanoidRigType.R6;
    const entry = (isR6 ? ANIMS_R6 : ANIMS_R15)[value];
    const animator = humanoid.FindFirstChildOfClass("Animator");
    if (!entry || !animator) return;
    const key = `${isR6 ? "r6" : "r15"}:${value}`;
    let animation = loaded.get(key);
    if (!animation) {
      animation = new Instance("Animation");
      animation.AnimationId = entry[0];
      loaded.set(key, animation);
    }
    const track = animator.LoadAnimation(animation);
    track.Priority = Enum.AnimationPriority.Action2;
    track.Play(0.05, 1, entry[1]);
  }
});

// we draw our own health bar. SetCoreGuiEnabled can fail if it runs too early
task.spawn(() => {
  while (!pcall(() => StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Health, false))[0]) task.wait(0.5);
});
