
import { Falldown } from "@rbxts/falldown";
import { PhysicsService, Players } from "@rbxts/services";

// Register collision groups required by Falldown.
const groups = ["Debris", "Ragdoll", "Players"];

for (const group of groups) {
  if (!PhysicsService.IsCollisionGroupRegistered(group)) {
    PhysicsService.RegisterCollisionGroup(group);
  }
}

function setupCharacter(character: Model) {
  const humanoid = character.WaitForChild("Humanoid") as Humanoid;

  // Prevent Roblox from destroying joints on death.
  humanoid.BreakJointsOnDeath = false;

  humanoid.Died.Connect(() => {
    // Ragdoll the character on death.
    Falldown.RagdollCharacter(character, 0.5);
  });
}

Players.PlayerAdded.Connect((player) => {
  player.CharacterAdded.Connect(setupCharacter);

  // Handle an already-existing character.
  if (player.Character) {
    setupCharacter(player.Character);
  }
});

// Handle players already in the server.
for (const player of Players.GetPlayers()) {
  if (player.Character) {
    setupCharacter(player.Character);
  }

  player.CharacterAdded.Connect(setupCharacter);
}
