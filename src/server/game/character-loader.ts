import { StarterPlayer } from "@rbxts/services";
import { getCharacterRig, type CharacterDef } from "shared/game/characters";
import { applyCosmeticIdentity } from "./cosmetic-applier";
import { dress } from "./costumes";

// Serialize LoadCharacter calls so two players spawning at once never swap StarterCharacter
let spawning = false;

/**
 * Loads a player's body using `Workspace.characters.<id>` first,
 * falling back to `StarterPlayer.CharacterRigs.<id>` and then procedural `dress()`.
 * Immediately applies their equipped identity-transforming skin.
 */
export function loadCharacterBody(player: Player, def: CharacterDef): Model | undefined {
  while (spawning) task.wait();
  spawning = true;

  const { rig, source } = getCharacterRig(def.id);
  let tempStarter: Instance | undefined;

  const [ok, err] = pcall(() => {
    if (rig) {
      tempStarter = rig.Clone();
      tempStarter.Name = "StarterCharacter";
      // Keep StarterCharacter free of nested Skin template folders when spawning
      tempStarter.FindFirstChild("Skins")?.Destroy();
      tempStarter.FindFirstChild("Abilities")?.Destroy();
      tempStarter.Parent = StarterPlayer;
    }
    player.LoadCharacterAsync();
  });

  tempStarter?.Destroy();
  spawning = false;

  if (!ok) {
    warn(`[character-loader] LoadCharacter failed for ${player.Name} (${def.id}): ${err}`);
    return undefined;
  }

  const character = player.Character;
  if (!character) return undefined;

  if (!rig) {
    // No Studio rig found — wait briefly for avatar then apply fallback costume
    const deadline = os.clock() + 4;
    while (!player.HasAppearanceLoaded() && os.clock() < deadline) task.wait(0.1);
    dress(character, def.id);
  }

  character.SetAttribute("RigSource", source);
  applyCosmeticIdentity(character, player.GetAttribute(`Wearing_${def.id}`));
  return character;
}
