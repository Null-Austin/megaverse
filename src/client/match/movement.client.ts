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
let doubleUsed = 0;
let pounding = false;
let lastWall: Vector3 | undefined;
let gripUntil = 0;
let gripNormal: Vector3 | undefined;
let ragdolled = false;
let fallStart = 0;

// vaulting and climbing: a scripted path from here over (or up onto) a ledge
const DEFAULT_MAX_CLIMB = 12.5;
let maxClimb = DEFAULT_MAX_CLIMB;

interface Vault {
  kind: "vault" | "climb";
  from: CFrame;
  into: Vector3;
  // [time 0..1, position]
  path: [number, Vector3][];
  t: number;
  length: number;
  exit: Vector3;
}
let vault: Vault | undefined;
let autoVaultAt = 0;

function endVault() {
  vault = undefined;
  character?.SetAttribute("Vaulting", undefined);
}

// only things you can actually see can be climbed
function solid(part: BasePart) {
  return part.Anchored && part.Transparency === 0;
}

function tryVault(): boolean {
  if (!character || !humanoid || !root || vault) return false;
  if (character.GetAttribute("VaultEnabled") === false) return false;
  maxClimb = (character.GetAttribute("MaxVaultHeight") as number | undefined) ?? DEFAULT_MAX_CLIMB;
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
  const flat = (a: Vector3) => new Vector3(a.X - origin.X, 0, a.Z - origin.Z).Magnitude;
  const ahead = (y: number, length: number) => Workspace.Raycast(new Vector3(origin.X, y, origin.Z), forward.mul(length), params);

  let face: RaycastResult | undefined;
  for (let height = 1; height <= 12; height += 1) {
    face = ahead(feet + height, 3.2);
    if (face) break;
  }
  if (!face || math.abs(face.Normal.Y) > 0.3 || !solid(face.Instance)) return false;
  const normal = new Vector3(face.Normal.X, 0, face.Normal.Z).Unit;
  const into = normal.mul(-1);
  if (forward.Dot(into) < 0.45) return false;

  // walk rays up the wall until one gets past it, that gap is just above the ledge
  const reach = flat(face.Position);
  let gap: number | undefined;
  for (let y = face.Position.Y + 0.5; y <= feet + maxClimb + 0.5; y += 0.5) {
    const hit = ahead(y, 4.2);
    if (!hit || flat(hit.Position) > reach + 0.8) {
      gap = y;
      break;
    }
  }
  if (gap === undefined) return false;

  const down = (inward: number, fromY: number, length: number) => {
    const at = face!.Position.add(into.mul(inward));
    return Workspace.Raycast(new Vector3(at.X, fromY, at.Z), new Vector3(0, -length, 0), params);
  };
  const lip = down(0.2, gap + 0.1, 1.2);
  if (!lip || !solid(lip.Instance)) return false;
  const top = lip.Position.Y;
  const height = top - feet;
  if (height < 1.2 || height > maxClimb) return false;

  const beyond = down(2.8, top + 0.5, height + 5);
  const thin = beyond !== undefined && beyond.Position.Y < top - 1;
  const kind = thin && height <= 5 ? "vault" : "climb";
  const vaultCost = kind === "vault" ? 10 : 3;
  const stamina = (player.GetAttribute("StaminaPercentage") as number | undefined) ?? 100;
  const vaultReady = (character.GetAttribute("VaultReady") as number | undefined) ?? 0;
  if (stamina < vaultCost || Workspace.GetServerTimeNow() < vaultReady) return false;
  character.SetAttribute("VaultReady", Workspace.GetServerTimeNow() + (kind === "vault" ? 0.15 : 0.25));

  let endPoint: Vector3;
  if (thin) {
    endPoint = new Vector3(beyond!.Position.X, kind === "vault" ? beyond!.Position.Y + rootHeight : top + rootHeight, beyond!.Position.Z);
  } else {
    const floor = down(1.4, top + 0.6, 1.4) ?? lip;
    endPoint = floor.Position.add(new Vector3(0, rootHeight + 0.1, 0));
  }

  // nothing overhead on the way up, or where you end up
  const upBy = math.max(top + 1.5 - origin.Y, 1);
  if (Workspace.Raycast(origin, new Vector3(0, upBy, 0), params)) return false;
  if (Workspace.Raycast(lip.Position.add(new Vector3(0, 0.1, 0)), new Vector3(0, 3, 0), params)) return false;

  const hug = face.Position.add(normal.mul(0.9));
  const at = (y: number) => new Vector3(hug.X, y, hug.Z);
  let path: [number, Vector3][];
  let length: number;

  if (kind === "vault") {
    const peak = top + rootHeight * 0.6;
    const over = face.Position.add(into.mul(0.6));
    const control = new Vector3(over.X, 2 * peak - (origin.Y + endPoint.Y) / 2, over.Z);
    path = [[0, origin]];
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      path.push([t, origin.Lerp(control, t).Lerp(control.Lerp(endPoint, t), t)]);
    }
    length = 0.46;
  } else {
    const hang = math.max(origin.Y, top - 2.6);
    const press = top + 1;
    const mid = new Vector3((hug.X + endPoint.X) / 2, math.max(endPoint.Y, press) + 0.2, (hug.Z + endPoint.Z) / 2);
    path = [
      [0, origin],
      [0.3, at(hang)],
      [0.45, at(hang + 0.2)],
      [0.75, at(math.max(press, hang))],
      [0.87, mid],
      [1, endPoint],
    ];
    length = 0.45 + height * 0.055;
  }

  vault = {
    kind,
    from: root.CFrame,
    into,
    path,
    t: 0,
    length,
    exit: into.mul(kind === "vault" ? 18 : thin ? 10 : 3),
  };
  character.SetAttribute("VaultTime", length);
  character.SetAttribute("Vaulting", kind);
  // so everyone else sees the move
  action.FireServer("parkour", kind, length, vaultCost);
  return true;
}

function stepVault(dt: number) {
  if (!vault || !root) return;
  vault.t = math.min(vault.t + dt / vault.length, 1);
  const t = vault.t;

  const path = vault.path;
  let i = 0;
  while (i < path.size() - 2 && t > path[i + 1][0]) i++;
  const [t0, a] = path[i];
  const [t1, b] = path[i + 1];
  let x = math.clamp((t - t0) / (t1 - t0), 0, 1);
  // climbs ease in and out of every beat, vaults keep their momentum
  if (vault.kind === "climb") x = x * x * (3 - 2 * x);
  const position = a.Lerp(b, x);

  const facing = CFrame.lookAt(Vector3.zero, vault.into);
  root.CFrame = vault.from.Rotation.Lerp(facing, math.min(t / 0.18, 1)).add(position);
  root.AssemblyAngularVelocity = Vector3.zero;
  root.AssemblyLinearVelocity = t < 1 ? Vector3.zero : vault.exit;
  if (t >= 1) endVault();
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

  if (os.clock() - autoVaultAt > 0.12 && humanoid.MoveDirection.Magnitude > 0.1) {
    autoVaultAt = os.clock();
    if (tryVault()) return;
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

  const doubleJumpCount = (character.GetAttribute("DoubleJumpCount") as number | undefined) ?? (info.side === "killer" ? 1 : 0);
  if (doubleJumpCount > doubleUsed) {
    doubleUsed++;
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
  humanoid.UseJumpPower = false;
  const adminJumpHeight = model.GetAttribute("AdminJumpHeight") as number | undefined;
  humanoid.JumpHeight = adminJumpHeight ?? 0;
  humanoid.SetStateEnabled(Enum.HumanoidStateType.Jumping, adminJumpHeight !== undefined && adminJumpHeight > 0);
  if (humanoid.RigType !== Enum.HumanoidRigType.R6) humanoid.HipHeight += 0.15;
  doubleUsed = 0;
  pounding = false;
  gripNormal = undefined;
  lastWall = undefined;
  ragdolled = false;
  vault = undefined;

  humanoid.StateChanged.Connect((_, state) => {
    if (state === Enum.HumanoidStateType.Jumping) {
      jumpedAt = os.clock();
      fallStart = root!.Position.Y;
    }
    if (state === Enum.HumanoidStateType.Freefall && fallStart === 0) fallStart = root!.Position.Y;
    if (state === Enum.HumanoidStateType.Landed || state === Enum.HumanoidStateType.Running) {
      if (fallStart > 0 && root && def()?.side !== "killer") {
        const drop = math.max(0, fallStart - root.Position.Y);
        const playerHeight = root.Size.Y + 3;
        if (drop > playerHeight * 1.6 && math.random() < math.clamp(drop / (playerHeight * 5), 0.1, 0.6)) {
          action.FireServer("stagger");
        }
      }
      fallStart = 0;
      doubleUsed = 0;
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
      endVault();
    } else {
      stepVault(dt);
      return;
    }
  }
  // Sprinting into ledges vaults/climbs without a normal jump.
  humanoid.UseJumpPower = false;
  const adminJumpHeight = character.GetAttribute("AdminJumpHeight") as number | undefined;
  humanoid.JumpHeight = adminJumpHeight ?? 0;
  humanoid.SetStateEnabled(Enum.HumanoidStateType.Jumping, adminJumpHeight !== undefined && adminJumpHeight > 0);
  const held = hasStatus(character, "Stun") || hasStatus(character, "Rooted") || hasStatus(character, "Ragdoll");
  if (held) humanoid.JumpHeight = 0;
  if (!info) return;

  if (
    character.GetAttribute("Sprinting") === true &&
    humanoid.MoveDirection.Magnitude > 0.1 &&
    os.clock() - autoVaultAt > 0.15
  ) {
    autoVaultAt = os.clock();
    if (tryVault()) return;
  }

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
