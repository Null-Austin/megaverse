// stuff you pick up off the floor mid round. survivors only, gone when the round ends
export interface ItemDef {
  id: string;
  name: string;
  info: string;
}

export const ITEMS: ItemDef[] = [
  { id: "Burger", name: "Burger", info: "Heals 30 HP." },
  { id: "MedBag", name: "Med Bag", info: "Heals 60 HP over time." },
  { id: "GualaCola", name: "Guala Cola", info: "Grants speed and a brief screen nausea effect." },
  { id: "Flashbang", name: "Flashbang", info: "Blinds the killer for a meaningful duration." },
  { id: "Freezeray", name: "Freezeray", info: "One-use freeze that encases the killer in ice for 3 seconds." },
  { id: "Knife", name: "Yorick's Survival Knife", info: "Stuns for 1.5s." },
  { id: "LinkedSword", name: "Linked Sword", info: "Pushes the killer back." },
  { id: "Illumina", name: "Illumina", info: "Boost dash forward." },
];

export const MAX_HELD = 2;

export function getItem(id: unknown): ItemDef | undefined {
  return ITEMS.find((i) => i.id === id);
}
