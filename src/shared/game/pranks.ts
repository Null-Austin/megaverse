// Lobby mischief you pay for with Blots. Never usable on someone who is in a round.
export interface Prank {
  id: string;
  name: string;
  cost: number;
  self: boolean; // true = it happens to you
  info: string;
}

export const PRANKS: Prank[] = [
  { id: "anvil", name: "Anvil", cost: 40, self: false, info: "A very heavy drawing. No damage, just squash." },
  { id: "balloon", name: "Balloon", cost: 30, self: false, info: "Up they go for a few seconds." },
  { id: "confetti", name: "Surprise Party", cost: 10, self: false, info: "Confetti and a honk." },
  { id: "carpet", name: "Rainbow Carpet", cost: 60, self: true, info: "Hover around on it for 20 seconds." },
];

export const PRANK_COOLDOWN = 20;

export function getPrank(id: unknown): Prank | undefined {
  return PRANKS.find((p) => p.id === id);
}
