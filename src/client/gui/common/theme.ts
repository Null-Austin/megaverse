import { SoundService, TweenService } from "@rbxts/services";

// Colors come off the Mega Token art (slate body, blue ring, white when it goes "mega")
// and off the pencil-on-ruled-paper drawings the characters started as.
export const WHITE = Color3.fromRGB(244, 247, 251);
export const PUTTY = Color3.fromRGB(196, 202, 216);
export const GREY = Color3.fromRGB(138, 146, 168);
export const MUTED = Color3.fromRGB(92, 99, 122);

export const BG_VOID = Color3.fromRGB(10, 11, 16);
export const BG_BASE = Color3.fromRGB(22, 22, 30);
export const BG_SURFACE = Color3.fromRGB(31, 34, 49);
export const BG_ELEVATED = Color3.fromRGB(44, 49, 68);
export const BG_HOVER = Color3.fromRGB(56, 63, 86);
export const CLAMP = Color3.fromRGB(62, 69, 94);
export const DARK = BG_BASE;
export const CARD = BG_SURFACE;

export const BORDER_SUBTLE = Color3.fromRGB(42, 47, 66);
export const BORDER = Color3.fromRGB(62, 70, 96);
export const BORDER_STRONG = Color3.fromRGB(90, 101, 134);

export const BLUE = Color3.fromRGB(27, 156, 214);
export const RED = Color3.fromRGB(224, 52, 60);
export const GOLD = Color3.fromRGB(255, 221, 87);
export const GREEN = Color3.fromRGB(94, 212, 120);

export const PAPER = Color3.fromRGB(232, 229, 221);
export const PENCIL = Color3.fromRGB(44, 40, 52);
export const PENCIL_SOFT = Color3.fromRGB(100, 96, 112);
export const RULE = Color3.fromRGB(128, 166, 196);
export const MARGIN = Color3.fromRGB(204, 104, 108);

export const FONT_BLACK = Enum.Font.Oswald;
export const FONT_DISPLAY = Enum.Font.Oswald;
export const FONT_BODY = Enum.Font.BuilderSansMedium;
export const FONT_BOLD = Enum.Font.BuilderSansBold;
export const FONT_HAND = Enum.Font.PatrickHand;
export const FONT_MONO = Enum.Font.RobotoMono;

export const CORNER_PANEL = new UDim(0, 4);
export const CORNER_CARD = new UDim(0, 6);
export const CORNER_CTRL = new UDim(0, 4);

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
