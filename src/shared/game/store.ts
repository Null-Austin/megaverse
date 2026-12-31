import { DONATE_TIERS } from "./donate";

// Everything that costs Robux. Paste the real ids from the Creator Dashboard.
// An id of 0 means "not for sale yet": the button says so and nothing can be bought.

export interface Product {
  key: string;
  productId: number;
  name: string;
  blots: number;
  info: string;
}

export interface Pass {
  key: string;
  passId: number;
  name: string;
  info: string;
}

export const BLOT_PACKS: Product[] = [
  { key: "pocket", productId: 0, name: "Pocketful", blots: 250, info: "A few drips." },
  { key: "jar", productId: 0, name: "Jam Jar", blots: 700, info: "Lid mostly on." },
  { key: "bucket", productId: 0, name: "Whole Bucket", blots: 1600, info: "Do not tip." },
];

export const PASSES: Pass[] = [
  { key: "club", passId: 0, name: "Sketchbook Club", info: "+25% Blots from rounds and a doodle star over your head." },
];

export function productById(id: number): Product | undefined {
  if (id <= 0) return undefined;
  const pack = BLOT_PACKS.find((p) => p.productId === id);
  if (pack) return pack;
  // tips grant nothing to spend, but still have to be receipted or Roblox refunds them
  const tip = DONATE_TIERS.find((t) => t.productId === id);
  return tip ? { key: `tip_${tip.id}`, productId: id, name: tip.label, blots: 0, info: tip.note } : undefined;
}
