import { SoundService, TweenService } from "@rbxts/services";

/**
 * Megaverse UI Framework — Signature Hardware-Noir Design Tokens
 * Deep obsidian-navy surfaces with subtle vertical tonal sheen,
 * crisp electric-cyan (#2CE5D5) & warm brass-amber (#F5A623) accents,
 * and L-bracket diegetic framing.
 */

// Ink hierarchy
export const WHITE = Color3.fromRGB(238, 242, 249); // crisp phosphor white
export const PUTTY = Color3.fromRGB(186, 195, 214); // secondary cool ink
export const GREY = Color3.fromRGB(122, 134, 158);  // metadata / rail captions
export const MUTED = Color3.fromRGB(78, 88, 110);   // disabled / subtle hints

// Surface hierarchy (deep obsidian-navy — distinct from flat charcoal)
export const BG_VOID = Color3.fromRGB(7, 9, 14);        // modal scrim / deep recess
export const BG_BASE = Color3.fromRGB(14, 17, 25);      // window & rail chassis
export const BG_SURFACE = Color3.fromRGB(21, 26, 38);   // cards, rows, inputs
export const BG_ELEVATED = Color3.fromRGB(30, 37, 54);  // active tabs, raised controls
export const BG_HOVER = Color3.fromRGB(39, 48, 69);     // interactive hover state

// Backward-compatible aliases
export const DARK = BG_BASE;
export const CARD = BG_SURFACE;

// Border hierarchy
export const BORDER_SUBTLE = Color3.fromRGB(34, 42, 60); // dividers / row hairlines
export const BORDER = Color3.fromRGB(52, 64, 90);        // 1px chassis stroke
export const BORDER_STRONG = Color3.fromRGB(80, 98, 136);// active / focused neutral border

// Signature accents
export const RED = Color3.fromRGB(232, 69, 90);     // killer / danger / destructive
export const BLUE = Color3.fromRGB(44, 210, 205);   // Megaverse cyan-teal — survivor / active / power
export const GOLD = Color3.fromRGB(245, 166, 35);   // brass amber — currency / malice / community / staff
export const GREEN = Color3.fromRGB(69, 212, 151);  // terminal emerald — win / live / healthy

// Default placeholder image for characters, skins, and shop previews.
// Swap this single ID to update every un-art'd showcase slot across the UI.
export const DEFAULT_PREVIEW_IMAGE = "rbxassetid://15061547593";

// Typography
export const FONT_BLACK = Enum.Font.GothamBlack;
export const FONT_DISPLAY = Enum.Font.GothamBold;
export const FONT_BODY = Enum.Font.GothamMedium;
export const FONT_MONO = Enum.Font.RobotoMono;

// Radii — sharp tactical corners paired with L-bracket framing
export const CORNER_PANEL = new UDim(0, 4);
export const CORNER_CARD = new UDim(0, 3);
export const CORNER_CTRL = new UDim(0, 2);

// Motion presets
export const TWEEN_FAST = new TweenInfo(0.08, Enum.EasingStyle.Quad, Enum.EasingDirection.Out);
export const TWEEN_PANEL = new TweenInfo(0.18, Enum.EasingStyle.Quart, Enum.EasingDirection.Out);
export const TWEEN_POP = new TweenInfo(0.24, Enum.EasingStyle.Back, Enum.EasingDirection.Out);

// Spacing tokens (px)
export const SPACE_XS = 4;
export const SPACE_SM = 6;
export const SPACE_MD = 10;
export const SPACE_LG = 14;

export type UiSoundKind = "click" | "toggle" | "confirm" | "error" | "tab";

export function playUiSound(kind: UiSoundKind = "click") {
  pcall(() => {
    const pitch = kind === "error" ? 0.65 : kind === "confirm" ? 1.28 : kind === "tab" ? 1.14 : kind === "toggle" ? 1.2 : 1.0;
    const vol = kind === "click" || kind === "tab" ? 0.08 : 0.11;
    let s = SoundService.FindFirstChild(`MV_UI_${kind}`) as Sound | undefined;
    if (!s) {
      s = new Instance("Sound");
      s.Name = `MV_UI_${kind}`;
      s.SoundId = "rbxassetid://6895079853";
      s.Parent = SoundService;
    }
    s.Volume = vol;
    s.PlaybackSpeed = pitch;
    s.Play();
  });
}

export function tweenColor(inst: GuiObject, prop: "BackgroundColor3", to: Color3) {
  TweenService.Create(inst, TWEEN_FAST, { [prop]: to }).Play();
}
