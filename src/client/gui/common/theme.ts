import { SoundService, TweenService } from "@rbxts/services";

/**
 * Megaverse UI Framework — Design Tokens
 * High-contrast dark utility palette (Forsaken / Valley Prison discipline):
 * slate-charcoal bays, crisp 1px housing borders, warm phosphor ink,
 * zero white-mode inversions, zero neon SaaS gradients.
 */

// Ink hierarchy
export const WHITE = Color3.fromRGB(234, 238, 244); // primary crisp ink
export const PUTTY = Color3.fromRGB(188, 196, 208); // secondary readable text
export const GREY = Color3.fromRGB(128, 138, 154);  // metadata / rail labels
export const MUTED = Color3.fromRGB(86, 95, 110);   // disabled / subtle hints

// Surface hierarchy
export const BG_VOID = Color3.fromRGB(10, 12, 16);      // scrim / deep recess
export const BG_BASE = Color3.fromRGB(18, 20, 25);      // window & rail base
export const BG_SURFACE = Color3.fromRGB(24, 27, 33);   // cards, headers, inputs
export const BG_ELEVATED = Color3.fromRGB(32, 36, 44);  // active tabs, raised controls
export const BG_HOVER = Color3.fromRGB(39, 44, 54);     // hover state

// Backward-compatible surface aliases
export const DARK = BG_BASE;
export const CARD = BG_SURFACE;

// Border hierarchy
export const BORDER_SUBTLE = Color3.fromRGB(38, 43, 53); // dividers / row hairlines
export const BORDER = Color3.fromRGB(56, 62, 74);        // default 1px chassis stroke
export const BORDER_STRONG = Color3.fromRGB(79, 88, 104);// focused / active neutral border

// Semantic accents
export const RED = Color3.fromRGB(223, 63, 63);     // killer / danger / destructive
export const BLUE = Color3.fromRGB(60, 164, 240);   // survivor / active / power
export const GOLD = Color3.fromRGB(242, 182, 68);   // currency / malice / community / staff
export const GREEN = Color3.fromRGB(88, 196, 138);  // healthy / win / enabled / live

// Typography
export const FONT_BLACK = Enum.Font.GothamBlack;
export const FONT_DISPLAY = Enum.Font.GothamBold;
export const FONT_BODY = Enum.Font.GothamMedium;
export const FONT_MONO = Enum.Font.RobotoMono;

// Radii — tight, intentional hardware corners
export const CORNER_PANEL = new UDim(0, 4);
export const CORNER_CARD = new UDim(0, 3);
export const CORNER_CTRL = new UDim(0, 2);

// Motion presets
export const TWEEN_FAST = new TweenInfo(0.07, Enum.EasingStyle.Quad, Enum.EasingDirection.Out);
export const TWEEN_PANEL = new TweenInfo(0.16, Enum.EasingStyle.Quart, Enum.EasingDirection.Out);
export const TWEEN_POP = new TweenInfo(0.22, Enum.EasingStyle.Back, Enum.EasingDirection.Out);

// Spacing tokens (px)
export const SPACE_XS = 4;
export const SPACE_SM = 6;
export const SPACE_MD = 10;
export const SPACE_LG = 14;

export type UiSoundKind = "click" | "toggle" | "confirm" | "error" | "tab";

const SOUND_IDS: Record<UiSoundKind, [string, number]> = {
  click: ["rbxasset://sounds/uuhhh.mp3", 0],
  tab: ["rbxasset://sounds/uuhhh.mp3", 0],
  toggle: ["rbxasset://sounds/uuhhh.mp3", 0],
  confirm: ["rbxasset://sounds/uuhhh.mp3", 0],
  error: ["rbxasset://sounds/uuhhh.mp3", 0],
};

// Lightweight procedural click feedback via SoundService (safe no-op if audio blocked)
export function playUiSound(kind: UiSoundKind = "click") {
  pcall(() => {
    const existing = SoundService.FindFirstChild(`MV_UI_${kind}`) as Sound | undefined;
    const pitch = kind === "error" ? 0.65 : kind === "confirm" ? 1.28 : kind === "tab" ? 1.12 : kind === "toggle" ? 1.18 : 1.0;
    const vol = kind === "click" || kind === "tab" ? 0.08 : 0.11;
    let s = existing;
    if (!s) {
      s = new Instance("Sound");
      s.Name = `MV_UI_${kind}`;
      s.SoundId = "rbxassetid://6895079853";
      s.Volume = vol;
      s.PlaybackSpeed = pitch;
      s.Parent = SoundService;
    }
    if (SOUND_IDS[kind] !== undefined) {
      s.Volume = vol;
      s.PlaybackSpeed = pitch;
      s.Play();
    }
  });
}

export function tweenColor(inst: GuiObject, prop: "BackgroundColor3", to: Color3) {
  TweenService.Create(inst, TWEEN_FAST, { [prop]: to }).Play();
}
