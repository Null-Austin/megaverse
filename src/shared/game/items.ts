// stuff you pick up off the floor mid round. survivors only, gone when the round ends
export interface ItemDef {
  id: string;
  name: string;
  info: string;
}

export const ITEMS: ItemDef[] = [
  { id: "Burger", name: "Burger", info: "Heals 30 HP." },
  { id: "Knife", name: "Yorick's Survival Knife", info: "Stuns for 1.5s." },
  { id: "LinkedSword", name: "Linked Sword", info: "Pushes the killer back." },
  { id: "Illumina", name: "Illumina", info: "Boost dash forward." },
];

export const MAX_HELD = 2;

export function getItem(id: unknown): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}
