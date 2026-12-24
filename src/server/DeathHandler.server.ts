
import { Players } from "@rbxts/services";

function ragdollCharacter(character: Model) {
  const humanoid = character.FindFirstChildOfClass("Humanoid");
  if (!humanoid) return;

  // Avoid running the ragdoll twice.
  if (character.GetAttribute("Ragdolled") === true) return;
  character.SetAttribute("Ragdolled", true);

  let upgradedRig = false;

  // Newer R15 rigs use AnimationConstraints and already
  // have BallSocketConstraints set up for ragdoll physics.
  for (const descendant of character.GetDescendants()) {
    if (descendant.IsA("AnimationConstraint")) {
      upgradedRig = true;
      descendant.Enabled = false;
    }

    if (descendant.IsA("BallSocketConstraint")) {
      descendant.Enabled = true;
    }
  }

  // Older R6/R15 rigs use Motor6D joints.
  // Convert each Motor6D into a BallSocketConstraint.
  for (const descendant of character.GetDescendants()) {
    if (!descendant.IsA("Motor6D")) continue;

    const motor = descendant;
    const part0 = motor.Part0;
    const part1 = motor.Part1;

    if (!part0 || !part1) continue;

    const attachment0 = new Instance("Attachment");
    attachment0.Name = `${motor.Name}_Ragdoll0`;
    attachment0.CFrame = motor.C0.mul(motor.Transform);
    attachment0.Parent = part0;

    const attachment1 = new Instance("Attachment");
    attachment1.Name = `${motor.Name}_Ragdoll1`;
    attachment1.CFrame = motor.C1;
    attachment1.Parent = part1;

    const socket = new Instance("BallSocketConstraint");
    socket.Name = `${motor.Name}_RagdollSocket`;
    socket.Attachment0 = attachment0;
    socket.Attachment1 = attachment1;

    // Basic joint limits.
    socket.LimitsEnabled = true;
    socket.UpperAngle = motor.Name === "Neck" ? 30 : 45;

    socket.TwistLimitsEnabled = true;
    socket.TwistLowerAngle = -45;
    socket.TwistUpperAngle = 45;

    socket.Parent = character;

    // The constraint now handles this joint.
    motor.Enabled = false;
  }

  // Let the body parts collide with the world.
  // Keep HumanoidRootPart non-collidable.
  for (const child of character.GetChildren()) {
    if (!child.IsA("BasePart")) continue;

    child.CanCollide = child.Name !== "HumanoidRootPart";
  }

  // Lets give it some powerr
  const rootPart = character.FindFirstChild("HumanoidRootPart") as BasePart;
  if (rootPart) {
    rootPart.SetNetworkOwner(undefined); // fuck the clients

    if (math.random() <= .05) {
      for (const part of character.GetDescendants()) {
        if (!part.IsA("BasePart")) continue;

        part.AssemblyLinearVelocity = new Vector3(
          math.random(-500, 500),
          math.random(500, 1500),
          math.random(-500, 500),
        );
      }

    } else {
      const direction = rootPart.CFrame.LookVector;
      rootPart.AssemblyLinearVelocity = direction.mul(100);
    }
  }
}

function setupCharacter(character: Model) {
  const humanoid = character.WaitForChild("Humanoid") as Humanoid;

  // Prevent Roblox from breaking the joints on death.
  humanoid.BreakJointsOnDeath = false;

  humanoid.Died.Connect(() => {
    ragdollCharacter(character);
  });
}

function setupPlayer(player: Player) {
  player.CharacterAdded.Connect(setupCharacter);

  if (player.Character) {
    setupCharacter(player.Character);
  }
}

Players.PlayerAdded.Connect(setupPlayer);

for (const player of Players.GetPlayers()) {
  setupPlayer(player);
}
