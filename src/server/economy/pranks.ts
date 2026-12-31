import { Debris, Players, ReplicatedStorage, TweenService, Workspace } from "@rbxts/services";
import { optionValue } from "shared/game/options";
import { getPrank, PRANK_COOLDOWN } from "shared/game/pranks";
import { buildModel, place } from "shared/models/kit";
import { edit, getProfile, spend } from "../data/profile";
import { confetti, honk } from "../game/silly";
import { banner, fighters, playSound, rootOf } from "../game/state";

const usedAt = new Map<Player, number>();
const hitAt = new Map<Player, number>();

function anvil(target: Player, root: BasePart) {
  const character = target.Character!;
  const humanoid = character.FindFirstChildOfClass("Humanoid")!;
  const model = buildModel("Anvil");
  const handle = model.PrimaryPart!;
  place(model, new CFrame(root.Position.add(new Vector3(0, 22, 0))));
  handle.Anchored = true;
  model.Parent = Workspace;
  const fall = TweenService.Create(handle, new TweenInfo(0.7, Enum.EasingStyle.Quad, Enum.EasingDirection.In), {
    CFrame: new CFrame(root.Position.add(new Vector3(0, 1, 0))),
  });
  // welded parts don't follow an anchored tween, so move the whole model each step
  const value = new Instance("CFrameValue");
  value.Value = handle.CFrame;
  value.Changed.Connect((cf) => model.PivotTo(cf));
  TweenService.Create(value, fall.TweenInfo, { Value: new CFrame(root.Position.add(new Vector3(0, 1, 0))) }).Play();
  task.delay(0.7, () => {
    playSound(handle, "rbxasset://sounds/metalgrass.mp3", 2, 0.6);
    if (humanoid.Parent && humanoid.Health > 0) {
      humanoid.PlatformStand = true;
      task.delay(1.6, () => humanoid.Parent && (humanoid.PlatformStand = false));
    }
    Debris.AddItem(model, 1.5);
    Debris.AddItem(value, 1.5);
  });
}

function balloon(target: Player, root: BasePart) {
  const ball = new Instance("Part");
  ball.Shape = Enum.PartType.Ball;
  ball.Size = new Vector3(3, 3, 3);
  ball.Color = Color3.fromRGB(224, 52, 60);
  ball.CanCollide = false;
  ball.Massless = true;
  ball.CFrame = root.CFrame.mul(new CFrame(0, 6, 0));
  const weld = new Instance("WeldConstraint");
  weld.Part0 = root;
  weld.Part1 = ball;
  weld.Parent = ball;
  const attachment = new Instance("Attachment");
  attachment.Parent = root;
  const lift = new Instance("VectorForce");
  lift.Attachment0 = attachment;
  lift.RelativeTo = Enum.ActuatorRelativeTo.World;
  lift.ApplyAtCenterOfMass = true;
  lift.Force = new Vector3(0, root.AssemblyMass * Workspace.Gravity * 1.12, 0);
  lift.Parent = root;
  ball.Parent = target.Character;
  Debris.AddItem(ball, 4);
  Debris.AddItem(lift, 4);
  Debris.AddItem(attachment, 4);
}

function carpet(target: Player, root: BasePart) {
  const character = target.Character!;
  const humanoid = character.FindFirstChildOfClass("Humanoid")!;
  if (character.FindFirstChild("Carpet")) return;
  const model = buildModel("Carpet");
  const drop = humanoid.HipHeight + root.Size.Y / 2;
  place(model, root.CFrame.mul(new CFrame(0, -drop - 0.2, 0)));
  const weld = new Instance("WeldConstraint");
  weld.Part0 = root;
  weld.Part1 = model.PrimaryPart!;
  weld.Parent = model.PrimaryPart;
  model.Parent = character;
  humanoid.HipHeight += 2.5;
  task.delay(20, () => {
    model.Destroy();
    if (humanoid.Parent) humanoid.HipHeight -= 2.5;
  });
}

/** the effect only. whoever calls this has already decided it's allowed */
export function runPrank(id: string, target: Player) {
  const root = rootOf(target);
  if (!root || !target.Character?.FindFirstChildOfClass("Humanoid")) return false;
  if (id === "anvil") anvil(target, root);
  else if (id === "balloon") balloon(target, root);
  else if (id === "carpet") carpet(target, root);
  else if (id === "confetti") {
    confetti(root.Position.add(new Vector3(0, 4, 0)));
    honk(1.8);
  } else return false;
  return true;
}

function buy(player: Player, id: unknown, targetName: unknown): string {
  const prank = getPrank(id);
  if (!prank) return "No such thing.";
  const target = prank.self ? player : typeIs(targetName, "string") ? (Players.FindFirstChild(targetName) as Player | undefined) : undefined;
  if (!target || !target.IsA("Player")) return "Pick someone first.";
  // never touches a round in progress
  if (fighters.has(player) || fighters.has(target)) return "Not during a round.";
  if (target !== player && (optionValue(target, "prankable") <= 0 || target.GetAttribute("StaffMode") === true)) return "They've opted out.";
  if (!rootOf(target)) return "They're not there right now.";
  const now = os.clock();
  if (now - (usedAt.get(player) ?? -PRANK_COOLDOWN) < PRANK_COOLDOWN) return "Give it a moment.";
  if (now - (hitAt.get(target) ?? -15) < 15) return "Leave them alone for a sec.";

  const profile = getProfile(player);
  if (!profile || profile.points < prank.cost) return "Not enough Blots.";
  usedAt.set(player, now);
  if (!runPrank(prank.id, target)) return "That didn't work.";
  hitAt.set(target, now);
  edit(player, (p) => spend(p, prank.cost, target === player ? prank.name : `${prank.name} on ${target.DisplayName}`));
  if (target !== player) banner(`${player.DisplayName} sent you: ${prank.name}`, target);
  return "Done.";
}

export function startPranks() {
  const remote = new Instance("RemoteFunction");
  remote.Name = "Prank";
  remote.Parent = ReplicatedStorage;
  remote.OnServerInvoke = (player, id, target) => buy(player, id, target);
  Players.PlayerRemoving.Connect((player) => {
    usedAt.delete(player);
    hitAt.delete(player);
  });
}
