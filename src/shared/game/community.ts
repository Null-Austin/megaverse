/**
 * Community & Living World definitions for Megaverse.
 *
 * Philosophy: "Humanity serves humanity."
 * Inspired by what made Valley Prison memorable (visible live-world energy,
 * recognizable community regulars, seasonal events that leave permanent memories,
 * and public visibility into testing/R&D wings) — without copying its prison theme
 * or repeating the V3 mistake of pulling loved content out from under players.
 */

export type ServerMood = "CLEAR" | "SIGNAL STORM" | "CHEESE HOUR" | "LATE SHIFT" | "PLAYTEST";

export interface TestingWingConfig {
  /** PlaceId for the live R&D / Testing Wing. Leave 0 until published. */
  placeId: number;
  label: string;
  status: "OPEN_PUBLIC" | "CREATOR_SESSION" | "CLOSED";
  note: string;
  /** Who gets in when status is CREATOR_SESSION. */
  accessRule: string;
}

export interface PatchNote {
  version: string;
  date: string;
  title: string;
  isNew?: boolean;
  notes: string[];
  author: string;
}

export interface CommunitySpotlight {
  name: string;
  role: string;
  note: string;
  accent: [number, number, number];
}

export interface CommunityEventDef {
  id: string;
  title: string;
  windowLabel: string;
  status: "LIVE" | "UPCOMING" | "ARCHIVED";
  description: string;
  rewardHint: string;
  badgeId?: number;
}

export interface TitleDef {
  id: string;
  label: string;
  howToGet: string;
  color: [number, number, number];
}

export const TESTING_WING: TestingWingConfig = {
  placeId: 0,
  label: "R&D Wing",
  status: "CREATOR_SESSION",
  note: "Where broken rigs, unfinished killers, and weird ideas get tested in front of real players.",
  accessRule: "Active playtesters, bug reporters, or whenever a dev opens the door.",
};

export const TITLES: TitleDef[] = [
  { id: "regular", label: "Shift Regular", howToGet: "Stick around across rounds.", color: [212, 216, 223] },
  { id: "cheese", label: "Cheese Witness", howToGet: "Witness the sacred cheese go off.", color: [242, 184, 75] },
  { id: "tester", label: "R&D Volunteer", howToGet: "Join a live testing session.", color: [232, 134, 62] },
  { id: "bughunter", label: "Bug Hunter", howToGet: "Report something real that gets fixed.", color: [96, 206, 152] },
  { id: "helper", label: "Good Teammate", howToGet: "Earn commendations from other players.", color: [62, 166, 255] },
];

export const PATCH_NOTES: PatchNote[] = [
  {
    version: "v0.9.5",
    date: "Dec 2026",
    title: "Dynamic characters, real skins & a proper lobby",
    isNew: true,
    author: "Megaverse Crew",
    notes: [
      "Characters can now be loaded straight from Workspace.characters — swap rigs or drop in new ones without digging through code.",
      "Skins aren't just paint buckets anymore. Support added for outfits, physical accessories, head swaps, materials, anims, and FX tags.",
      "Rebuilt the HUD and menu with a CRT/hardware aesthetic that actually belongs to this world.",
      "Added the Community Board, Commendations, in-game Reporting, and a much calmer staff moderation console.",
    ],
  },
  {
    version: "v0.9.0",
    date: "Dec 2026",
    title: "First playable loop",
    author: "Megaverse Crew",
    notes: [
      "DemoBot, Haylo, and Bacon are in with full kits.",
      "Mega Token power-grid puzzle, items, malice queue, and the sacred cheese.",
    ],
  },
];

export const COMMUNITY_EVENTS: CommunityEventDef[] = [
  {
    id: "cheese_night",
    title: "Cheese Hour",
    windowLabel: "Hosted by staff",
    status: "UPCOMING",
    description: "Low-stakes lobby hangout with faster round chaos and confetti whenever the cheese is pleased.",
    rewardHint: "Cheese Witness title",
  },
  {
    id: "open_lab",
    title: "R&D Open Door",
    windowLabel: "Creator sessions",
    status: "UPCOMING",
    description: "Experimental characters, balance tweaks, and live feedback before anything hits the main game.",
    rewardHint: "R&D Volunteer title",
  },
];

export const COMMUNITY_SPOTLIGHTS: CommunitySpotlight[] = [
  {
    name: "Early Crew",
    role: "First Playtesters",
    note: "People who showed up when the lobby was mostly grey parts and a wedge of cheese.",
    accent: [242, 184, 75],
  },
  {
    name: "Your Name Here",
    role: "Contributor / Host",
    note: "Builders, skin artists, bug hunters, and kind players who make servers worth staying in.",
    accent: [62, 166, 255],
  },
];

export const COMMENDATION_KINDS = [
  { id: "clutch", label: "Clutch Save" },
  { id: "kind", label: "Good Vibes" },
  { id: "teacher", label: "Helpful" },
] as const;

export type CommendationKind = (typeof COMMENDATION_KINDS)[number]["id"];
