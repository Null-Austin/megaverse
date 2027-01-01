import { ReplicatedStorage, ServerStorage, StarterPlayer, Workspace } from "@rbxts/services";

export type Side = "killer" | "survivor";
export type JumpType = "Normal" | "Light" | "Boost";
export type WallKickType = "Normal" | "Grip" | "None";
export type FallType = "Normal" | "Flutter" | "Glitched";

export interface AbilityDef {
  name: string;
  cooldown: number;
  info: string;
  icon?: string;
  cost?: number;
  lmsOnly?: boolean;
}

export interface CharacterDef {
  id: string;
  /** Exact Studio rig name inside Workspace.characters (e.g. Rig2, bacon, haylo, null). */
  rigName: string;
  name: string;
  side: Side;
  quote: string;
  style: string;
  stars: number;
  price: number;
  health: number;
  walk: number;
  sprint: number;
  stamina: number;
  jump: JumpType;
  wallKick: WallKickType;
  fall: FallType;
  passive?: string;
  abilities: AbilityDef[];
  author?: string;
  accentColor?: [number, number, number];
  order?: number;
  rigSource?: "workspace" | "starter" | "fallback";
}

/**
 * Matches the actual rigs inside `Workspace.characters`:
 *   Rig2  -> DemoBot (killer)
 *   null  -> Null (killer)
 *   bacon -> Bacon (survivor)
 *   haylo -> Haylo (survivor)
 */
export const DEFAULT_CHARACTERS: CharacterDef[] = [
  {
    id: "DemoBot",
    rigName: "Rig2",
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
    author: "Megaverse",
    accentColor: [215, 70, 70],
    order: 1,
    abilities: [
      { name: "Crush", cooldown: 1.8, info: "Slow swing. Hurts a lot." },
      { name: "Grab", cooldown: 16, info: "Spike out of the hand, grab and throw. Throw them into a trap." },
      { name: "Subspace", cooldown: 22, info: "Floating spike ball. 4 shots then it blows up." },
      { name: "RSoD", cooldown: 40, info: "Red screen of DOOM. Beam goes through walls." },
    ],
  },
  {
    id: "Null",
    rigName: "null",
    name: "Null",
    side: "killer",
    quote: "Error: player not found",
    style: "Ambush / Disruption",
    stars: 4,
    price: 0,
    health: 1150,
    walk: 16,
    sprint: 28,
    stamina: 115,
    jump: "Normal",
    wallKick: "Grip",
    fall: "Glitched",
    author: "Megaverse",
    accentColor: [180, 60, 75],
    order: 2,
    passive: "Silent Step: harder to read at a distance",
    abilities: [
      { name: "Slash", cooldown: 1.5, info: "Fast close swing." },
      { name: "Corrupt", cooldown: 18, info: "Short lunge that poisons on hit." },
      { name: "Static", cooldown: 24, info: "Brief invisibility burst for positioning." },
      { name: "Desync", cooldown: 38, info: "Speed surge and slow on nearby survivors." },
    ],
  },
  {
    id: "Haylo",
    rigName: "haylo",
    name: "Haylo",
    side: "survivor",
    quote: "Haylo WILL win!!",
    style: "Survivalist",
    stars: 1,
    price: 0,
    health: 125,
    walk: 14,
    sprint: 26,
    stamina: 100,
    jump: "Normal",
    wallKick: "Normal",
    fall: "Flutter",
    author: "Megaverse",
    accentColor: [70, 165, 235],
    order: 1,
    passive: "Bluetooth: tokens take you less time",
    abilities: [
      { name: "Heal", cooldown: 60, info: "Heal yourself over time.", icon: "rbxassetid://84258700288837" },
      { name: "Ball", cooldown: 5, info: "Throw a ball at the killer during last man standing.", lmsOnly: true, icon: "rbxassetid://129376463560937" },
      { name: "Flash", cooldown: 30, info: "Flash the killer, then briefly disappear.", icon: "rbxassetid://84234376043048" },
    ],
  },
  {
    id: "Bacon",
    rigName: "bacon",
    name: "Bacon",
    side: "survivor",
    quote: "Next time eat a salad",
    style: "Support / Stunner",
    stars: 3,
    price: 0,
    health: 125,
    walk: 14,
    sprint: 26,
    stamina: 100,
    jump: "Normal",
    wallKick: "Grip",
    fall: "Normal",
    author: "Megaverse",
    accentColor: [230, 180, 75],
    order: 2,
    passive: "Meter: +1 charge every 20s, max 5",
    abilities: [
      { name: "Encouragement", cooldown: 30, cost: 1, info: "Yell. Everyone near you gets speed." },
      { name: "Token", cooldown: 45, cost: 2, info: "Hold out your Mega Token for someone to take (30 HP)." },
      { name: "Punch", cooldown: 60, cost: 3, info: "Stuns for 3 seconds." },
    ],
  },
];

// Map Workspace.characters rig names (lowercase) -> canonical character ID
const RIG_TO_ID = new Map<string, string>();
for (const c of DEFAULT_CHARACTERS) {
  RIG_TO_ID.set(c.rigName.lower(), c.id);
  RIG_TO_ID.set(c.id.lower(), c.id);
}

const DEFAULT_MAP = new Map<string, CharacterDef>(DEFAULT_CHARACTERS.map((c) => [c.id, c]));

export function getCharactersFolder(): Folder | undefined {
  const found = ReplicatedStorage.FindFirstChild("characters")
  return found && found.IsA("Folder") ? found : undefined;
}

function findChildCaseInsensitive(parent: Instance, name: string): Instance | undefined {
  const exact = parent.FindFirstChild(name);
  if (exact) return exact;
  const target = name.lower();
  for (const child of parent.GetChildren()) {
    if (child.Name.lower() === target) return child;
  }
  return undefined;
}

export function getCharacterRig(idOrRig: string): { rig?: Instance; source: "workspace" | "starter" | "fallback" } {
  const canonicalId = RIG_TO_ID.get(idOrRig.lower()) ?? idOrRig;
  const def = DEFAULT_MAP.get(canonicalId);
  const wsFolder = getCharactersFolder();

  if (wsFolder) {
    const candidates = def ? [def.rigName, def.id, idOrRig] : [idOrRig];
    for (const candidate of candidates) {
      const entry = findChildCaseInsensitive(wsFolder, candidate);
      if (entry && entry.IsA("Model") && entry.FindFirstChildOfClass("Humanoid")) {
        return { rig: entry, source: "workspace" };
      }
      if (entry) {
        const nested = entry.FindFirstChild("Rig") ?? entry.FindFirstChildOfClass("Model");
        if (nested && nested.IsA("Model") && nested.FindFirstChildOfClass("Humanoid")) {
          return { rig: nested, source: "workspace" };
        }
      }
    }
  }

  const starterFolder = StarterPlayer.FindFirstChild("CharacterRigs");
  if (starterFolder) {
    const candidates = def ? [def.id, def.rigName, idOrRig] : [idOrRig];
    for (const candidate of candidates) {
      const found = findChildCaseInsensitive(starterFolder, candidate);
      if (found && found.IsA("Model")) return { rig: found, source: "starter" };
    }
  }

  return { rig: undefined, source: "fallback" };
}

let cachedAll: CharacterDef[] | undefined;
let cachedAt = 0;

export function invalidateCharactersCache() {
  cachedAll = undefined;
  cachedAt = 0;
}

export function getAllCharacters(): CharacterDef[] {
  const now = os.clock();
  if (cachedAll && now - cachedAt < 1.0) return cachedAll;
  const merged = new Map<string, CharacterDef>();
  for (const base of DEFAULT_CHARACTERS) {
    const info = getCharacterRig(base.id);
    merged.set(base.id, { ...base, rigSource: info.source });
  }

  // Pick up any extra models added to Workspace.characters beyond the built-in 4
  const wsFolder = getCharactersFolder();
  if (wsFolder) {
    for (const child of wsFolder.GetChildren()) {
      if (!child.IsA("Model") && !child.IsA("Folder")) continue;
      if (RIG_TO_ID.has(child.Name.lower())) continue;
      const side = child.GetAttribute("Side") === "killer" ? "killer" : "survivor";
      merged.set(child.Name, {
        id: child.Name,
        rigName: child.Name,
        name: typeIs(child.GetAttribute("DisplayName"), "string")
          ? (child.GetAttribute("DisplayName") as string)
          : child.Name,
        side,
        quote: (child.GetAttribute("Quote") as string | undefined) ?? "...",
        style: (child.GetAttribute("Style") as string | undefined) ?? "Custom",
        stars: 2,
        price: 0,
        health: side === "killer" ? 1200 : 100,
        walk: 14,
        sprint: 26,
        stamina: 100,
        jump: "Normal",
        wallKick: "Normal",
        fall: "Normal",
        abilities: [],
        rigSource: "workspace",
        order: 99,
      });
    }
  }

  const out: CharacterDef[] = [];
  for (const [, def] of merged) out.push(def);
  out.sort((a, b) => {
    const ao = a.order ?? 99;
    const bo = b.order ?? 99;
    return ao !== bo ? ao < bo : a.name < b.name;
  });
  cachedAll = out;
  cachedAt = now;
  return out;
}

export const CHARACTERS: CharacterDef[] = DEFAULT_CHARACTERS;

export function getCharacter(id: unknown): CharacterDef | undefined {
  if (!typeIs(id, "string")) return undefined;
  const canonical = RIG_TO_ID.get(id.lower()) ?? id;
  return getAllCharacters().find((c) => c.id === canonical);
}

export function charactersFor(side: Side): CharacterDef[] {
  return getAllCharacters().filter((c) => c.side === side);
}
