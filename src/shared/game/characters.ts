import { StarterPlayer, Workspace } from "@rbxts/services";

export type Side = "killer" | "survivor";
export type JumpType = "Normal" | "Light" | "Boost";
export type WallKickType = "Normal" | "Grip" | "None";
export type FallType = "Normal" | "Flutter" | "Glitched";

export interface AbilityDef {
  name: string;
  cooldown: number;
  info: string;
  // meter charges (bacon)
  cost?: number;
  // only shows up in this character's LMS
  lmsOnly?: boolean;
}

export interface CharacterDef {
  id: string;
  name: string;
  side: Side;
  quote: string;
  style: string;
  stars: number;
  // player points, 0 = everyone has it
  price: number;
  health: number;
  walk: number;
  sprint: number;
  stamina: number;
  jump: JumpType;
  wallKick: WallKickType;
  fall: FallType;
  passive?: string;
  // order matters, the server kits use the same slot numbers
  abilities: AbilityDef[];
  // optional metadata for community/authored identity
  author?: string;
  accentColor?: [number, number, number];
  badgeId?: number;
  testingOnly?: boolean;
  order?: number;
  rigSource?: "workspace" | "starter" | "fallback";
}

/**
 * Built-in baseline defaults. Adding or replacing a Model inside `Workspace.characters`
 * overrides matching IDs dynamically (or adds brand-new characters if you set attributes
 * like `Side`, `DisplayName`, `Health`, `WalkSpeed`, `SprintSpeed`, etc.).
 */
export const DEFAULT_CHARACTERS: CharacterDef[] = [
  {
    id: "DemoBot",
    name: "DemoBot",
    side: "killer",
    quote: "I swear i had more limbs than this",
    style: "Trapper",
    stars: 3,
    price: 0,
    health: 1500,
    walk: 15,
    sprint: 27,
    stamina: 110,
    jump: "Boost",
    wallKick: "None",
    fall: "Normal",
    author: "Megaverse Crew",
    accentColor: [224, 62, 62],
    order: 1,
    abilities: [
      { name: "Crush", cooldown: 1.8, info: "Slow swing. Hurts a lot." },
      { name: "Grab", cooldown: 16, info: "Spike out of the hand, grab and throw. Throw them into a trap." },
      { name: "Subspace", cooldown: 22, info: "Floating spike ball. 4 shots then it blows up." },
      { name: "RSoD", cooldown: 40, info: "Red screen of DOOM. Beam goes through walls." },
    ],
  },
  {
    id: "Haylo",
    name: "Haylo",
    side: "survivor",
    quote: "Haylo WILL win!!",
    style: "Survivalist",
    stars: 1,
    price: 0,
    health: 100,
    walk: 14,
    sprint: 26,
    stamina: 100,
    jump: "Normal",
    wallKick: "Normal",
    fall: "Flutter",
    author: "Megaverse Crew",
    accentColor: [62, 166, 255],
    order: 1,
    passive: "Bluetooth: tokens take you less time",
    abilities: [
      { name: "Screenshot", cooldown: 30, info: "Flash the killer, then go invisible for a bit." },
      { name: "Grid", cooldown: 60, info: "Heal 30 slowly. You're slow while it runs." },
      { name: "BLAST", cooldown: 5, info: "Tiny blast, knocks DemoBot back.", lmsOnly: true },
    ],
  },
  {
    id: "Bacon",
    name: "Bacon",
    side: "survivor",
    quote: "Next time eat a salad",
    style: "Support / Stunner",
    stars: 3,
    price: 0,
    health: 100,
    walk: 14,
    sprint: 26,
    stamina: 100,
    jump: "Normal",
    wallKick: "Grip",
    fall: "Normal",
    author: "Megaverse Crew",
    accentColor: [242, 184, 75],
    order: 2,
    passive: "Meter: +1 charge every 20s, max 5",
    abilities: [
      { name: "Encouragement", cooldown: 30, cost: 1, info: "Yell. Everyone near you gets speed." },
      { name: "Token", cooldown: 45, cost: 2, info: "Hold out your Mega Token for someone to take (30 HP)." },
      { name: "Punch", cooldown: 60, cost: 3, info: "Stuns for 3 seconds." },
    ],
  },
];

const DEFAULT_MAP = new Map<string, CharacterDef>(DEFAULT_CHARACTERS.map((c) => [c.id, c]));

function attrStr(inst: Instance, key: string, fallback: string): string {
  const v = inst.GetAttribute(key);
  return typeIs(v, "string") && v.size() > 0 ? v : fallback;
}

function attrNum(inst: Instance, key: string, fallback: number): number {
  const v = inst.GetAttribute(key);
  return typeIs(v, "number") && v === v ? v : fallback;
}

function attrBool(inst: Instance, key: string, fallback: boolean): boolean {
  const v = inst.GetAttribute(key);
  return typeIs(v, "boolean") ? v : fallback;
}

function readAbilities(inst: Instance, fallback: AbilityDef[]): AbilityDef[] {
  const folder = inst.FindFirstChild("Abilities");
  if (!folder) return fallback;

  const parsed: { slot: number; def: AbilityDef }[] = [];
  for (const child of folder.GetChildren()) {
    const slot = attrNum(child, "Slot", parsed.size());
    parsed.push({
      slot,
      def: {
        name: attrStr(child, "DisplayName", child.Name),
        cooldown: attrNum(child, "Cooldown", 10),
        info: attrStr(child, "Info", "No notes yet."),
        cost: typeIs(child.GetAttribute("Cost"), "number") ? (child.GetAttribute("Cost") as number) : undefined,
        lmsOnly: attrBool(child, "LmsOnly", false) || undefined,
      },
    });
  }
  if (parsed.size() === 0) return fallback;
  parsed.sort((a, b) => a.slot < b.slot);
  return parsed.map((entry) => entry.def);
}

function buildFromInstance(inst: Instance): CharacterDef | undefined {
  // Ignore helper notes or non-character containers inside Workspace.characters
  if (!inst.IsA("Model") && !inst.IsA("Folder")) return undefined;

  const base = DEFAULT_MAP.get(inst.Name);
  const rawSide = inst.GetAttribute("Side");
  const side: Side | undefined =
    rawSide === "killer" || rawSide === "survivor" ? rawSide : base?.side;
  if (!side) return undefined;

  const rawAccent = inst.GetAttribute("AccentColor");
  const accentColor: [number, number, number] | undefined = typeIs(rawAccent, "Color3")
    ? [math.round(rawAccent.R * 255), math.round(rawAccent.G * 255), math.round(rawAccent.B * 255)]
    : base?.accentColor;

  return {
    id: inst.Name,
    name: attrStr(inst, "DisplayName", base?.name ?? inst.Name),
    side,
    quote: attrStr(inst, "Quote", base?.quote ?? "..."),
    style: attrStr(inst, "Style", base?.style ?? "Custom"),
    stars: math.clamp(math.floor(attrNum(inst, "Stars", base?.stars ?? 2)), 1, 5),
    price: math.max(0, math.floor(attrNum(inst, "Price", base?.price ?? 0))),
    health: math.max(1, attrNum(inst, "Health", base?.health ?? (side === "killer" ? 1500 : 100))),
    walk: attrNum(inst, "WalkSpeed", base?.walk ?? 14),
    sprint: attrNum(inst, "SprintSpeed", base?.sprint ?? 26),
    stamina: attrNum(inst, "Stamina", base?.stamina ?? 100),
    jump: (attrStr(inst, "JumpType", base?.jump ?? "Normal") as JumpType),
    wallKick: (attrStr(inst, "WallKickType", base?.wallKick ?? "Normal") as WallKickType),
    fall: (attrStr(inst, "FallType", base?.fall ?? "Normal") as FallType),
    passive: typeIs(inst.GetAttribute("Passive"), "string") ? (inst.GetAttribute("Passive") as string) : base?.passive,
    abilities: readAbilities(inst, base?.abilities ?? []),
    author: attrStr(inst, "Author", base?.author ?? "Community"),
    accentColor,
    badgeId: typeIs(inst.GetAttribute("BadgeId"), "number") ? (inst.GetAttribute("BadgeId") as number) : base?.badgeId,
    testingOnly: attrBool(inst, "TestingOnly", base?.testingOnly ?? false),
    order: attrNum(inst, "Order", base?.order ?? 99),
    rigSource: "workspace",
  };
}

export function getCharactersFolder(): Folder | undefined {
  const found = Workspace.FindFirstChild("characters");
  return found && found.IsA("Folder") ? found : undefined;
}

/**
 * Resolves the live character rig instance for an ID.
 * Priority: `Workspace.characters.<id>` -> `StarterPlayer.CharacterRigs.<id>` -> undefined (uses fallback dress).
 */
export function getCharacterRig(id: string): { rig?: Instance; source: "workspace" | "starter" | "fallback" } {
  const wsFolder = getCharactersFolder();
  const wsEntry = wsFolder?.FindFirstChild(id);
  if (wsEntry) {
    if (wsEntry.IsA("Model") && wsEntry.FindFirstChildOfClass("Humanoid")) {
      return { rig: wsEntry, source: "workspace" };
    }
    const nested = wsEntry.FindFirstChild("Rig") ?? wsEntry.FindFirstChildOfClass("Model");
    if (nested && nested.IsA("Model") && nested.FindFirstChildOfClass("Humanoid")) {
      return { rig: nested, source: "workspace" };
    }
  }

  const starterRig = StarterPlayer.FindFirstChild("CharacterRigs")?.FindFirstChild(id);
  if (starterRig && starterRig.IsA("Model")) {
    return { rig: starterRig, source: "starter" };
  }

  return { rig: undefined, source: "fallback" };
}

/**
 * Returns the live merged roster. Reads `Workspace.characters` dynamically so Studio edits
 * show up immediately without recompiling; falls back to `DEFAULT_CHARACTERS` for any missing IDs.
 */
export function getAllCharacters(includeTesting = false): CharacterDef[] {
  const merged = new Map<string, CharacterDef>();

  for (const base of DEFAULT_CHARACTERS) {
    const rigInfo = getCharacterRig(base.id);
    merged.set(base.id, { ...base, rigSource: rigInfo.source });
  }

  const wsFolder = getCharactersFolder();
  if (wsFolder) {
    for (const child of wsFolder.GetChildren()) {
      const def = buildFromInstance(child);
      if (def) merged.set(def.id, def);
    }
  }

  const out: CharacterDef[] = [];
  for (const [, def] of merged) {
    if (def.testingOnly && !includeTesting) continue;
    out.push(def);
  }
  out.sort((a, b) => {
    const ao = a.order ?? 99;
    const bo = b.order ?? 99;
    if (ao !== bo) return ao < bo;
    return a.name < b.name;
  });
  return out;
}

// Legacy snapshot export so existing imports continue working cleanly
export const CHARACTERS: CharacterDef[] = DEFAULT_CHARACTERS;

export function getCharacter(id: unknown): CharacterDef | undefined {
  if (!typeIs(id, "string")) return undefined;
  return getAllCharacters(true).find((c) => c.id === id);
}

export function charactersFor(side: Side, includeTesting = false): CharacterDef[] {
  return getAllCharacters(includeTesting).filter((c) => c.side === side);
}
