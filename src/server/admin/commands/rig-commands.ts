
import { Players, StarterPlayer, Workspace } from "@rbxts/services";
import { resolveTargetPlayers, type AdminCommandModule } from "./types";

function createRigCommand(rigType: Enum.HumanoidRigType): AdminCommandModule {
  const name = rigType.Name;

  return {
    spec: {
      id: name.lower(),
      name: `${name} Rig`,
      permission: "admin",
      description: `Convert target players to ${name}`,
      options: {
        who: {
          type: "players",
          label: "Target Players",
          choices: [],
          required: true,
        },
      },
    },

    execute: ({ executor, args, log }) => {
      const targets = resolveTargetPlayers(args.who, executor);

      if (targets.size() === 0) {
        log("No valid target players found.", "warn");
        return;
      }

      const converted: string[] = [];
      const failed: string[] = [];

      for (const target of targets) {
        const [success, err] = pcall(() => {
          const oldCharacter = target.Character;
          if (!oldCharacter) error("Character not found");

          const humanoid = oldCharacter.FindFirstChildOfClass("Humanoid");
          if (!humanoid) error("Humanoid not found");

          const description = humanoid.GetAppliedDescription();
          const pivot = oldCharacter.GetPivot();

          const newCharacter = Players.CreateHumanoidModelFromDescriptionAsync(
            description,
            rigType,
          );

          newCharacter.Name = target.Name;
          newCharacter.PivotTo(pivot);

          // Roblox doesn't add StarterCharacterScripts to a character assigned by hand
          const scripts = StarterPlayer.FindFirstChildOfClass("StarterCharacterScripts");
          for (const starter of scripts?.GetChildren() ?? []) {
            newCharacter.FindFirstChild(starter.Name)?.Destroy();
            starter.Clone().Parent = newCharacter;
          }

          target.Character = newCharacter;
          newCharacter.Parent = Workspace;

          oldCharacter.Destroy();
        });

        if (success) {
          converted.push(target.Name);
        } else {
          failed.push(target.Name);
          warn(`Failed to convert ${target.Name}: ${tostring(err)}`);
        }
      }

      if (converted.size() > 0) {
        log(`Converted ${converted.join(", ")} to ${name}.`, "success");
      }

      if (failed.size() > 0) {
        log(`Failed to convert: ${failed.join(", ")}.`, "error");
      }
    },
  };
}

export const r6Command = createRigCommand(Enum.HumanoidRigType.R6);
export const r15Command = createRigCommand(Enum.HumanoidRigType.R15);
