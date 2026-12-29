// from the item ideas list in the lore doc
export interface ItemDef {
  id: string;
  name: string;
  price: number;
  info: string;
}

export const ITEMS: ItemDef[] = [
  { id: "Burger", name: "Burger", price: 30, info: "Heals 30 HP." },
  { id: "Knife", name: "Yorick's Survival Knife", price: 60, info: "Stab the killer up close. Stuns for 1.5s." },
  { id: "LinkedSword", name: "Linked Sword", price: 50, info: "Found on SFOTH. Pushes the killer back." },
  { id: "Illumina", name: "Illumina", price: 70, info: "Found on SFOTH. Dash forward." },
];

export function getItem(id: unknown): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}
