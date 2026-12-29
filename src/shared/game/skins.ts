// skins are recolors. "swap" is old color -> new color, so it works on the rigs
// and on the painted-avatar fallback the same way

type RGB = [number, number, number];

export interface SkinDef {
  id: string;
  character: string;
  name: string;
  price: number;
  swap: [RGB, RGB][];
}

// the base colors the rigs are painted with
const DEMO = { metal: [62, 62, 68] as RGB, spare: [148, 140, 122] as RGB, rust: [110, 78, 60] as RGB, sub: [214, 43, 160] as RGB, screen: [45, 4, 8] as RGB, face: [255, 40, 40] as RGB };
const HAYLO = { white: [225, 228, 232] as RGB, joint: [80, 86, 96] as RGB, blue: [60, 170, 255] as RGB, screen: [14, 24, 40] as RGB };
const BACON = { skin: [234, 184, 146] as RGB, jacket: [105, 64, 40] as RGB, pants: [45, 55, 80] as RGB, shoes: [35, 35, 35] as RGB };

export const SKINS: SkinDef[] = [
  {
    id: "MedicBacon", character: "Bacon", name: "Medic Bacon", price: 60,
    swap: [[BACON.jacket, [235, 235, 235]], [BACON.pants, [110, 130, 140]], [BACON.shoes, [190, 40, 40]]],
  },
  {
    id: "FriesBacon", character: "Bacon", name: "Fries Bacon", price: 60,
    swap: [[BACON.jacket, [205, 38, 30]], [BACON.pants, [245, 196, 40]], [BACON.shoes, [205, 38, 30]]],
  },
  {
    id: "RedScout", character: "Bacon", name: "Red Scout", price: 90,
    swap: [[BACON.jacket, [170, 45, 40]], [BACON.pants, [96, 84, 62]], [BACON.shoes, [52, 36, 24]]],
  },
  {
    id: "NoSignal", character: "Haylo", name: "NO SIGNAL", price: 80,
    swap: [[HAYLO.white, [120, 122, 128]], [HAYLO.screen, [20, 40, 210]], [HAYLO.blue, [245, 245, 245]]],
  },
  {
    id: "AlbaAero", character: "Haylo", name: "Alba Aero", price: 90,
    swap: [[HAYLO.white, [190, 232, 250]], [HAYLO.joint, [90, 180, 120]], [HAYLO.screen, [20, 110, 180]], [HAYLO.blue, [170, 255, 140]]],
  },
  {
    id: "ToonHaylo", character: "Haylo", name: "Toon", price: 60,
    swap: [[HAYLO.white, [255, 255, 255]], [HAYLO.joint, [15, 15, 15]], [HAYLO.screen, [15, 15, 15]], [HAYLO.blue, [255, 255, 255]]],
  },
  {
    id: "PurpleBot", character: "DemoBot", name: "PURPLE", price: 70,
    swap: [[DEMO.metal, [96, 40, 150]], [DEMO.spare, [150, 110, 190]], [DEMO.rust, [70, 30, 100]], [DEMO.sub, [190, 90, 255]], [DEMO.screen, [28, 4, 48]], [DEMO.face, [220, 150, 255]]],
  },
  {
    id: "FrutigerEvil", character: "DemoBot", name: "Frutiger Evil", price: 100,
    swap: [[DEMO.metal, [20, 60, 70]], [DEMO.spare, [110, 200, 190]], [DEMO.rust, [40, 120, 90]], [DEMO.sub, [130, 255, 120]], [DEMO.screen, [4, 36, 44]], [DEMO.face, [130, 255, 120]]],
  },
  {
    id: "Minesweeper", character: "DemoBot", name: "Minesweeper", price: 90,
    swap: [[DEMO.metal, [192, 192, 192]], [DEMO.spare, [128, 128, 128]], [DEMO.rust, [128, 128, 128]], [DEMO.sub, [255, 40, 40]], [DEMO.screen, [20, 20, 20]], [DEMO.face, [255, 230, 0]]],
  },
];

export function getSkin(id: unknown): SkinDef | undefined {
  return SKINS.find((s) => s.id === id);
}

export function skinsFor(character: string): SkinDef[] {
  return SKINS.filter((s) => s.character === character);
}

export function applySkin(model: Instance, id: unknown) {
  const skin = getSkin(id);
  if (!skin) return;

  const lookup = new Map<string, Color3>();
  for (const [from, to] of skin.swap) lookup.set(`${from[0]},${from[1]},${from[2]}`, Color3.fromRGB(...to));

  for (const part of model.GetDescendants()) {
    if (!part.IsA("BasePart")) continue;
    const c = part.Color;
    const hit = lookup.get(`${math.round(c.R * 255)},${math.round(c.G * 255)},${math.round(c.B * 255)}`);
    if (hit) part.Color = hit;
  }
}
