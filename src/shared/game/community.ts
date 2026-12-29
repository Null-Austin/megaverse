/**
 * Community board content — written plainly, no corporate fluff,
 * no fake external event schedules (events are organized in Discord).
 * R&D access is never advertised to regular players.
 */

export interface PatchNote {
  version: string;
  date: string;
  title: string;
  notes: string[];
}

export interface CommunityPerson {
  name: string;
  role: "Playtester" | "Tester" | "Contributor" | "Builder";
  note: string;
}

export const PATCH_NOTES: PatchNote[] = [
  {
    version: "v0.9.6",
    date: "Dec 2026",
    title: "Real rigs, Null, effects stacking & staff tools",
    notes: [
      "Connected the actual Workspace.characters rigs: Rig2 (DemoBot), null (Null), haylo (Haylo), and bacon (Bacon).",
      "Null is in as a second killer.",
      "Effects are config-driven and stackable now (poison + speed). No empty placeholder icons.",
      "Mega Token puzzle got stripped back to a cleaner circuit board.",
      "Added modcall, per-user logs, ban/unban, cross-server announcements, and anti-cheat checks.",
    ],
  },
  {
    version: "v0.9.0",
    date: "Dec 2026",
    title: "Initial playable build",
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
