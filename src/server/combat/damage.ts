import Config from "shared/combat/config";

/** MinDamage / MaxDamage attributes on the model win; otherwise config; otherwise 20-40. */
export function damageOf(model: Instance, index: 0 | 1): number {
	const attribute = model.GetAttribute(index === 0 ? "MinDamage" : "MaxDamage");
	if (typeIs(attribute, "number")) return attribute;
	const configured = Config.ToolDamage[model.Name] as [number, number] | undefined;
	return configured ? configured[index] : index === 0 ? 20 : 40;
}
