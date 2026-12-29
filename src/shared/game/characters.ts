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
}

export const CHARACTERS: CharacterDef[] = [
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
    passive: "Meter: +1 charge every 20s, max 5",
    abilities: [
      { name: "Encouragement", cooldown: 30, cost: 1, info: "Yell. Everyone near you gets speed." },
      { name: "Token", cooldown: 45, cost: 2, info: "Hold out your Mega Token for someone to take (30 HP)." },
      { name: "Punch", cooldown: 60, cost: 3, info: "Stuns for 3 seconds." },
    ],
  },
];

export function getCharacter(id: unknown): CharacterDef | undefined {
  return CHARACTERS.find((c) => c.id === id);
}

export function charactersFor(side: Side): CharacterDef[] {
  return CHARACTERS.filter((c) => c.side === side);
}
