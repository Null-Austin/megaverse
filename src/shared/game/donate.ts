export interface DonateTier {
  id: string;
  label: string;
  robux: number;
  productId: number; // Set to real Developer Product IDs when published
  note: string;
  badge?: string;
}

export interface DonateMilestone {
  label: string;
  target: number;
}

export const DONATE_MILESTONES: DonateMilestone[] = [
  { label: "Supporter", target: 100 },
  { label: "Patron", target: 500 },
  { label: "Super Supporter", target: 2000 },
];

export const DONATE_TIERS: DonateTier[] = [
  { id: "coffee", label: "Small Tip", robux: 25, productId: 0, note: "Helps keep the lights on." },
  { id: "server", label: "Server Snack", robux: 100, productId: 0, note: "Appreciate you sticking around.", badge: "Supporter" },
  { id: "patron", label: "Supporter", robux: 500, productId: 0, note: "Straight into making the game better.", badge: "Patron" },
];
