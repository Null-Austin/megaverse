import { CollectionService } from "@rbxts/services";

/** A weapon is any Model with a `CombatType` attribute of Sword, Shield, Spear or Bow. */
const TYPES = ["Sword", "Shield", "Spear", "Bow"];

export function isWeapon(template: Instance) {
	const kind = template.GetAttribute("CombatType");
	return template.IsA("Model") && typeIs(kind, "string") && TYPES.includes(kind);
}

export function giveWeapon(player: Player, template: Instance) {
	const character = player.Character;
	if (!character || !isWeapon(template)) return false;

	const model = template.Clone();
	model.Parent = character;
	CollectionService.AddTag(model, template.GetAttribute("CombatType") as string);
	return true;
}
