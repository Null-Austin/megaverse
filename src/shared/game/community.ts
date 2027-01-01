/**
 * Community board content — written plainly, no corporate fluff,
 * no fake external event schedules (events are organized in Discord).
 * R&D access is never advertised to regular players.
 */

export interface PatchNote {
  version: string;
  date: string;
  title: string;
  /** Optional placeholder image asset ID (leave empty for tinted banner fallback). */
  bannerImage?: string;
  accent?: [number, number, number];
  notes: string[];
}

export interface CommunityPerson {
  name: string;
  role: "Playtester" | "Tester" | "Contributor" | "Builder";
  note: string;
}

export const CREDITS = [
  { name: "Skeleton Waltz Theme", credit: "Wolfgang_ / OpenGameArt.org" },
  { name: "The Adventure Begins", credit: "bart / OpenGameArt.org & Garritan Personal Orchestra" },
  { name: "Snowfall", credit: "Kistol / OpenGameArt.org" },
  { name: "A Journey Awaits!", credit: "Pierre Bondoerffer (@pbondoer)" },
  { name: "Roblox-TS", credit: "Roblox TypeScript compiler and runtime ecosystem" },
  { name: "React-Lua", credit: "`@rbxts/react` and `@rbxts/react-roblox` UI framework" },
  { name: "Rojo", credit: "Roblox project synchronization and builds" },
  { name: "Lune", credit: "Luau execution and test runtime" },
  { name: "Roblox", credit: "Roblox engine and platform services" },
];

export const PATCH_NOTES: PatchNote[] = [
  {
    version: "v0.9.6",
    date: "Dec 2026",
    title: "Real rigs, Null, effects stacking & staff tools",
    bannerImage: "",
    accent: [61, 168, 242],
    notes: [
      "Connected the actual Workspace.characters rigs: Rig2 (DemoBot), null (Null), haylo (Haylo), and bacon (Bacon).",
      "Null is in as a second killer with real invisibility and lunge animations.",
      "Effects are config-driven and stackable now (poison + speed). No empty placeholder icons.",
      "Mega Token puzzle now runs cleanly left to right with aligned pins and bend guarantees.",
      "Round timer scales with player count; fixing tokens cuts max/30 seconds each (capped at max(8, players+3)).",
      "Added modcall, per-user logs, ban/unban, cross-server announcements, and anti-cheat checks.",
    ],
  },
  {
    version: "v0.9.0",
    date: "Dec 2026",
    title: "Initial playable build",
    bannerImage: "",
    accent: [216, 62, 62],
    notes: [
      "DemoBot, Haylo, and Bacon kits.",
      "Mega Tokens, items, malice queue, and the sacred cheese.",
    ],
  },
];

export const COMMUNITY_PEOPLE: CommunityPerson[] = [
  {
    name: "Early Crew",
    role: "Playtester",
    note: "Showed up when half the map was baseplate.",
  },
  {
    name: "Contributors",
    role: "Contributor",
    note: "People who sent rigs, bug repros, skins, or honest feedback.",
  },
];

export const COMMENDATION_KINDS = [
  { id: "clutch", label: "Clutch Save" },
  { id: "kind", label: "Chill" },
  { id: "helpful", label: "Helpful" },
] as const;

export type CommendationKind = (typeof COMMENDATION_KINDS)[number]["id"];
