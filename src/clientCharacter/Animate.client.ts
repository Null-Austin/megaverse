import {
  Players,
  RunService,
  Teams,
  UserInputService,
  Workspace,
} from "@rbxts/services";

import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";
import { getCharacter } from "shared/game/characters";
import { CLIMB, SLIDE, VAULT, samplePose, type Pose } from "shared/game/poses";
import { speedMultiplier } from "shared/game/status";

// ============================================================
// CONFIGURATION
// ============================================================

const CONFIG = {
  WalkSpeed: 16 * 1.1,
  SprintSpeed: 26 * 1.075,
  SlideSpeed: 42,
  SlideTime: 0.75,
  DiveSpeed: 36,
  DiveUp: 38,
  Cooldown: 0.5,
  killerSpeedMult: 1.08,

  MaxStamina: 100,
  SprintDrain: 18,
  StaminaRegen: 9,
  SprintResumeThreshold: 30,

  FOV: 70,
  SprintFOV: 82,
  SlideFOV: 90,
  DiveFOV: 94,

  FaceCamera: false,
};

const IDS_R15: Record<string, string> = {
  idle: "507766388",
  walk: "507777826",
  run: "507767714",
  jump: "507765000",
  fall: "507767968",
  climb: "507765644",
  sit: "2506281703",
  swim: "507784897",
  swimidle: "507785072",

  toolnone: "507768375",
  toolslash: "522635514",
  toollunge: "522638767",

  wave: "507770239",
  point: "507770453",
  dance: "507771019",
  dance2: "507776043",
  dance3: "507777268",
  laugh: "507770818",
  cheer: "507770677",

  slidePose: "2506281703",
  diveFall: "507767968",
};

const IDS_R6: Record<string, string> = {
  idle: "180435571",
  walk: "180426354",
  run: "180426354",
  jump: "125750702",
  fall: "180436148",
  climb: "180436334",
  sit: "178130996",
  swim: "180426354",
  swimidle: "180435571",

  toolnone: "182393478",
  toolslash: "129967390",
  toollunge: "129967478",

  wave: "128777973",
  point: "128853357",
  dance: "182435998",
  dance2: "182436842",
  dance3: "182436935",
  laugh: "129423131",
  cheer: "129423030",

  slidePose: "178130996",
  diveFall: "180436148",
};

const EMOTES = new Set<string>([
  "wave",
  "point",
  "dance",
  "dance2",
  "dance3",
  "laugh",
  "cheer",
]);

const PLAY_ONCE = new Set<string>([
  "jump",
  "toolslash",
  "toollunge",
  "wave",
  "point",
  "laugh",
  "cheer",
]);

const PRIORITY: Record<string, Enum.AnimationPriority> = {
  slidePose: Enum.AnimationPriority.Movement,
  diveFall: Enum.AnimationPriority.Movement,

  toolnone: Enum.AnimationPriority.Action,
  toolslash: Enum.AnimationPriority.Action2,
  toollunge: Enum.AnimationPriority.Action2,
};

const State = Enum.HumanoidStateType;

const GROUNDED = new Set<Enum.HumanoidStateType>([
  State.Running,
  State.RunningNoPhysics,
  State.Landed,
]);

const BUSY = new Set<Enum.HumanoidStateType>([
  State.Seated,
  State.Climbing,
  State.Swimming,
  State.Physics,
  State.Ragdoll,
  State.FallingDown,
  State.GettingUp,
  State.PlatformStanding,
  State.Dead,
]);

// ============================================================
// CHARACTER
// ============================================================

const player = Players.LocalPlayer;
const character = script.Parent as Model;

const humanoid = character.WaitForChild("Humanoid") as Humanoid;
const root = character.WaitForChild("HumanoidRootPart") as BasePart;
const animator = humanoid.WaitForChild("Animator") as Animator;

const IS_R6 = humanoid.RigType === Enum.HumanoidRigType.R6;
const IDS = IS_R6 ? IDS_R6 : IDS_R15;

// loading tracks before the rig is in the world fails now and then, mostly on R15 avatars
while (!character.IsDescendantOf(Workspace)) character.AncestryChanged.Wait();

for (const track of animator.GetPlayingAnimationTracks()) {
  track.Stop(0);
}

const connections: RBXScriptConnection[] = [];

type Action = "slide" | "dive" | "land";

let action: Action | undefined;
let actionStart = 0;
let actionDir = Vector3.zero;
let airTime = 0;
let fallTime = 0;
let landDip = 0;
let running = false;
let smoothSpeed = CONFIG.WalkSpeed;

let readyAt = 0;
let jumpUntil = 0;
let jumpWasEnabled = true;

let sprintToggle = false;
let wasMoving = false;
let crouching = false;

let stamina = CONFIG.MaxStamina;
let staminaExhausted = false;
let lastMeterPercentage = -1;

player.SetAttribute("StaminaPercentage", 100);

function setCrouching(enabled: boolean) {
  crouching = enabled;
  character.SetAttribute("Crouching", enabled ? true : undefined);
  character.SetAttribute("Blocking", enabled ? true : undefined);
}

ContextActionService.BindAction(
  "OmniCrouch",
  (_name, inputState) => {
    if (inputState === Enum.UserInputState.Begin) setCrouching(true);
    else if (inputState === Enum.UserInputState.End || inputState === Enum.UserInputState.Cancel) setCrouching(false);
    return Enum.ContextActionResult.Pass;
  },
  true,
  Enum.KeyCode.LeftControl,
  Enum.KeyCode.ButtonL3,
);
ContextActionService.SetTitle("OmniCrouch", "Crouch");

// ============================================================
// ANIMATION TRACKS
// ============================================================

const tracks = new Map<string, AnimationTrack>();
const SKIN_ANIM_ATTR: Record<string, string> = {
  idle: "Anim_Idle",
  walk: "Anim_Walk",
  run: "Anim_Run",
  jump: "Anim_Jump",
  fall: "Anim_Fall",
};

function getTrack(name: string): AnimationTrack {
  let track = tracks.get(name);

  if (track !== undefined) {
    return track;
  }

  const attrName = SKIN_ANIM_ATTR[name];
  const skinOverride = attrName ? (character.GetAttribute(attrName) as string | undefined) : undefined;
  const folder = script.FindFirstChild(name);
  const existingAnimation = folder?.FindFirstChildOfClass("Animation");

  let animation: Animation;

  if (skinOverride !== undefined && skinOverride.size() > 0) {
    animation = new Instance("Animation");
    animation.AnimationId = string.match(skinOverride, "^rbxassetid://")[0]
      ? skinOverride
      : `rbxassetid://${skinOverride}`;
  } else if (existingAnimation) {
    animation = existingAnimation;
  } else {
    animation = new Instance("Animation");
    animation.AnimationId = `rbxassetid://${IDS[name]}`;
  }

  const [ok, loaded] = pcall(() => animator.LoadAnimation(animation));
  if (ok) {
    track = loaded;
  } else {
    const fallback = new Instance("Animation");
    fallback.AnimationId = `rbxassetid://${IDS[name]}`;
    track = animator.LoadAnimation(fallback);
  }
  track.Priority = PRIORITY[name] ?? Enum.AnimationPriority.Core;
  track.Looped = !PLAY_ONCE.has(name);

  tracks.set(name, track);

  return track;
}

const SETS: Record<string, Record<string, number>> = {
  move: {
    walk: 1,
    run: 0.001,
  },

  slide: {
    slidePose: 1,
  },

  dive: {
    diveFall: 1,
    slidePose: 0.01,
  },
};

let animState: string | undefined;
let playing: Record<string, number> = {};
let lastSpeed: number | undefined;

function setState(name: string | undefined, fade: number): void {
  if (animState === name) {
    return;
  }

  const nextState: Record<string, number> =
    name && name !== "emote"
      ? SETS[name] ?? { [name]: 1 }
      : {};

  for (const [trackName] of pairs(playing)) {
    if (nextState[trackName] === undefined) {
      tracks.get(trackName)?.Stop(fade);
    }
  }

  for (const [trackName, weight] of pairs(nextState)) {
    getTrack(trackName).Play(fade, weight);
  }

  animState = name;
  playing = nextState;
  lastSpeed = undefined;
}

function setSpeed(speed: number, ...names: string[]): void {
  if (
    lastSpeed !== undefined &&
    math.abs(speed - lastSpeed) < 0.02
  ) {
    return;
  }

  lastSpeed = speed;

  for (const name of names) {
    getTrack(name).AdjustSpeed(speed);
  }
}

// ============================================================
// EMOTE STATE
// ============================================================

let emoteTrack: AnimationTrack | undefined;

function stopEmote(): void {
  if (!emoteTrack) {
    return;
  }

  emoteTrack.Stop(0.1);
  emoteTrack = undefined;
}

// ============================================================
// BODY POSE
// ============================================================

interface SavedTransform {
  base: CFrame;
  written: CFrame;
}

interface BodyRecord {
  root: CFrame;
  waist: CFrame;
  dir: Vector3;
  reversed: boolean;
  saved: Map<Instance, SavedTransform>;
  elbow: number;
  dust?: ParticleEmitter;
  // the parkour move being posed, and how strongly any keyframe pose shows
  move?: { kind: string; start: number; length: number };
  pose?: Pose;
  weight: number;
}

const records = new Map<Model, BodyRecord>();

function getRecord(model: Model): BodyRecord {
  let record = records.get(model);

  if (!record) {
    record = {
      root: CFrame.identity,
      waist: CFrame.identity,
      dir: new Vector3(0, 0, -1),
      reversed: false,
      elbow: 0,
      weight: 0,
      saved: new Map<Instance, SavedTransform>(),
    };

    records.set(model, record);
  }

  return record;
}

// Both types are supported by the pose system.
// Transform is accessed through this shared interface.
type TransformJoint = Motor6D | AnimationConstraint;

interface JointTransform {
  Transform: CFrame;
}

function readTransform(joint: TransformJoint): CFrame {
  return (joint as TransformJoint & JointTransform).Transform;
}

function writeTransform(joint: TransformJoint, value: CFrame): void {
  (joint as TransformJoint & JointTransform).Transform = value;
}

function findJoint(
  model: Model,
  partName: string,
  jointName: string,
): TransformJoint | undefined {
  const part = model.FindFirstChild(partName);

  if (!part) {
    return undefined;
  }

  for (const child of part.GetChildren()) {
    if (
      child.Name === jointName &&
      (child.IsA("Motor6D") || child.IsA("AnimationConstraint"))
    ) {
      return child;
    }
  }

  return undefined;
}

function same(a: CFrame, b: CFrame): boolean {
  return (
    a.Position.sub(b.Position).Magnitude < 1e-4 &&
    a.XVector.sub(b.XVector).Magnitude < 1e-4 &&
    a.YVector.sub(b.YVector).Magnitude < 1e-4
  );
}

// the frame a joint rotates in. R15 joints are square to the body, R6 ones are turned
function jointFrame(joint: TransformJoint): CFrame {
  if (joint.IsA("Motor6D")) return joint.C0.Rotation;
  return joint.Attachment0?.CFrame.Rotation ?? CFrame.identity;
}

// offset and override are both given in body space. offset adds onto the animation,
// override replaces it by `weight`
function applyOffset(
  record: BodyRecord,
  joint: TransformJoint | undefined,
  offset: CFrame,
  override?: CFrame,
  weight = 0,
): void {
  if (!joint) {
    return;
  }

  const current = readTransform(joint);
  const saved = record.saved.get(joint);

  let base = current;

  if (saved && same(current, saved.written)) {
    base = saved.base;
  }

  const frame = jointFrame(joint);
  const inJoint = (cf: CFrame) => frame.Inverse().mul(cf).mul(frame);

  let written = inJoint(offset).mul(base);
  if (override && weight > 0.001) written = written.Lerp(inJoint(override), weight);

  writeTransform(joint, written);

  record.saved.set(joint, {
    base,
    written,
  });
}

// [R15 part, R15 joint, R6 joint in Torso, pose columns for pitch and roll]
const LIMBS: [string, string, string | undefined, number, number | undefined][] = [
  ["RightUpperArm", "RightShoulder", "Right Shoulder", 3, 4],
  ["LeftUpperArm", "LeftShoulder", "Left Shoulder", 5, 6],
  ["RightLowerArm", "RightElbow", undefined, 7, undefined],
  ["LeftLowerArm", "LeftElbow", undefined, 8, undefined],
  ["RightUpperLeg", "RightHip", "Right Hip", 9, undefined],
  ["LeftUpperLeg", "LeftHip", "Left Hip", 10, undefined],
  ["RightLowerLeg", "RightKnee", undefined, 11, undefined],
  ["LeftLowerLeg", "LeftKnee", undefined, 12, undefined],
];

function turn(pitch: number, roll = 0) {
  return CFrame.Angles(math.rad(pitch), 0, math.rad(roll));
}

// which keyframe pose a body should be in right now, if any
function keyframes(
  record: BodyRecord,
  model: Model,
  mode: Action | undefined,
  dt: number,
): void {
  const mine = model === character;
  const kind = model.GetAttribute(mine ? "Vaulting" : "Parkour");

  if (typeIs(kind, "string")) {
    if (!record.move || record.move.kind !== kind) {
      const length = (model.GetAttribute(mine ? "VaultTime" : "ParkourTime") as number | undefined) ?? 0.6;
      record.move = { kind, start: os.clock(), length };
    }
  } else {
    record.move = undefined;
  }

  let target = 0;
  if (record.move) {
    const t = math.clamp((os.clock() - record.move.start) / record.move.length, 0, 1);
    record.pose = samplePose(record.move.kind === "vault" ? VAULT : CLIMB, t);
    target = 1;
  } else if (mode === "slide") {
    record.pose = SLIDE;
    target = 1;
  }
  record.weight += (target - record.weight) * (1 - math.exp(-(target > 0 ? 24 : 12) * dt));
}

function targetPose(
  record: BodyRecord,
  rootPart: BasePart,
  mode: Action | undefined,
  grounded: boolean,
  drop: number,
  landed: boolean,
): [CFrame, CFrame] {
  const velocity = rootPart.CFrame.VectorToObjectSpace(
    rootPart.AssemblyLinearVelocity,
  );

  const flat = new Vector3(velocity.X, 0, velocity.Z);
  const speed = flat.Magnitude;

  if (speed > 1) {
    record.dir = flat.Unit;
  }

  const dir = record.dir;
  const angle = math.atan2(dir.X, -dir.Z);
  const tiltAxis = Vector3.yAxis.Cross(dir);

  if (mode === "slide") {
    const hips = new CFrame(0, -drop, 0)
      .mul(CFrame.fromAxisAngle(tiltAxis, math.rad(-25)))
      .mul(CFrame.Angles(0, -angle, 0));

    const waist = CFrame.Angles(
      0,
      math.clamp(angle, -1.2, 1.2),
      0,
    );

    return [hips, waist];
  }

  if (mode === "dive") {
    const hips = new CFrame(0, landed ? -drop : 0, 0)
      .mul(CFrame.fromAxisAngle(tiltAxis, math.rad(80)));

    return [hips, CFrame.identity];
  }

  if (grounded && speed > 1) {
    if (math.abs(angle) > math.rad(110)) {
      record.reversed = true;
    } else if (math.abs(angle) < math.rad(80)) {
      record.reversed = false;
    }

    let legs = angle;

    if (record.reversed) {
      legs -= math.sign(angle) * math.pi;
    }

    legs = math.clamp(legs, -1.4, 1.4);

    const lean = speed > CONFIG.WalkSpeed + 3 ? 15 : 4;

    const hips = CFrame.fromAxisAngle(
      tiltAxis,
      math.rad(lean),
    ).mul(CFrame.Angles(0, -legs, 0));

    const waist = CFrame.Angles(0, legs, 0);

    return [hips, waist];
  }

  record.reversed = false;

  return [CFrame.identity, CFrame.identity];
}

// ============================================================
// REMOTE PLAYER POSES
// ============================================================

function remoteMode(
  otherHumanoid: Humanoid,
  otherRoot: BasePart,
): Action | undefined {
  const otherAnimator =
    otherHumanoid.FindFirstChildOfClass("Animator");

  if (!otherAnimator) {
    return undefined;
  }

  let sitting = false;
  let falling = false;

  for (const track of otherAnimator.GetPlayingAnimationTracks()) {
    const animationId = track.Animation?.AnimationId;
    const id = animationId
      ? string.match(animationId, "%d+$")[0]
      : undefined;

    if (id === IDS.slidePose) {
      sitting = true;
    } else if (id === IDS.diveFall) {
      falling = true;
    }
  }

  if (!sitting) {
    return undefined;
  }

  if (falling) {
    return "dive";
  }

  const velocity = otherRoot.AssemblyLinearVelocity;
  const flat = new Vector3(velocity.X, 0, velocity.Z);

  return flat.Magnitude > 5 ? "slide" : undefined;
}

// white kicked-up dust. every client makes its own, so it shows for everyone
function getDust(record: BodyRecord, rootPart: BasePart, feet: number): ParticleEmitter {
  if (record.dust && record.dust.IsDescendantOf(rootPart)) return record.dust;

  const at = new Instance("Attachment");
  at.Name = "Dust";
  at.Position = new Vector3(0, -feet, 0.8);
  at.Parent = rootPart;

  const dust = new Instance("ParticleEmitter");
  dust.Texture = "rbxasset://textures/particles/smoke_main.dds";
  dust.Color = new ColorSequence(Color3.fromRGB(240, 238, 232));
  dust.Size = new NumberSequence([new NumberSequenceKeypoint(0, 0.7), new NumberSequenceKeypoint(1, 3)]);
  dust.Transparency = new NumberSequence([new NumberSequenceKeypoint(0, 0.35), new NumberSequenceKeypoint(1, 1)]);
  dust.Lifetime = new NumberRange(0.35, 0.65);
  dust.Speed = new NumberRange(3, 7);
  dust.SpreadAngle = new Vector2(35, 35);
  dust.RotSpeed = new NumberRange(-60, 60);
  dust.Rotation = new NumberRange(0, 360);
  dust.Drag = 3;
  dust.Acceleration = new Vector3(0, 2, 0);
  dust.EmissionDirection = Enum.NormalId.Back;
  dust.Enabled = false;
  dust.Parent = at;

  record.dust = dust;
  return dust;
}

function poseStep(dt: number): void {
  const alpha = 1 - math.exp(-14 * dt);

  for (const [model] of records) {
    if (!model.Parent) records.delete(model);
  }

  for (const other of Players.GetPlayers()) {
    const model = other.Character;

    if (!model) {
      continue;
    }

    const otherHumanoid =
      model.FindFirstChildOfClass("Humanoid");

    const otherRoot = model.FindFirstChild("HumanoidRootPart");

    if (
      !otherHumanoid ||
      !otherRoot ||
      !otherRoot.IsA("BasePart") ||
      otherHumanoid.Health <= 0
    ) {
      continue;
    }
    const otherR6 = otherHumanoid.RigType === Enum.HumanoidRigType.R6;

    const record = getRecord(model);

    let hips = CFrame.identity;
    let waist = CFrame.identity;
    let elbow = 0;
    let dustRate = 0;
    let mode2: Action | undefined;

    const state = otherHumanoid.GetState();

    if (
      !otherHumanoid.SeatPart &&
      !BUSY.has(state)
    ) {
      let mode: Action | undefined;
      let grounded = false;
      let landed = false;

      if (model === character) {
        if (action === "slide") {
          mode = "slide";
        } else if (action) {
          mode = "dive";
        }

        grounded = GROUNDED.has(state);
        landed = action === "land";
      } else {
        mode = remoteMode(otherHumanoid, otherRoot);

        const rise = math.abs(
          otherRoot.AssemblyLinearVelocity.Y,
        );

        grounded = rise < 6;
        landed = rise < 2;
      }

      mode2 = mode;
      const v = otherRoot.AssemblyLinearVelocity;
      const flatSpeed = new Vector3(v.X, 0, v.Z).Magnitude;
      if (mode === "slide") {
        dustRate = 70;
      } else if (!mode && grounded && math.abs(v.Y) < 4 && flatSpeed > CONFIG.WalkSpeed + 3) {
        elbow = model.FindFirstChildOfClass("Tool") ? 0 : 55;
        dustRate = 7;
      }

      [hips, waist] = targetPose(
        record,
        otherRoot,
        mode,
        grounded,
        otherHumanoid.HipHeight * 0.75,
        landed,
      );
    }

    keyframes(record, model, mode2, dt);
    if (record.move) {
      hips = CFrame.identity;
      waist = CFrame.identity;
      elbow = 0;
      dustRate = 0;
    }

    record.root = record.root.Lerp(hips, alpha);
    record.waist = record.waist.Lerp(waist, alpha);
    record.elbow += (elbow - record.elbow) * alpha;

    if (dustRate > 0 || record.dust) {
      const feet = otherR6 ? 2.9 : otherHumanoid.HipHeight + otherRoot.Size.Y / 2 - 0.2;
      const dust = getDust(record, otherRoot, feet);
      dust.Rate = dustRate;
      dust.Enabled = dustRate > 0;
    }

    const pose = record.pose;
    const weight = record.weight;
    const lean = pose ? turn(pose[1], pose[2]) : undefined;
    // only parkour takes over the hips and waist, sliding keeps its own tilt
    const full = record.move ? weight : 0;
    const bend = turn(record.elbow);

    if (otherR6) {
      applyOffset(record, findJoint(model, "HumanoidRootPart", "RootJoint"), record.root, lean, full);
      applyOffset(record, findJoint(model, "Torso", "Neck"), record.waist);
    } else {
      applyOffset(record, findJoint(model, "LowerTorso", "Root"), record.root, lean, full);
      applyOffset(record, findJoint(model, "UpperTorso", "Waist"), record.waist, CFrame.identity, full);
    }

    for (const [partName, jointName, r6Name, pitch, roll] of LIMBS) {
      const joint = otherR6
        ? r6Name !== undefined ? findJoint(model, "Torso", r6Name) : undefined
        : findJoint(model, partName, jointName);
      const offset = jointName === "RightElbow" || jointName === "LeftElbow" ? bend : CFrame.identity;
      applyOffset(
        record,
        joint,
        offset,
        pose ? turn(pose[pitch], roll !== undefined ? pose[roll] : 0) : undefined,
        weight,
      );
    }
  }
}

// ============================================================
// SPRINT / SLIDE / DIVE
// ============================================================

function wantsSprint(): boolean {
  if (sprintToggle) {
    return true;
  }

  if (UserInputService.GetFocusedTextBox()) {
    return false;
  }

  return UserInputService.IsKeyDown(Enum.KeyCode.LeftShift);
}

function endAction(): void {
  if (action === "dive" || action === "land") {
    humanoid.SetStateEnabled(
      State.Jumping,
      jumpWasEnabled,
    );
  }

  action = undefined;
  readyAt = os.clock() + CONFIG.Cooldown;
}

function startSlide(): void {
  const dir = humanoid.MoveDirection;

  if (
    action ||
    os.clock() < readyAt ||
    humanoid.Health <= 0
  ) {
    return;
  }

  if (getCharacter(character.GetAttribute("CharacterId"))?.side === "killer") return;
  if (
    !GROUNDED.has(humanoid.GetState()) ||
    !wantsSprint() ||
    dir.Magnitude < 0.1 ||
    stamina < 35
  ) {
    return;
  }

  // Charge 35 stamina for sliding
  stamina = math.max(0, stamina - 35);

  if (stamina <= 0) {
    staminaExhausted = true;
  }

  stopEmote();

  action = "slide";
  actionStart = os.clock();
  actionDir = dir.Unit;
  airTime = 0;
}

function startDive(): void {
  const dir = humanoid.MoveDirection;

  if (
    action === "dive" ||
    action === "land" ||
    (!action && os.clock() < readyAt)
  ) {
    return;
  }

  if (
    humanoid.Health <= 0 ||
    BUSY.has(humanoid.GetState()) ||
    dir.Magnitude < 0.1
  ) {
    return;
  }

  stopEmote();

  action = "dive";
  actionStart = os.clock();
  actionDir = dir.Unit;

  jumpWasEnabled = humanoid.GetStateEnabled(State.Jumping);

  humanoid.SetStateEnabled(State.Jumping, false);
  humanoid.ChangeState(State.Freefall);

  root.AssemblyLinearVelocity = actionDir
    .mul(CONFIG.DiveSpeed)
    .add(new Vector3(0, CONFIG.DiveUp, 0));
}

function bindButton(
  name: string,
  title: string,
  callback: (inputObject: InputObject) => void,
  ...keys: Enum.KeyCode[]
): void {
  ContextActionService.BindAction(
    name,
    (_actionName, inputState, inputObject) => {
      if (inputState === Enum.UserInputState.Begin) {
        callback(inputObject);
      }

      return Enum.ContextActionResult.Pass;
    },
    true,
    ...keys,
  );

  ContextActionService.SetTitle(name, title);
}

bindButton(
  "OmniSprint",
  "Sprint",
  (inputObject) => {
    // Shift is hold-to-sprint (see wantsSprint); only the gamepad and touch buttons toggle
    if (inputObject.KeyCode === Enum.KeyCode.LeftShift) return;

    sprintToggle = !sprintToggle;
  },
  Enum.KeyCode.LeftShift,
  Enum.KeyCode.ButtonL1,
);

bindButton(
  "OmniSlide",
  "Slide",
  startSlide,
  Enum.KeyCode.C,
  Enum.KeyCode.ButtonB,
);

// Uncomment to enable dive:
// bindButton(
//     "OmniDive",
//     "Dive",
//     startDive,
//     Enum.KeyCode.V,
//     Enum.KeyCode.ButtonR3,
// );

// ============================================================
// FACE CAMERA
// ============================================================

const attachment = new Instance("Attachment");
attachment.Name = "OmniFacing";
attachment.Parent = root;

const align = new Instance("AlignOrientation");
align.Mode = Enum.OrientationAlignmentMode.OneAttachment;
align.Attachment0 = attachment;
align.RigidityEnabled = true;
align.Enabled = false;
align.Parent = root;

// ============================================================
// TOOLS
// ============================================================

let holdingTool = false;

function updateTools(): void {
  const tool = character.FindFirstChildOfClass("Tool");

  const holding =
    tool !== undefined &&
    tool.FindFirstChild("Handle") !== undefined;

  if (holding !== holdingTool) {
    holdingTool = holding;

    if (holding) {
      getTrack("toolnone").Play(0.1);
    } else {
      for (const name of [
        "toolnone",
        "toolslash",
        "toollunge",
      ]) {
        tracks.get(name)?.Stop(0.1);
      }
    }
  }

  const request = holding
    ? tool?.FindFirstChild("toolanim")
    : undefined;

  if (request?.IsA("StringValue")) {
    if (request.Value === "Slash") {
      getTrack("toolslash").Play(0);
    } else if (request.Value === "Lunge") {
      getTrack("toollunge").Play(0);
    }

    request.Destroy();
  }
}

// ============================================================
// MAIN UPDATE
// ============================================================

function update(dt: number): void {
  const camera = Workspace.CurrentCamera;

  if (!camera) {
    return;
  }

  const alpha = 1 - math.exp(-10 * dt);

  if (humanoid.Health <= 0) {
    setState(undefined, 0.1);
    stopEmote();

    align.Enabled = false;

    camera.FieldOfView +=
      (CONFIG.FOV - camera.FieldOfView) * alpha;

    return;
  }

  const now = os.clock();
  const humanoidState = humanoid.GetState();

  const grounded = GROUNDED.has(humanoidState);
  const moving = humanoid.MoveDirection.Magnitude > 0.1;

  if (wasMoving && !moving) {
    sprintToggle = false;
  }

  wasMoving = moving;

  const sprintRequested = wantsSprint();
  let sprinting = sprintRequested && !staminaExhausted;

  // --------------------------------------------------------
  // STAMINA
  // --------------------------------------------------------

  // in a round the character picks the numbers, in the lobby its CONFIG
  const info = getCharacter(character.GetAttribute("CharacterId"));
  const maxStamina = info?.stamina ?? CONFIG.MaxStamina;
  const mult = speedMultiplier(character);

  const activelySprinting = sprinting && moving && !action && !crouching;
  const staminaDraining = activelySprinting || action === "slide" || character.GetAttribute("Vaulting") !== undefined;
  character.SetAttribute("Sprinting", activelySprinting);

  const vaultCost = character.GetAttribute("VaultCost") as number | undefined;
  if (vaultCost !== undefined) {
    stamina = math.max(0, stamina - vaultCost);
    character.SetAttribute("VaultCost", undefined);
  }

  if (staminaDraining) {
    stamina = math.max(
      0,
      stamina - CONFIG.SprintDrain * dt,
    );

    if (stamina <= 0) {
      staminaExhausted = true;
      sprinting = false;
    }
  } else {
    stamina = math.min(
      maxStamina,
      stamina + CONFIG.StaminaRegen * dt,
    );

    if (stamina >= CONFIG.SprintResumeThreshold) {
      staminaExhausted = false;
    }
  }

  // Update UI only when the displayed percentage changes
  const meterPercentage = math.floor(
    (stamina / maxStamina) * 100,
  );

  if (meterPercentage !== lastMeterPercentage) {
    lastMeterPercentage = meterPercentage;
    player.SetAttribute("StaminaPercentage", meterPercentage);
  }

  // --------------------------------------------------------
  // MOVEMENT
  // --------------------------------------------------------

  let walkSpeed = sprinting
    ? info?.sprint ?? CONFIG.SprintSpeed
    : info?.walk ?? CONFIG.WalkSpeed;
  if (crouching) walkSpeed = math.min(walkSpeed, 8);
  if (Players.LocalPlayer.Team === Teams.FindFirstChild("Slasher")) {
    walkSpeed *= CONFIG.killerSpeedMult;
  }

  if (action) {
    const t = now - actionStart;

    if (BUSY.has(humanoidState)) {
      endAction();
    } else if (action === "slide") {
      airTime = grounded ? 0 : airTime + dt;

      if (
        t >= CONFIG.SlideTime ||
        airTime > 0.15
      ) {
        endAction();
      } else {
        walkSpeed =
          CONFIG.SlideSpeed +
          (CONFIG.SprintSpeed - CONFIG.SlideSpeed) *
          (t / CONFIG.SlideTime);

        humanoid.Move(actionDir);
      }
    } else if (action === "dive") {
      walkSpeed = CONFIG.DiveSpeed;

      humanoid.Move(actionDir);

      if (
        (t > 0.2 &&
          humanoid.FloorMaterial !== Enum.Material.Air) ||
        t > 1.5
      ) {
        action = "land";
        actionStart = now;
      }
    } else if (action === "land") {
      walkSpeed = 6;

      if (t > 0.35) {
        endAction();
      }
    }
  }

  const vaulting = character.GetAttribute("Vaulting") !== undefined;
  if (action && (mult === 0 || vaulting)) endAction();

  // ease in and out of top speed. slides stay snappy
  smoothSpeed = action ? walkSpeed : smoothSpeed + (walkSpeed - smoothSpeed) * (1 - math.exp(-9 * dt));
  humanoid.WalkSpeed = smoothSpeed * mult;

  // --------------------------------------------------------
  // ANIMATION SELECTION
  // --------------------------------------------------------

  const velocity = root.AssemblyLinearVelocity;

  const speed = new Vector3(
    velocity.X,
    0,
    velocity.Z,
  ).Magnitude;

  const heightScale = math.max(
    humanoid.HipHeight / 2,
    0.2,
  );

  let wanted = "idle";
  let fade = 0.2;

  // small bumps and steps shouldn't flick into the fall animation
  fallTime = humanoidState === State.Freefall ? fallTime + dt : 0;

  if (vaulting) {
    // the keyframes in shared/game/poses do the work, keep the body quiet under them
    wanted = "idle";
    fade = 0.08;
  } else if (action === "slide") {
    wanted = "slide";
    fade = 0.1;
  } else if (action) {
    wanted = "dive";
    fade = 0.1;
  } else if (humanoidState === State.Seated) {
    wanted = "sit";
  } else if (humanoidState === State.Climbing) {
    wanted = "climb";
    fade = 0.1;
  } else if (humanoidState === State.Swimming) {
    wanted = velocity.Magnitude > 2
      ? "swim"
      : "swimidle";

    fade = 0.3;
  } else if (
    humanoidState === State.Jumping ||
    now < jumpUntil ||
    fallTime > 0.18
  ) {
    wanted = now < jumpUntil
      ? "jump"
      : "fall";

    fade = 0.15;
  } else if (
    moving &&
    speed > 0.75 * heightScale
  ) {
    wanted = "move";
  }

  // --------------------------------------------------------
  // EMOTE HANDLING
  // --------------------------------------------------------

  if (emoteTrack) {
    if (wanted === "idle" && emoteTrack.IsPlaying) {
      wanted = "emote";
    } else {
      stopEmote();
    }
  }

  const newMove = wanted === "move" && animState !== "move";
  setState(wanted, fade);

  // --------------------------------------------------------
  // MOVEMENT ANIMATION BLENDING
  // --------------------------------------------------------

  if (wanted === "move") {
    const x = (speed / 16) / heightScale;

    let rate = 1;
    const wasRunning = running;
    // two thresholds, so hovering around one speed can't flip the gait every frame.
    // blending walk and run half and half is what made the sprint look broken
    running = !IS_R6 && (running ? x > 0.95 : x > 1.15);

    if (IS_R6) {
      // R6 shares walk/run asset, scale cadence directly to ground speed
      rate = math.clamp(x, 0.35, 1.85);
    } else if (running) {
      rate = math.clamp(x / 1.35, 0.8, 1.45);
    } else {
      rate = math.clamp(x / 0.85, 0.4, 1.35);
    }

    if (getRecord(character).reversed) {
      rate = -rate;
    }

    if (running !== wasRunning || newMove) {
      getTrack("walk").AdjustWeight(running ? 0.0001 : 1, 0.2);
      getTrack("run").AdjustWeight(running ? 1 : 0.0001, 0.2);
    }

    setSpeed(rate, "walk", "run");
  } else if (wanted === "climb") {
    setSpeed(
      velocity.Y / (5 * heightScale),
      "climb",
    );
  } else if (wanted === "swim") {
    setSpeed(
      velocity.Magnitude / (10 * heightScale),
      "swim",
    );
  }

  updateTools();

  // --------------------------------------------------------
  // CAMERA
  // --------------------------------------------------------

  let fov = CONFIG.FOV;
  let cameraDrop = 0;

  if (action === "slide") {
    fov = CONFIG.SlideFOV;
    cameraDrop = humanoid.HipHeight * 0.7;
  } else if (action) {
    fov = CONFIG.DiveFOV;
    cameraDrop = humanoid.HipHeight * 0.7;
  } else if (sprinting && moving) {
    fov = CONFIG.SprintFOV;
  }

  camera.FieldOfView +=
    (fov - camera.FieldOfView) * alpha;

  landDip *= math.exp(-9 * dt);
  cameraDrop += landDip;

  humanoid.CameraOffset = humanoid.CameraOffset.Lerp(
    new Vector3(0, -cameraDrop, 0),
    alpha,
  );

  // --------------------------------------------------------
  // FACE CAMERA
  // --------------------------------------------------------

  const face =
    CONFIG.FaceCamera &&
    camera.CameraType === Enum.CameraType.Custom &&
    !BUSY.has(humanoidState);

  if (face) {
    const forward = Vector3.yAxis.Cross(
      camera.CFrame.RightVector,
    );

    if (forward.Magnitude > 0.01) {
      align.CFrame = CFrame.lookAt(
        Vector3.zero,
        forward,
      );
    }
  }

  align.Enabled = face;

  // Only take over AutoRotate when facing the camera, otherwise shift lock gets overridden
  if (CONFIG.FaceCamera) {
    humanoid.AutoRotate = !face;
  }
}

// ============================================================
// EMOTE BINDABLE FUNCTION
// ============================================================

let emoteFunction = script.FindFirstChild("PlayEmote");

if (!emoteFunction) {
  emoteFunction = new Instance("BindableFunction");
  emoteFunction.Name = "PlayEmote";
  emoteFunction.Parent = script;
}

const playEmoteFunction = emoteFunction as BindableFunction;

playEmoteFunction.OnInvoke = (emote: unknown) => {
  if (
    action ||
    humanoid.MoveDirection.Magnitude > 0.1 ||
    !GROUNDED.has(humanoid.GetState())
  ) {
    return false;
  }

  let track: AnimationTrack;

  if (
    typeIs(emote, "string") &&
    EMOTES.has(emote)
  ) {
    track = getTrack(emote);
  } else if (
    typeIs(emote, "Instance") &&
    emote.IsA("Animation")
  ) {
    track = animator.LoadAnimation(emote);
  } else {
    return false;
  }

  stopEmote();
  setState("emote", 0.1);

  emoteTrack = track;
  track.Play(0.1);

  return $tuple(true, track);
};

// ============================================================
// CLEANUP
// ============================================================

let cleanedUp = false;

function cleanup(): void {
  if (cleanedUp) {
    return;
  }

  cleanedUp = true;

  for (const connection of connections) {
    connection.Disconnect();
  }

  RunService.UnbindFromRenderStep("OmniMove");

  for (const name of [
    "OmniSprint",
    "OmniSlide",
    "OmniDive",
  ]) {
    ContextActionService.UnbindAction(name);
  }

  const camera = Workspace.CurrentCamera;

  if (camera) {
    camera.FieldOfView = CONFIG.FOV;
  }

  for (const [, record] of records) record.dust?.Parent?.Destroy();
  records.clear();
}

connections.push(
  humanoid.StateChanged.Connect((_, newState) => {
    if (newState === State.Landed) {
      landDip = math.clamp(-root.AssemblyLinearVelocity.Y / 50, 0, 1.2);
    }

    if (newState === State.Jumping) {
      jumpUntil = os.clock() + 0.31;

      if (action === "slide") {
        endAction();
      }
    }
  }),
);

connections.push(
  player.CharacterRemoving.Connect((removed) => {
    if (removed === character) {
      cleanup();
    }
  }),
);

connections.push(
  script.Destroying.Connect(cleanup),
);

// ============================================================
// START
// ============================================================

RunService.BindToRenderStep(
  "OmniMove",
  Enum.RenderPriority.Input.Value + 1,
  update,
);

// PreSimulation is used consistently instead of relying on
// optional/newer fixed-simulation APIs.
connections.push(
  RunService.PreSimulation.Connect(poseStep),
);

setState("idle", 0.1);
