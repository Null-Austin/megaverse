import { ReplicatedStorage, ServerStorage, Workspace } from "@rbxts/services";

export type RGB = [number, number, number];
export type SkinRarity = "standard" | "distinct" | "signal" | "event" | "legacy";
export type SkinSource = "shop" | "event" | "badge" | "community" | "founder";

export interface SkinClothing {
  shirtId?: string;
  pantsId?: string;
  shirtGraphicId?: string;
}

export interface SkinAccessory {
  assetId?: number;
  templateName?: string;
  limb?: string;
  offset?: [number, number, number];
  replaceHair?: boolean;
}

export interface SkinMaterialOverride {
  limbs: string[];
  material: Enum.Material;
  transparency?: number;
}

export interface SkinAnimations {
  idle?: string;
  walk?: string;
  run?: string;
  jump?: string;
  fall?: string;
}

export interface SkinEffects {
  auraColor?: RGB;
  trailColor?: RGB;
  ambientSoundId?: string;
  footstepSoundId?: string;
  fxTag?: string;
}

export interface SkinDef {
  id: string;
  character: string;
  name: string;
  price: number;
  swap: [RGB, RGB][];
  rarity?: SkinRarity;
  source?: SkinSource;
  subtitle?: string;
  loreNote?: string;
  creator?: string;
  accentColor?: RGB;
  clothing?: SkinClothing;
  accessories?: SkinAccessory[];
  materials?: SkinMaterialOverride[];
  replaceHead?: boolean;
  animations?: SkinAnimations;
  effects?: SkinEffects;
  hasStudioTemplate?: boolean;
}

/**
 * Brand new skins built around the actual Workspace.characters roster:
 *   DemoBot (Rig2), Null (null), Haylo (haylo), Bacon (bacon).
 */
export const BUILTIN_SKINS: SkinDef[] = [
  { id: "AviatorDemo", character: "DemoBot", name: "Classic Aviators", subtitle: "Classic aviator shades", loreNote: "A clean dev-style look.", price: 0, rarity: "legacy", source: "badge", swap: [], accessories: [{ assetId: 1028826, limb: "Head" }], accentColor: [215, 70, 70] },
  { id: "AviatorNull", character: "Null", name: "Classic Aviators", subtitle: "Classic aviator shades", loreNote: "A clean dev-style look.", price: 0, rarity: "legacy", source: "badge", swap: [], accessories: [{ assetId: 1028826, limb: "Head" }], accentColor: [180, 60, 75] },
  { id: "AviatorHaylo", character: "Haylo", name: "Classic Aviators", subtitle: "Classic aviator shades", loreNote: "A clean dev-style look.", price: 0, rarity: "legacy", source: "badge", swap: [], accessories: [{ assetId: 1028826, limb: "Head" }], accentColor: [70, 165, 235] },
  { id: "AviatorBacon", character: "Bacon", name: "Classic Aviators", subtitle: "Classic aviator shades", loreNote: "A clean dev-style look.", price: 0, rarity: "legacy", source: "badge", swap: [], accessories: [{ assetId: 1028826, limb: "Head" }], accentColor: [230, 180, 75] },
];

export const SKINS: SkinDef[] = BUILTIN_SKINS;

export function getSkinTemplate(characterId: string, skinId: string): Instance | undefined {
  const wsChars = ReplicatedStorage.FindFirstChild("characters");
  if (!wsChars) return undefined;
  for (const child of wsChars.GetChildren()) {
    if (child.Name.lower() === characterId.lower()) {
      return child.FindFirstChild("Skins")?.FindFirstChild(skinId);
    }
  }
  return undefined;
}

export function getAllSkins(): SkinDef[] {
  return BUILTIN_SKINS.map((s) => ({
    ...s,
    hasStudioTemplate: getSkinTemplate(s.character, s.id) !== undefined,
  }));
}

export function getSkin(id: unknown): SkinDef | undefined {
  if (!typeIs(id, "string")) return undefined;
  return getAllSkins().find((s) => s.id === id);
}

export function skinsFor(character: string): SkinDef[] {
  return getAllSkins().filter((s) => s.character === character);
}

export function applySkin(model: Instance, id: unknown) {
  const skin = getSkin(id);
  if (!skin) return;

  if (skin.swap.size() > 0) {
    const lookup = new Map<string, Color3>();
    for (const [from, to] of skin.swap) {
      lookup.set(`${from[0]},${from[1]},${from[2]}`, Color3.fromRGB(...to));
    }
    for (const part of model.GetDescendants()) {
      if (!part.IsA("BasePart")) continue;
      const c = part.Color;
      const hit = lookup.get(`${math.round(c.R * 255)},${math.round(c.G * 255)},${math.round(c.B * 255)}`);
      if (hit) part.Color = hit;
    }
  }

  if (skin.materials) {
    for (const rule of skin.materials) {
      for (const limbName of rule.limbs) {
        const limb = model.FindFirstChild(limbName);
        if (limb && limb.IsA("BasePart")) {
          limb.Material = rule.material;
          if (rule.transparency !== undefined) limb.Transparency = rule.transparency;
        }
      }
    }
  }

  if (skin.effects?.fxTag) model.SetAttribute("SkinFx", skin.effects.fxTag);

  const template = getSkinTemplate(skin.character, skin.id);
  const definition = template?.FindFirstChild("skin.lua");
  if (definition && definition.IsA("ModuleScript")) {
    const [ok, module] = pcall(() => require(definition));
    if (ok && typeIs(module, "table")) {
      const apply = (module as { Apply?: (model: Instance, def: SkinDef) => void }).Apply;
      if (apply) pcall(() => apply(model, skin));
    }
  }
}

export function skinIdentityTags(skin: SkinDef): string[] {
  const tags: string[] = [];
  if (skin.clothing) tags.push("Outfit");
  if ((skin.accessories && skin.accessories.size() > 0) || skin.hasStudioTemplate) tags.push("Accessories");
  if (skin.replaceHead) tags.push("Head");
  if (skin.materials) tags.push("Materials");
  if (skin.effects) tags.push("FX");
  if (tags.size() === 0) tags.push("Style");
  return tags;
}
