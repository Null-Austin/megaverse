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
  // DemoBot (Rig2)
  {
    id: "SeraphimBot",
    character: "DemoBot",
    name: "Seraphim",
    subtitle: "Bleached wings & porcelain shell",
    loreNote: "Somehow looks calmer than it actually is.",
    price: 110,
    rarity: "signal",
    source: "shop",
    accentColor: [220, 232, 245],
    swap: [],
    materials: [{ limbs: ["UpperTorso", "Head", "LeftUpperArm", "RightUpperArm"], material: Enum.Material.SmoothPlastic }],
    effects: { auraColor: [215, 230, 255], fxTag: "aero_bubbles" },
  },
  {
    id: "JunkyardBot",
    character: "DemoBot",
    name: "Junkyard",
    subtitle: "Scrapyard iron",
    loreNote: "Welded together with whatever didn't rattle off.",
    price: 75,
    rarity: "standard",
    source: "shop",
    accentColor: [148, 108, 76],
    swap: [],
    materials: [{ limbs: ["UpperTorso", "LowerTorso"], material: Enum.Material.CorrodedMetal }],
    effects: { fxTag: "scout_dust" },
  },
  {
    id: "BiosError",
    character: "DemoBot",
    name: "BIOS Error",
    subtitle: "Amber POST screen",
    loreNote: "No keyboard detected. Press F1 to keep chasing.",
    price: 95,
    rarity: "distinct",
    source: "shop",
    accentColor: [240, 180, 50],
    swap: [],
    effects: { auraColor: [240, 180, 50], fxTag: "retro_grid" },
  },

  // Null (null)
  {
    id: "KernelPanic",
    character: "Null",
    name: "Kernel Panic",
    subtitle: "Crimson fault line",
    loreNote: "Someone pushed to prod at 2am.",
    price: 120,
    rarity: "signal",
    source: "shop",
    accentColor: [220, 55, 65],
    swap: [],
    effects: { auraColor: [220, 55, 65], trailColor: [220, 55, 65], fxTag: "scanlines" },
  },
  {
    id: "VoidSuit",
    character: "Null",
    name: "Void Suit",
    subtitle: "Matte charcoal & slate",
    loreNote: "Zero reflections. Zero explanation.",
    price: 85,
    rarity: "distinct",
    source: "shop",
    accentColor: [75, 80, 95],
    swap: [],
    materials: [{ limbs: ["Head", "UpperTorso", "LowerTorso"], material: Enum.Material.Slate }],
  },
  {
    id: "BlueScreenNull",
    character: "Null",
    name: "BSOD",
    subtitle: "Classic crash blue",
    loreNote: "Collecting error info: 100% complete.",
    price: 95,
    rarity: "distinct",
    source: "shop",
    accentColor: [55, 115, 240],
    swap: [],
    effects: { auraColor: [55, 115, 240], fxTag: "crt_static" },
  },

  // Haylo (haylo)
  {
    id: "CrtGreen",
    character: "Haylo",
    name: "CRT Green",
    subtitle: "Phosphor terminal glow",
    loreNote: "Looks like an old school library monitor.",
    price: 70,
    rarity: "standard",
    source: "shop",
    accentColor: [95, 215, 120],
    swap: [],
    effects: { auraColor: [95, 215, 120], fxTag: "scanlines" },
  },
  {
    id: "DialUp",
    character: "Haylo",
    name: "Dial-Up",
    subtitle: "56k nostalgia",
    loreNote: "Don't pick up the phone, I'm fixing a token.",
    price: 85,
    rarity: "distinct",
    source: "shop",
    accentColor: [110, 180, 235],
    swap: [],
    effects: { fxTag: "crt_static" },
  },
  {
    id: "LowBattery",
    character: "Haylo",
    name: "Low Battery",
    subtitle: "Red 4% shell",
    loreNote: "Still sprinting on fumes.",
    price: 60,
    rarity: "standard",
    source: "shop",
    accentColor: [215, 85, 65],
    swap: [],
    effects: { trailColor: [215, 85, 65] },
  },

  // Bacon (bacon)
  {
    id: "NightShift",
    character: "Bacon",
    name: "Night Shift",
    subtitle: "2am gas station jacket",
    loreNote: "Coffee's cold and the door buzzer won't stop.",
    price: 65,
    rarity: "standard",
    source: "shop",
    accentColor: [185, 145, 90],
    swap: [],
  },
  {
    id: "HoodieNoir",
    character: "Bacon",
    name: "Hoodie Noir",
    subtitle: "Washed black street fit",
    loreNote: "Simple, dark, doesn't stand out in corners.",
    price: 80,
    rarity: "distinct",
    source: "shop",
    accentColor: [140, 145, 155],
    swap: [],
    materials: [{ limbs: ["UpperTorso", "LeftUpperArm", "RightUpperArm"], material: Enum.Material.Fabric }],
  },
  {
    id: "ArcadeKid",
    character: "Bacon",
    name: "Arcade Kid",
    subtitle: "Token pouch & bright sneakers",
    loreNote: "Always has one spare quarter.",
    price: 90,
    rarity: "signal",
    source: "shop",
    accentColor: [240, 190, 55],
    swap: [],
    effects: { trailColor: [240, 190, 55], fxTag: "retro_grid" },
  },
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
