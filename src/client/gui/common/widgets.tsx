import React, { useEffect, useRef } from "@rbxts/react";
import { TweenService } from "@rbxts/services";
import {
  BG_BASE,
  BG_ELEVATED,
  BG_HOVER,
  BG_SURFACE,
  BG_VOID,
  BLUE,
  BORDER,
  BORDER_SUBTLE,
  CORNER_CARD,
  CORNER_CTRL,
  CORNER_PANEL,
  FONT_BODY,
  FONT_DISPLAY,
  FONT_MONO,
  GREY,
  playUiSound,
  PUTTY,
  TWEEN_FAST,
  TWEEN_PANEL,
  WHITE,
} from "./theme";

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
  const font = props.mono ? FONT_MONO : props.body ? FONT_BODY : FONT_DISPLAY;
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
// Button (crisp detent + subtle hover tint + optional left accent pip)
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
  const baseColor = props.color ?? BG_SURFACE;
  const hoverColor = props.color ? props.color : BG_HOVER;

  return (
    <textbutton
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      BorderSizePixel={0}
      BackgroundColor3={baseColor}
      Font={props.mono ? FONT_MONO : FONT_DISPLAY}
      TextSize={props.textSize ?? 12}
      TextColor3={props.textColor ?? WHITE}
      Text={props.text}
      TextWrapped={true}
      AutoButtonColor={false}
      Event={{
        Activated: () => {
          if (!props.silent) playUiSound("click");
          props.onClick();
        },
        MouseEnter: (b: TextButton) => {
          detent(b, 1.015);
          if (!props.color) TweenService.Create(b, TWEEN_FAST, { BackgroundColor3: hoverColor }).Play();
        },
        MouseLeave: (b: TextButton) => {
          detent(b, 1);
          if (!props.color) TweenService.Create(b, TWEEN_FAST, { BackgroundColor3: baseColor }).Play();
        },
        MouseButton1Down: (b: TextButton) => detent(b, 0.965),
        MouseButton1Up: (b: TextButton) => detent(b, 1.015),
      }}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke
        Color={props.borderColor ?? BORDER}
        Thickness={1}
        ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
      />
      {props.accentBar && (
        <frame
          Size={new UDim2(0, 2, 1, -6)}
          Position={UDim2.fromOffset(0, 3)}
          BackgroundColor3={props.accentBar}
          BorderSizePixel={0}
        />
      )}
    </textbutton>
  );
}

// ---------------------------------------------------------------------------
// PopIn (crisp hardware scale entrance)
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
// Panel (consistent bordered container with optional accent strip)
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
      <uistroke
        Color={props.borderColor ?? BORDER}
        Thickness={1}
        ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
      />
      {props.accentTop && (
        <frame Size={new UDim2(1, 0, 0, 2)} BackgroundColor3={props.accentTop} BorderSizePixel={0} />
      )}
      {props.accentLeft && (
        <frame Size={new UDim2(0, 2, 1, 0)} BackgroundColor3={props.accentLeft} BorderSizePixel={0} />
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
// Divider (1px subtle horizontal hairline)
// ---------------------------------------------------------------------------
export function Divider({ order, color }: { order?: number; color?: Color3 }) {
  return (
    <frame
      LayoutOrder={order}
      Size={new UDim2(1, 0, 0, 1)}
      BackgroundColor3={color ?? BORDER_SUBTLE}
      BorderSizePixel={0}
    />
  );
}

// ---------------------------------------------------------------------------
// Badge (compact uppercase pill for status, role, slot counts)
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
      <uistroke Color={color} Thickness={1} Transparency={0.45} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <textlabel
        Size={UDim2.fromScale(1, 1)}
        BackgroundTransparency={1}
        Font={FONT_MONO}
        Text={text}
        TextSize={9}
        TextColor3={color}
      />
    </frame>
  );
}

// ---------------------------------------------------------------------------
// Keycap (crisp key glyph badge)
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
      <textlabel
        Size={UDim2.fromScale(1, 1)}
        BackgroundTransparency={1}
        Font={FONT_MONO}
        Text={glyph}
        TextSize={10}
        TextColor3={color}
      />
    </frame>
  );
}

// ---------------------------------------------------------------------------
// TabBar (underlined horizontal tab strip with animated accent indicator)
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
  tabWidth = 112,
}: {
  tabs: TabItem<T>[];
  current: T;
  onSelect: (id: T) => void;
  order?: number;
  tabWidth?: number;
}) {
  return (
    <frame LayoutOrder={order} Size={new UDim2(1, 0, 0, 30)} BackgroundTransparency={1}>
      <frame
        AnchorPoint={new Vector2(0, 1)}
        Position={UDim2.fromScale(0, 1)}
        Size={new UDim2(1, 0, 0, 1)}
        BackgroundColor3={BORDER_SUBTLE}
        BorderSizePixel={0}
      />
      <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
        <uilistlayout
          FillDirection={Enum.FillDirection.Horizontal}
          Padding={new UDim(0, 4)}
          SortOrder={Enum.SortOrder.LayoutOrder}
        />
        {tabs.map((tab, i) => {
          const active = tab.id === current;
          const accent = tab.accent ?? BLUE;
          return (
            <textbutton
              key={tab.id}
              LayoutOrder={i}
              Size={UDim2.fromOffset(tabWidth, 30)}
              BackgroundColor3={active ? BG_ELEVATED : BG_BASE}
              BackgroundTransparency={active ? 0 : 0.4}
              BorderSizePixel={0}
              Text={tab.label}
              Font={FONT_DISPLAY}
              TextSize={12}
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
// ToggleSwitch (Valley Prison-inspired crisp sliding pill toggle)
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
// SliderBar (stepped control with progress fill and % readout)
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
      <Label
        text={`${math.round(value * 100)}%`}
        position={UDim2.fromOffset(148, 0)}
        size={UDim2.fromOffset(34, 26)}
        textSize={10}
        color={PUTTY}
        mono
        center
      />
      <Button text="+" size={UDim2.fromOffset(26, 26)} position={UDim2.fromOffset(184, 0)} color={BG_BASE} onClick={() => onStep(0.1)} />
    </frame>
  );
}

// ---------------------------------------------------------------------------
// TextInput (consistent dark bordered input)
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
// ScrollList (clean thin scrollbar wrapper)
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

// ---------------------------------------------------------------------------
// ModalShell (unified window chrome with optional scrim + header + close)
// ---------------------------------------------------------------------------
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
  return (
    <>
      {props.scrim && (
        <frame
          Size={UDim2.fromScale(1, 1)}
          BackgroundColor3={BG_VOID}
          BackgroundTransparency={0.55}
          BorderSizePixel={0}
          Active={true}
        />
      )}
      <frame
        AnchorPoint={new Vector2(0.5, 0.5)}
        Position={props.position ?? UDim2.fromScale(0.5, 0.52)}
        Size={props.size}
        BackgroundColor3={BG_BASE}
        BackgroundTransparency={0.03}
        BorderSizePixel={0}
        Active={true}
      >
        <PopIn scale={props.scale} />
        <uicorner CornerRadius={CORNER_PANEL} />
        <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />

        {/* Window header bar */}
        <frame Size={new UDim2(1, 0, 0, 36)} BackgroundColor3={BG_SURFACE} BorderSizePixel={0}>
          <uicorner CornerRadius={CORNER_PANEL} />
          <frame
            AnchorPoint={new Vector2(0, 1)}
            Position={UDim2.fromScale(0, 1)}
            Size={new UDim2(1, 0, 0, 1)}
            BackgroundColor3={BORDER_SUBTLE}
            BorderSizePixel={0}
          />
          {props.accent && (
            <frame Size={new UDim2(0, 3, 1, 0)} BackgroundColor3={props.accent} BorderSizePixel={0} />
          )}
          <Label
            text={props.title}
            size={new UDim2(0, 220, 1, 0)}
            position={UDim2.fromOffset(14, 0)}
            textSize={13}
            mono
          />
          {props.subtitle !== undefined && (
            <Label
              text={props.subtitle}
              size={new UDim2(0, 200, 1, 0)}
              position={UDim2.fromOffset(140, 0)}
              textSize={10}
              color={GREY}
              mono
            />
          )}
          {props.rightSlot}
          <Button
            text="X"
            size={UDim2.fromOffset(24, 24)}
            anchor={new Vector2(1, 0.5)}
            position={new UDim2(1, -8, 0.5, 0)}
            color={BG_ELEVATED}
            textSize={11}
            mono
            onClick={props.onClose}
          />
        </frame>

        {/* Window body */}
        <frame
          BackgroundTransparency={1}
          Position={UDim2.fromOffset(12, 46)}
          Size={new UDim2(1, -24, 1, -58)}
        >
          {props.children}
        </frame>
      </frame>
    </>
  );
}
