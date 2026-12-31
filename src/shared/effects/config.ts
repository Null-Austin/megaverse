export type EffectId = "poison" | "speed";

export interface EffectDef {
  id: EffectId;
  label: string;
  /** Asset ID requested for both current effects */
  icon: string;
  tint: [number, number, number];
  maxStacks: number;
  /** Seconds if caller omits duration */
  defaultDuration: number;
}

export const EFFECT_CONFIG: Record<EffectId, EffectDef> = {
  poison: {
    id: "poison",
    label: "Poison",
    icon: "rbxassetid://131699978895858",
    tint: [110, 220, 70],
    maxStacks: 150,
    defaultDuration: 6,
  },
  speed: {
    id: "speed",
    label: "Speed",
    icon: "rbxassetid://137123652351946",
    tint: [72, 184, 255],
    maxStacks: 150,
    defaultDuration: 5,
  },
};

export const EFFECT_IDS: EffectId[] = ["poison", "speed"];
