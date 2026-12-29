import { Workspace } from "@rbxts/services";

/**
 * Skins v2: Identity Cosmetics
 *
 * A skin can still be a simple palette recolor (`swap`), AND it can now transform
 * the character's whole identity: classic clothing, physical accessories (from
 * `Workspace.characters.<Char>.Skins.<SkinId>` or Marketplace asset IDs),
 * limb material overrides, custom head replacements, animation overrides,
 * particle/sound effects, and community provenance metadata.
 */

export type RGB = [number, number, number];
export type SkinRarity = "standard" | "distinct" | "signal" | "event" | "legacy" | "lab";
export type SkinSource = "shop" | "event" | "badge" | "community" | "testing" | "founder";

export interface SkinClothing {
  shirtId?: string;
  pantsId?: string;
  shirtGraphicId?: string;
}

export interface SkinAccessory {
  /** Optional Marketplace asset ID loaded server-side via InsertService. */
  assetId?: number;
  /** Optional child name inside `Workspace.characters.<Char>.Skins.<SkinId>`. */
  templateName?: string;
  /** Limb to weld procedural/template parts onto when not a Roblox Accessory. */
  limb?: string;
  offset?: [number, number, number];
  /** Strip the character's existing hair/headgear before equipping this piece. */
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
  abilityOverrides?: Record<number, string>;
}

export interface SkinEffects {
  auraColor?: RGB;
  trailColor?: RGB;
  ambientSoundId?: string;
  footstepSoundId?: string;
  /** Optional tag for client VFX handlers (e.g. "crt_static", "aero_bubbles", "scanlines"). */
  fxTag?: string;
}

export interface SkinDef {
  id: string;
  character: string;
  name: string;
  price: number;
  swap: [RGB, RGB][];
  // v2 identity transforms (all optional so old recolor skins stay concise)
  rarity?: SkinRarity;
  source?: SkinSource;
  subtitle?: string;
  loreNote?: string;
  creator?: string;
  badgeId?: number;
  accentColor?: RGB;
  clothing?: SkinClothing;
  accessories?: SkinAccessory[];
  materials?: SkinMaterialOverride[];
  /** Hide default head and attach custom head from skin folder in Workspace.characters. */
  replaceHead?: boolean;
  animations?: SkinAnimations;
  effects?: SkinEffects;
  /** True if a physical folder/model exists in `Workspace.characters.<Char>.Skins.<SkinId>`. */
  hasStudioTemplate?: boolean;
}

// Base colors the default rigs are painted with
const DEMO = {
  metal: [62, 62, 68] as RGB,
  spare: [148, 140, 122] as RGB,
  rust: [110, 78, 60] as RGB,
  sub: [214, 43, 160] as RGB,
  screen: [45, 4, 8] as RGB,
  face: [255, 40, 40] as RGB,
};
const HAYLO = {
  white: [225, 228, 232] as RGB,
  joint: [80, 86, 96] as RGB,
  blue: [60, 170, 255] as RGB,
  screen: [14, 24, 40] as RGB,
};
const BACON = {
  skin: [234, 184, 146] as RGB,
  jacket: [105, 64, 40] as RGB,
  pants: [45, 55, 80] as RGB,
  shoes: [35, 35, 35] as RGB,
};

export const BUILTIN_SKINS: SkinDef[] = [
  {
    id: "MedicBacon",
    character: "Bacon",
    name: "Medic Bacon",
    subtitle: "Field triage coat",
    loreNote: "Shows up with bandages and zero medical training.",
    price: 60,
    rarity: "distinct",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [214, 72, 72],
    swap: [
      [BACON.jacket, [235, 235, 235]],
      [BACON.pants, [110, 130, 140]],
      [BACON.shoes, [190, 40, 40]],
    ],
    effects: { fxTag: "medic_cross" },
  },
  {
    id: "FriesBacon",
    character: "Bacon",
    name: "Fries Bacon",
    subtitle: "Drive-thru shift",
    loreNote: "Smells faintly of salted potatoes and unpaid overtime.",
    price: 60,
    rarity: "standard",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [245, 196, 40],
    swap: [
      [BACON.jacket, [205, 38, 30]],
      [BACON.pants, [245, 196, 40]],
      [BACON.shoes, [205, 38, 30]],
    ],
  },
  {
    id: "RedScout",
    character: "Bacon",
    name: "Red Scout",
    subtitle: "Run fast, yell louder",
    loreNote: "Next time really do eat a salad.",
    price: 90,
    rarity: "signal",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [204, 62, 54],
    swap: [
      [BACON.jacket, [170, 45, 40]],
      [BACON.pants, [96, 84, 62]],
      [BACON.shoes, [52, 36, 24]],
    ],
    effects: { trailColor: [204, 62, 54], fxTag: "scout_dust" },
  },
  {
    id: "NoSignal",
    character: "Haylo",
    name: "NO SIGNAL",
    subtitle: "Broadcast dropped",
    loreNote: "Check the AV cables in the back of the TV.",
    price: 80,
    rarity: "distinct",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [64, 96, 230],
    swap: [
      [HAYLO.white, [120, 122, 128]],
      [HAYLO.screen, [20, 40, 210]],
      [HAYLO.blue, [245, 245, 245]],
    ],
    effects: { fxTag: "crt_static", auraColor: [64, 96, 230] },
  },
  {
    id: "AlbaAero",
    character: "Haylo",
    name: "Alba Aero",
    subtitle: "Clear sky firmware",
    loreNote: "Built for a brighter desktop that never got discontinued.",
    price: 90,
    rarity: "signal",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [110, 210, 155],
    swap: [
      [HAYLO.white, [190, 232, 250]],
      [HAYLO.joint, [90, 180, 120]],
      [HAYLO.screen, [20, 110, 180]],
      [HAYLO.blue, [170, 255, 140]],
    ],
    materials: [{ limbs: ["Head"], material: Enum.Material.Glass, transparency: 0.12 }],
    effects: { fxTag: "aero_bubbles", trailColor: [130, 235, 190] },
  },
  {
    id: "ToonHaylo",
    character: "Haylo",
    name: "Toon",
    subtitle: "Ink & phosphor",
    loreNote: "Stripped down to pure black lines and bright plastic.",
    price: 60,
    rarity: "standard",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [235, 235, 235],
    swap: [
      [HAYLO.white, [255, 255, 255]],
      [HAYLO.joint, [15, 15, 15]],
      [HAYLO.screen, [15, 15, 15]],
      [HAYLO.blue, [255, 255, 255]],
    ],
  },
  {
    id: "PurpleBot",
    character: "DemoBot",
    name: "PURPLE",
    subtitle: "Overclocked chassis",
    loreNote: "Definitely not void warranty.",
    price: 70,
    rarity: "standard",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [190, 90, 255],
    swap: [
      [DEMO.metal, [96, 40, 150]],
      [DEMO.spare, [150, 110, 190]],
      [DEMO.rust, [70, 30, 100]],
      [DEMO.sub, [190, 90, 255]],
      [DEMO.screen, [28, 4, 48]],
      [DEMO.face, [220, 150, 255]],
    ],
    effects: { auraColor: [190, 90, 255] },
  },
  {
    id: "FrutigerEvil",
    character: "DemoBot",
    name: "Frutiger Evil",
    subtitle: "Dark glossy malware",
    loreNote: "The wallpaper was aqua. The intentions were not.",
    price: 100,
    rarity: "signal",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [130, 255, 120],
    swap: [
      [DEMO.metal, [20, 60, 70]],
      [DEMO.spare, [110, 200, 190]],
      [DEMO.rust, [40, 120, 90]],
      [DEMO.sub, [130, 255, 120]],
      [DEMO.screen, [4, 36, 44]],
      [DEMO.face, [130, 255, 120]],
    ],
    materials: [{ limbs: ["UpperTorso", "RightUpperArm"], material: Enum.Material.SmoothPlastic }],
    effects: { fxTag: "scanlines", auraColor: [130, 255, 120] },
  },
  {
    id: "Minesweeper",
    character: "DemoBot",
    name: "Minesweeper",
    subtitle: "Classic minefield shell",
    loreNote: "First click is always safe. Second click is your problem.",
    price: 90,
    rarity: "distinct",
    source: "shop",
    creator: "Megaverse Crew",
    accentColor: [255, 210, 48],
    swap: [
      [DEMO.metal, [192, 192, 192]],
      [DEMO.spare, [128, 128, 128]],
      [DEMO.rust, [128, 128, 128]],
      [DEMO.sub, [255, 40, 40]],
      [DEMO.screen, [20, 20, 20]],
      [DEMO.face, [255, 230, 0]],
    ],
    effects: { fxTag: "retro_grid" },
  },
];

export const SKINS: SkinDef[] = BUILTIN_SKINS;

export function getSkinTemplate(characterId: string, skinId: string): Instance | undefined {
  const wsChars = Workspace.FindFirstChild("characters");
  const charEntry = wsChars?.FindFirstChild(characterId);
  const skinsFolder = charEntry?.FindFirstChild("Skins");
  return skinsFolder?.FindFirstChild(skinId);
}

/**
 * Merges built-in skin definitions with any custom skin folders placed inside
 * `Workspace.characters.<CharacterId>.Skins.<SkinId>`.
 */
export function getAllSkins(): SkinDef[] {
  const merged = new Map<string, SkinDef>();
  for (const skin of BUILTIN_SKINS) {
    merged.set(skin.id, {
      ...skin,
      hasStudioTemplate: getSkinTemplate(skin.character, skin.id) !== undefined,
    });
  }

  const wsChars = Workspace.FindFirstChild("characters");
  if (wsChars) {
    for (const charEntry of wsChars.GetChildren()) {
      const skinsFolder = charEntry.FindFirstChild("Skins");
      if (!skinsFolder) continue;
      for (const skinInst of skinsFolder.GetChildren()) {
        if (merged.has(skinInst.Name)) continue;
        const rawAccent = skinInst.GetAttribute("AccentColor");
        merged.set(skinInst.Name, {
          id: skinInst.Name,
          character: charEntry.Name,
          name: typeIs(skinInst.GetAttribute("DisplayName"), "string")
            ? (skinInst.GetAttribute("DisplayName") as string)
            : skinInst.Name,
          price: typeIs(skinInst.GetAttribute("Price"), "number")
            ? math.max(0, skinInst.GetAttribute("Price") as number)
            : 0,
          swap: [],
          rarity: (skinInst.GetAttribute("Rarity") as SkinRarity | undefined) ?? "distinct",
          source: (skinInst.GetAttribute("Source") as SkinSource | undefined) ?? "community",
          subtitle: skinInst.GetAttribute("Subtitle") as string | undefined,
          loreNote: skinInst.GetAttribute("LoreNote") as string | undefined,
          creator: (skinInst.GetAttribute("Creator") as string | undefined) ?? "Community",
          badgeId: skinInst.GetAttribute("BadgeId") as number | undefined,
          accentColor: typeIs(rawAccent, "Color3")
            ? [math.round(rawAccent.R * 255), math.round(rawAccent.G * 255), math.round(rawAccent.B * 255)]
            : undefined,
          replaceHead: skinInst.GetAttribute("ReplaceHead") === true,
          hasStudioTemplate: true,
        });
      }
    }
  }

  const out: SkinDef[] = [];
  for (const [, skin] of merged) out.push(skin);
  return out;
}

export function getSkin(id: unknown): SkinDef | undefined {
  if (!typeIs(id, "string")) return undefined;
  return getAllSkins().find((s) => s.id === id);
}

export function skinsFor(character: string): SkinDef[] {
  return getAllSkins().filter((s) => s.character === character);
}

/**
 * Shared client/server color & material swap. For full identity transforms
 * (clothing, welded accessories, head replacements, animation overrides, VFX),
 * use `applyCosmeticIdentity` on the server (`src/server/game/cosmetic-applier.ts`).
 */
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

  if (skin.effects?.fxTag) {
    model.SetAttribute("SkinFx", skin.effects.fxTag);
  }
}

export function skinIdentityTags(skin: SkinDef): string[] {
  const tags: string[] = [];
  if (skin.clothing) tags.push("Outfit");
  if ((skin.accessories && skin.accessories.size() > 0) || skin.hasStudioTemplate) tags.push("Accessories");
  if (skin.replaceHead) tags.push("Head Model");
  if (skin.animations) tags.push("Anims");
  if (skin.effects) tags.push("FX");
  if (tags.size() === 0 && skin.swap.size() > 0) tags.push("Palette");
  return tags;
}
