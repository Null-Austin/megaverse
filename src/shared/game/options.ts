// The settings menu builds itself from this list. To add a setting, add a row,
// then read it with optionValue() wherever it matters.

export interface OptionDef {
  id: string;
  group: string;
  label: string;
  info?: string;
  type: "toggle" | "slider";
  // toggles are 0 or 1, sliders 0 to 1
  def: number;
}

export const OPTIONS: OptionDef[] = [
  { id: "music", group: "Audio", label: "Music volume", type: "slider", def: 0.8 },
  { id: "sfx", group: "Audio", label: "Game sounds", type: "slider", def: 1 },
  { id: "prankable", group: "Lobby", label: "Let people prank me", type: "toggle", def: 1, info: "Off = lobby toys can't be used on you." },
  { id: "debug", group: "Debug", label: "Debug mode", type: "toggle", def: 0, info: "Shows your attack box and where the server thinks you are." },
  { id: "colorblind", group: "Accessibility", label: "Colorblind-friendly cues", type: "toggle", def: 0, info: "Adds stronger icons and labels for important match states." },
  { id: "camerashake", group: "Graphics", label: "Camera shake", type: "toggle", def: 1, info: "Allows attacks and impacts to shake the camera." },
  { id: "motionblur", group: "Graphics", label: "Motion blur", type: "toggle", def: 1, info: "Adds directional motion blur during fast movement." },
];

export function getOption(id: unknown): OptionDef | undefined {
  return OPTIONS.find((o) => o.id === id);
}

export function optionValue(player: Player, id: string): number {
  const value = player.GetAttribute(`Cfg_${id}`);
  return typeIs(value, "number") ? value : (getOption(id)?.def ?? 0);
}
