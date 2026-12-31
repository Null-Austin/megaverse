import React, { useEffect, useRef } from "@rbxts/react";
import { TweenService } from "@rbxts/services";
import {
  BG_BASE,
  BG_ELEVATED,
  BG_SURFACE,
  BG_VOID,
  BLUE,
  BORDER,
  BORDER_SUBTLE,
  CORNER_CARD,
  CORNER_CTRL,
  CORNER_PANEL,
  FONT_BOLD,
  FONT_BODY,
  FONT_DISPLAY,
  FONT_MONO,
  FONT_TITLE,
  GREY,
  INK,
  playUiSound,
  PUTTY,
  TWEEN_FAST,
  TWEEN_PANEL,
  WHITE,
} from "./theme";
import { Blot, Plate } from "./token";

export function Sheen(_props: { top?: number; bottom?: number }) {
  return <></>;
}

export function CornerTicks(_props: { color?: Color3; size?: number; thickness?: number }) {
  return <></>;
}

export function PreviewImage({ image, size, position, anchor, accent = BLUE }: {
  image?: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  accent?: Color3;
  overlayText?: string;
}) {
  return (
    <frame Size={size} Position={position} AnchorPoint={anchor} BackgroundColor3={BG_VOID} BorderSizePixel={0}>
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={accent} Thickness={2} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      {image !== undefined && image !== "" && (
        <imagelabel Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} Image={image} ScaleType={Enum.ScaleType.Crop} />
      )}
    </frame>
  );
}

// ---------------------------------------------------------------------------
// Label
// ---------------------------------------------------------------------------
interface LabelProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  textSize?: number;
  color?: Color3;
  order?: number;
  center?: boolean;
  right?: boolean;
  mono?: boolean;
  body?: boolean;
  zindex?: number;
}

export function Label(props: LabelProps) {
  const font = props.mono ? FONT_BOLD : props.body ? FONT_BODY : FONT_DISPLAY;
  const align = props.center
    ? Enum.TextXAlignment.Center
    : props.right
      ? Enum.TextXAlignment.Right
      : Enum.TextXAlignment.Left;

  return (
    <textlabel
      BackgroundTransparency={1}
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      Font={font}
      Text={props.text}
      TextSize={props.textSize ?? 13}
      TextColor3={props.color ?? WHITE}
      TextWrapped={true}
      ZIndex={props.zindex}
      TextXAlignment={align}
    />
  );
}

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------
interface ButtonProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  color?: Color3;
  borderColor?: Color3;
  textColor?: Color3;
  textSize?: number;
  mono?: boolean;
  order?: number;
  accentBar?: Color3;
  silent?: boolean;
  onClick: () => void;
}

function detent(button: TextButton, to: number) {
  let scale = button.FindFirstChild("Detent") as UIScale | undefined;
  if (!scale) {
    scale = new Instance("UIScale");
    scale.Name = "Detent";
    scale.Parent = button;
  }
  TweenService.Create(scale, TWEEN_FAST, { Scale: to }).Play();
}

export function Button(props: ButtonProps) {
  const color = props.color ?? BG_ELEVATED;
  return (
    <textbutton
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      BackgroundTransparency={1}
      Text=""
      AutoButtonColor={false}
      Event={{
        Activated: () => {
          if (!props.silent) playUiSound("click");
          props.onClick();
        },
        MouseEnter: (b: TextButton) => detent(b, 1.05),
        MouseLeave: (b: TextButton) => detent(b, 1),
        MouseButton1Down: (b: TextButton) => detent(b, 0.95),
        MouseButton1Up: (b: TextButton) => detent(b, 1.05),
      }}
    >
      {/* no rotation here: buttons live in scrolling lists */}
      <frame Position={UDim2.fromOffset(3, 3)} Size={UDim2.fromScale(1, 1)} BackgroundColor3={INK} BorderSizePixel={0}>
        <uicorner CornerRadius={CORNER_CTRL} />
      </frame>
      <frame Size={UDim2.fromScale(1, 1)} BackgroundColor3={color} BorderSizePixel={0}>
        <uicorner CornerRadius={CORNER_CTRL} />
        <uistroke Color={props.borderColor ?? INK} Thickness={2} />
        {props.accentBar && (
          <frame Size={new UDim2(0, 4, 1, -4)} Position={UDim2.fromOffset(2, 2)} BackgroundColor3={props.accentBar} BorderSizePixel={0} />
        )}
        <textlabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Font={FONT_DISPLAY} Text={props.text}
          TextSize={(props.textSize ?? 12) + 4} TextColor3={props.textColor ?? WHITE} TextStrokeColor3={INK}
          TextStrokeTransparency={0.6} TextWrapped={true} />
      </frame>
    </textbutton>
  );
}

// ---------------------------------------------------------------------------
// PopIn
// ---------------------------------------------------------------------------
export function PopIn({ scale }: { scale: number }) {
  const ref = useRef<UIScale>();
  useEffect(() => {
    const ui = ref.current;
    if (!ui) return;
    ui.Scale = scale * 0.94;
    TweenService.Create(ui, TWEEN_PANEL, { Scale: scale }).Play();
  }, [scale]);
  return <uiscale ref={ref} />;
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------
export function Panel(
  props: React.PropsWithChildren<{
    size: UDim2;
    position?: UDim2;
    anchor?: Vector2;
    order?: number;
    elevated?: boolean;
    borderColor?: Color3;
    accentTop?: Color3;
    accentLeft?: Color3;
    padding?: number;
  }>,
) {
  return (
    <frame
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      BackgroundColor3={props.elevated ? BG_ELEVATED : BG_SURFACE}
      BorderSizePixel={0}
    >
      <uicorner CornerRadius={CORNER_CARD} />
      <uistroke Color={props.borderColor ?? BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <Sheen />
      {props.accentTop && (
        <frame Size={new UDim2(1, 0, 0, 2)} BackgroundColor3={props.accentTop} BorderSizePixel={0} />
      )}
      {props.accentLeft && (
        <frame Size={new UDim2(0, 3, 1, 0)} BackgroundColor3={props.accentLeft} BorderSizePixel={0} />
      )}
      {props.padding !== undefined && (
        <uipadding
          PaddingTop={new UDim(0, props.padding)}
          PaddingBottom={new UDim(0, props.padding)}
          PaddingLeft={new UDim(0, props.padding)}
          PaddingRight={new UDim(0, props.padding)}
        />
      )}
      {props.children}
    </frame>
  );
}

// ---------------------------------------------------------------------------
// Divider
// ---------------------------------------------------------------------------
export function Divider({ order, color }: { order?: number; color?: Color3 }) {
  return <frame LayoutOrder={order} Size={new UDim2(1, 0, 0, 1)} BackgroundColor3={color ?? BORDER_SUBTLE} BorderSizePixel={0} />;
}

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------
export function Badge({
  text,
  color = GREY,
  bg = BG_BASE,
  position,
  anchor,
  size,
  order,
}: {
  text: string;
  color?: Color3;
  bg?: Color3;
  position?: UDim2;
  anchor?: Vector2;
  size?: UDim2;
  order?: number;
}) {
  return (
    <frame
      LayoutOrder={order}
      Position={position}
      AnchorPoint={anchor}
      Size={size ?? UDim2.fromOffset(math.max(44, text.size() * 7 + 12), 18)}
      BackgroundColor3={bg}
      BorderSizePixel={0}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={color} Thickness={1} Transparency={0.4} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <textlabel Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} Font={FONT_MONO} Text={text} TextSize={9} TextColor3={color} />
    </frame>
  );
}

// ---------------------------------------------------------------------------
// Keycap
// ---------------------------------------------------------------------------
export function Keycap({ glyph, color = PUTTY, position, anchor }: { glyph: string; color?: Color3; position?: UDim2; anchor?: Vector2 }) {
  return (
    <frame
      Position={position}
      AnchorPoint={anchor}
      Size={UDim2.fromOffset(math.max(20, glyph.size() * 7 + 10), 18)}
      BackgroundColor3={BG_ELEVATED}
      BorderSizePixel={0}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <textlabel Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} Font={FONT_MONO} Text={glyph} TextSize={10} TextColor3={color} />
    </frame>
  );
}

// ---------------------------------------------------------------------------
// TabBar
// ---------------------------------------------------------------------------
export interface TabItem<T extends string> {
  id: T;
  label: string;
  accent?: Color3;
}

export function TabBar<T extends string>({
  tabs,
  current,
  onSelect,
  order,
  tabWidth = 114,
}: {
  tabs: TabItem<T>[];
  current: T;
  onSelect: (id: T) => void;
  order?: number;
  tabWidth?: number;
}) {
  return (
    <frame LayoutOrder={order} Size={new UDim2(1, 0, 0, 32)} BackgroundTransparency={1}>
      <frame
        AnchorPoint={new Vector2(0, 1)}
        Position={UDim2.fromScale(0, 1)}
        Size={new UDim2(1, 0, 0, 1)}
        BackgroundColor3={BORDER_SUBTLE}
        BorderSizePixel={0}
      />
      <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {tabs.map((tab, i) => {
          const active = tab.id === current;
          const accent = tab.accent ?? BLUE;
          return (
            <textbutton
              key={tab.id}
              LayoutOrder={i}
              Size={UDim2.fromOffset(tabWidth, 32)}
              BackgroundColor3={active ? BG_ELEVATED : BG_BASE}
              BackgroundTransparency={active ? 0 : 0.45}
              BorderSizePixel={0}
              Text={tab.label.upper()}
              Font={FONT_DISPLAY}
              TextSize={11}
              TextColor3={active ? WHITE : GREY}
              AutoButtonColor={false}
              Event={{
                Activated: () => {
                  if (!active) playUiSound("tab");
                  onSelect(tab.id);
                },
              }}
            >
              <uicorner CornerRadius={CORNER_CTRL} />
              {active && <Sheen top={0.9} bottom={0.2} />}
              {active && (
                <frame
                  AnchorPoint={new Vector2(0, 1)}
                  Position={UDim2.fromScale(0, 1)}
                  Size={new UDim2(1, 0, 0, 2)}
                  BackgroundColor3={accent}
                  BorderSizePixel={0}
                />
              )}
            </textbutton>
          );
        })}
      </frame>
    </frame>
  );
}

// ---------------------------------------------------------------------------
// ToggleSwitch
// ---------------------------------------------------------------------------
export function ToggleSwitch({
  on,
  accent = BLUE,
  position,
  anchor,
  onToggle,
}: {
  on: boolean;
  accent?: Color3;
  position?: UDim2;
  anchor?: Vector2;
  onToggle: () => void;
}) {
  const knobRef = useRef<Frame>();
  useEffect(() => {
    const knob = knobRef.current;
    if (!knob) return;
    TweenService.Create(knob, TWEEN_FAST, {
      Position: on ? UDim2.fromOffset(24, 3) : UDim2.fromOffset(3, 3),
    }).Play();
  }, [on]);

  return (
    <textbutton
      Position={position}
      AnchorPoint={anchor}
      Size={UDim2.fromOffset(44, 22)}
      BackgroundColor3={on ? accent : BG_BASE}
      BorderSizePixel={0}
      Text=""
      AutoButtonColor={false}
      Event={{
        Activated: () => {
          playUiSound("toggle");
          onToggle();
        },
      }}
    >
      <uicorner CornerRadius={new UDim(1, 0)} />
      <uistroke Color={on ? accent : BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <frame
        ref={knobRef}
        Position={on ? UDim2.fromOffset(24, 3) : UDim2.fromOffset(3, 3)}
        Size={UDim2.fromOffset(16, 16)}
        BackgroundColor3={WHITE}
        BorderSizePixel={0}
      >
        <uicorner CornerRadius={new UDim(1, 0)} />
      </frame>
    </textbutton>
  );
}

// ---------------------------------------------------------------------------
// SliderBar
// ---------------------------------------------------------------------------
export function SliderBar({
  value,
  accent = BLUE,
  position,
  anchor,
  onStep,
}: {
  value: number;
  accent?: Color3;
  position?: UDim2;
  anchor?: Vector2;
  onStep: (delta: number) => void;
}) {
  return (
    <frame Position={position} AnchorPoint={anchor} Size={UDim2.fromOffset(210, 26)} BackgroundTransparency={1}>
      <Button text="-" size={UDim2.fromOffset(26, 26)} color={BG_BASE} onClick={() => onStep(-0.1)} />
      <frame Position={UDim2.fromOffset(34, 9)} Size={UDim2.fromOffset(112, 8)} BackgroundColor3={BG_BASE} BorderSizePixel={0}>
        <uicorner CornerRadius={CORNER_CTRL} />
        <uistroke Color={BORDER_SUBTLE} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
        <frame Size={UDim2.fromScale(math.clamp(value, 0, 1), 1)} BackgroundColor3={accent} BorderSizePixel={0}>
          <uicorner CornerRadius={CORNER_CTRL} />
        </frame>
      </frame>
      <Label text={`${math.round(value * 100)}%`} position={UDim2.fromOffset(148, 0)} size={UDim2.fromOffset(34, 26)} textSize={10} color={PUTTY} mono center />
      <Button text="+" size={UDim2.fromOffset(26, 26)} position={UDim2.fromOffset(184, 0)} color={BG_BASE} onClick={() => onStep(0.1)} />
    </frame>
  );
}

// ---------------------------------------------------------------------------
// TextInput
// ---------------------------------------------------------------------------
export function TextInput({
  value,
  placeholder,
  size,
  order,
  multiLine = false,
  maxChars = 240,
  onChange,
}: {
  value: string;
  placeholder: string;
  size: UDim2;
  order?: number;
  multiLine?: boolean;
  maxChars?: number;
  onChange: (next: string) => void;
}) {
  return (
    <textbox
      LayoutOrder={order}
      Size={size}
      BackgroundColor3={BG_SURFACE}
      BorderSizePixel={0}
      Text={value}
      PlaceholderText={placeholder}
      PlaceholderColor3={GREY}
      TextColor3={WHITE}
      TextSize={13}
      Font={FONT_BODY}
      TextWrapped={multiLine}
      MultiLine={multiLine}
      TextXAlignment={Enum.TextXAlignment.Left}
      TextYAlignment={multiLine ? Enum.TextYAlignment.Top : Enum.TextYAlignment.Center}
      ClearTextOnFocus={false}
      Change={{ Text: (b) => b.Text !== value && onChange(b.Text.sub(1, maxChars)) }}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <uipadding
        PaddingTop={new UDim(0, multiLine ? 8 : 0)}
        PaddingBottom={new UDim(0, multiLine ? 8 : 0)}
        PaddingLeft={new UDim(0, 10)}
        PaddingRight={new UDim(0, 10)}
      />
    </textbox>
  );
}

// ---------------------------------------------------------------------------
// ScrollList
// ---------------------------------------------------------------------------
export function ScrollList({
  position,
  size,
  children,
}: React.PropsWithChildren<{ position?: UDim2; size: UDim2 }>) {
  return (
    <scrollingframe
      Position={position}
      Size={size}
      BackgroundTransparency={1}
      BorderSizePixel={0}
      ScrollBarThickness={3}
      ScrollBarImageColor3={BORDER}
      CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}
    >
      {children}
    </scrollingframe>
  );
}

export function ModalShell(
  props: React.PropsWithChildren<{
    title: string;
    subtitle?: string;
    rightSlot?: React.ReactNode;
    size: UDim2;
    position?: UDim2;
    scale: number;
    accent?: Color3;
    scrim?: boolean;
    onClose: () => void;
  }>,
) {
  const accent = props.accent ?? BLUE;
  return (
    <>
      {props.scrim && (
        <frame Size={UDim2.fromScale(1, 1)} BackgroundColor3={BG_VOID} BackgroundTransparency={0.48} BorderSizePixel={0} Active={true} />
      )}
      <frame AnchorPoint={new Vector2(0.5, 0.5)} Position={props.position ?? UDim2.fromScale(0.5, 0.52)} Size={props.size}
        BackgroundTransparency={1} Active={true}>
        <PopIn scale={props.scale} />
        <Plate color={BG_BASE} edge={accent} />
        <frame Position={UDim2.fromOffset(50, 6)} Size={new UDim2(1, -64, 0, 36)} BackgroundTransparency={1}>
          <textlabel BackgroundTransparency={1} Size={new UDim2(0, 260, 1, 0)} Font={FONT_TITLE} Text={props.title}
            TextSize={26} TextColor3={WHITE} TextXAlignment={Enum.TextXAlignment.Left} />
          {props.subtitle !== undefined && (
            <Label text={props.subtitle} size={new UDim2(0, 200, 1, 0)} position={UDim2.fromOffset(200, 0)} textSize={12} color={GREY} body />
          )}
          {props.rightSlot}
          <Button text="X" size={UDim2.fromOffset(30, 28)} anchor={new Vector2(1, 0.5)} position={new UDim2(1, 0, 0.5, 0)}
            color={BG_ELEVATED} textSize={12} onClick={props.onClose} />
        </frame>
        <frame Position={UDim2.fromOffset(14, 44)} Size={new UDim2(1, -28, 0, 2)} BackgroundColor3={accent} BorderSizePixel={0} />
        <Blot size={52} color={accent} position={UDim2.fromOffset(-18, -20)} />
        <frame BackgroundTransparency={1} Position={UDim2.fromOffset(14, 52)} Size={new UDim2(1, -28, 1, -66)}>
          {props.children}
        </frame>
      </frame>
    </>
  );
}
