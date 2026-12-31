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

// vaulting and mantling: a short scripted curve from here to over (or onto) the ledge
let vault: { from: CFrame; control: Vector3; to: Vector3; t: number; length: number; exit: Vector3 } | undefined;

function tryVault(): boolean {
  if (!character || !humanoid || !root || vault) return false;
  const move = humanoid.MoveDirection;
  if (move.Magnitude < 0.1) return false;
  const forward = new Vector3(move.X, 0, move.Z).Unit;

  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [character];
  params.RespectCanCollide = true;

  // feet to root centre. R6 has no HipHeight
  const rootHeight = humanoid.RigType === Enum.HumanoidRigType.R6 ? 3 : humanoid.HipHeight + root.Size.Y / 2;
  const origin = root.Position;
  const feet = origin.Y - rootHeight;

  let face: RaycastResult | undefined;
  for (const height of [1, 2.6]) {
    face = Workspace.Raycast(new Vector3(origin.X, feet + height, origin.Z), forward.mul(3.2), params);
    if (face) break;
  }
  if (!face || math.abs(face.Normal.Y) > 0.3 || !face.Instance.Anchored) return false;

  const down = (ahead: number) => {
    const at = face!.Position.add(forward.mul(ahead));
    return Workspace.Raycast(new Vector3(at.X, feet + 7.5, at.Z), new Vector3(0, -12, 0), params);
  };

  const lip = down(0.3);
  if (!lip) return false;
  const height = lip.Position.Y - feet;
  if (height < 1.2 || height > 6.5) return false;

  const beyond = down(2.8);
  const vaulting = height <= 4.5 && beyond !== undefined && beyond.Position.Y < lip.Position.Y - 1;
  const landing = vaulting ? beyond!.Position : down(1.4)?.Position;
  if (!landing) return false;

  const to = landing.add(new Vector3(0, rootHeight + 0.1, 0));
  // room to stand at the far end, and nothing overhead on the way up
  if (Workspace.Raycast(landing.add(new Vector3(0, 0.1, 0)), new Vector3(0, 4.5, 0), params)) return false;
  if (Workspace.Raycast(origin, new Vector3(0, math.max(lip.Position.Y + 2.5 - origin.Y, 1), 0), params)) return false;

  const peak = lip.Position.Y + rootHeight * (vaulting ? 0.75 : 1) + 0.3;
  const mid = vaulting ? face.Position.add(forward.mul(0.6)) : face.Position.sub(forward.mul(0.8));
  vault = {
    from: CFrame.lookAt(origin, origin.add(forward)),
    control: new Vector3(mid.X, 2 * peak - (origin.Y + to.Y) / 2, mid.Z),
    to,
    t: 0,
    length: vaulting ? 0.36 : 0.5,
    exit: forward.mul(vaulting ? 18 : 6),
  };
  character.SetAttribute("Vaulting", true);
  return true;
}

function stepVault(dt: number) {
  if (!vault || !root || !character) return;
  vault.t = math.min(vault.t + dt / vault.length, 1);
  const t = vault.t;
  const a = vault.from.Position.Lerp(vault.control, t);
  const b = vault.control.Lerp(vault.to, t);
  root.CFrame = vault.from.Rotation.add(a.Lerp(b, t));
  root.AssemblyAngularVelocity = Vector3.zero;
  root.AssemblyLinearVelocity = t < 1 ? Vector3.zero : vault.exit;
  if (t >= 1) {
    vault = undefined;
    character.SetAttribute("Vaulting", undefined);
  }
}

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
  root.AssemblyLinearVelocity = normal.mul(32).add(new Vector3(0, 28, 0));
}

function jumpPressed() {
  if (!humanoid || !root || humanoid.Health <= 0) return;
  if (!character || vault) return;
  if (hasStatus(character, "Stun") || hasStatus(character, "Ragdoll") || hasStatus(character, "Rooted")) return;
  if (!gripNormal && tryVault()) return;
  // vaulting works in the lobby too, the rest is for characters in a round
  const info = def();
  if (!info) return;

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
    root.AssemblyLinearVelocity = new Vector3(v.X, 30, v.Z);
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
  vault = undefined;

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
  if (vault) {
    if (hasStatus(character, "Stun") || hasStatus(character, "Ragdoll")) {
      vault = undefined;
      character.SetAttribute("Vaulting", undefined);
    } else {
      stepVault(dt);
      return;
    }
  }
  // grounded, human-sized jumps. walls get vaulted instead of hopped
  humanoid.UseJumpPower = false;
  const held = hasStatus(character, "Stun") || hasStatus(character, "Rooted") || hasStatus(character, "Ragdoll");
  humanoid.JumpHeight = held ? 0 : info?.jump === "Light" ? 4 : 3.2;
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
    root.AssemblyLinearVelocity = v.add(new Vector3(0, 40 * dt, 0));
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
