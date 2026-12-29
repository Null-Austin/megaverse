import { Players, ReplicatedStorage, RunService } from "@rbxts/services";
import { optionValue } from "shared/game/options";

// debug mode: players only ever get sent their OWN hitbox and attacks
const remote = new Instance("UnreliableRemoteEvent");
remote.Name = "Debug";
remote.Parent = ReplicatedStorage;

export function showAttack(player: Player, box: CFrame, size: Vector3, hit: boolean) {
  if (optionValue(player, "debug") > 0) remote.FireClient(player, "attack", box, size, hit);
}

export function startDebug() {
  let waited = 0;
  RunService.Heartbeat.Connect((dt) => {
    waited += dt;
    if (waited < 0.05) return;
    waited = 0;
    for (const player of Players.GetPlayers()) {
      if (optionValue(player, "debug") <= 0) continue;
      const root = player.Character?.FindFirstChild("HumanoidRootPart") as BasePart | undefined;
      if (root) remote.FireClient(player, "hurt", root.CFrame);
    }
  });
}
