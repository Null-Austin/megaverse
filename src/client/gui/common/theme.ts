import { SoundService, TweenService } from "@rbxts/services";

// Painted sketchbook: ink outlines, cream paper, poster paint, a marker for headings.
export const WHITE = Color3.fromRGB(250, 245, 232);
export const PUTTY = Color3.fromRGB(218, 208, 192);
export const GREY = Color3.fromRGB(165, 153, 160);
export const MUTED = Color3.fromRGB(92, 99, 122);

export const BG_VOID = Color3.fromRGB(14, 11, 17);
export const BG_BASE = Color3.fromRGB(36, 30, 42);
export const BG_SURFACE = Color3.fromRGB(50, 42, 57);
export const BG_ELEVATED = Color3.fromRGB(68, 57, 76);
export const BG_HOVER = Color3.fromRGB(88, 74, 96);
export const CLAMP = Color3.fromRGB(92, 80, 100);
export const DARK = BG_BASE;
export const CARD = BG_SURFACE;

export const BORDER_SUBTLE = Color3.fromRGB(58, 49, 66);
export const BORDER = Color3.fromRGB(16, 11, 18);
export const BORDER_STRONG = Color3.fromRGB(120, 104, 128);

export const BLUE = Color3.fromRGB(62, 132, 220);
export const RED = Color3.fromRGB(214, 58, 62);
export const GOLD = Color3.fromRGB(240, 190, 58);
export const GREEN = Color3.fromRGB(108, 190, 84);

export const PAPER = Color3.fromRGB(240, 231, 209);
export const PENCIL = Color3.fromRGB(44, 40, 52);
export const PENCIL_SOFT = Color3.fromRGB(100, 96, 112);
export const RULE = Color3.fromRGB(128, 166, 196);
export const MARGIN = Color3.fromRGB(204, 104, 108);

export const FONT_BLACK = Enum.Font.PermanentMarker;
export const FONT_DISPLAY = Enum.Font.PatrickHand;
export const FONT_BODY = Enum.Font.JosefinSans;
export const FONT_BOLD = Enum.Font.PatrickHand;
export const FONT_TITLE = Enum.Font.PermanentMarker;
export const FONT_HAND = Enum.Font.PatrickHand;
export const FONT_MONO = Enum.Font.JosefinSans;

export const CORNER_PANEL = new UDim(0, 4);
export const CORNER_CARD = new UDim(0, 10);
export const CORNER_CTRL = new UDim(0, 7);

export const TWEEN_FAST = new TweenInfo(0.08, Enum.EasingStyle.Quad, Enum.EasingDirection.Out);
export const TWEEN_PANEL = new TweenInfo(0.18, Enum.EasingStyle.Quart, Enum.EasingDirection.Out);
export const TWEEN_POP = new TweenInfo(0.24, Enum.EasingStyle.Back, Enum.EasingDirection.Out);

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

// an empty string just draws a plain framed slot
export const DEFAULT_PREVIEW_IMAGE = "";

/** ink for outlines, and one paint per system so each screen reads as its own page */
export const INK = BORDER;
export const MUSTARD = Color3.fromRGB(216, 154, 36);
export const SAGE = Color3.fromRGB(104, 138, 110);
export const GRAPE = Color3.fromRGB(122, 76, 160);
export const SLIME = Color3.fromRGB(150, 224, 72);
export const BLOT = Color3.fromRGB(128, 92, 214);
