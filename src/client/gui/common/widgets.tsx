import React, { useEffect, useRef } from "@rbxts/react";
import { TweenService } from "@rbxts/services";
import { BORDER, CARD, CORNER_CTRL, FONT_DISPLAY, FONT_MONO, WHITE } from "./theme";

interface LabelProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  textSize?: number;
  color?: Color3;
  order?: number;
  center?: boolean;
  mono?: boolean;
  zindex?: number;
}

export function Label(props: LabelProps) {
  return (
    <textlabel
      BackgroundTransparency={1}
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      Font={props.mono ? FONT_MONO : FONT_DISPLAY}
      Text={props.text}
      TextSize={props.textSize ?? 13}
      TextColor3={props.color ?? WHITE}
      TextWrapped={true}
      ZIndex={props.zindex}
      TextXAlignment={props.center ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left}
    />
  );
}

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
  onClick: () => void;
}

// Distinct detent press — quick hardware click instead of floaty uniform scaling
function detent(button: TextButton, to: number) {
  let scale = button.FindFirstChild("Detent") as UIScale | undefined;
  if (!scale) {
    scale = new Instance("UIScale");
    scale.Name = "Detent";
    scale.Parent = button;
  }
  TweenService.Create(scale, new TweenInfo(0.06, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Scale: to }).Play();
}

export function Button(props: ButtonProps) {
  return (
    <textbutton
      Size={props.size}
      Position={props.position}
      AnchorPoint={props.anchor}
      LayoutOrder={props.order}
      BorderSizePixel={0}
      BackgroundColor3={props.color ?? CARD}
      Font={props.mono ? FONT_MONO : FONT_DISPLAY}
      TextSize={props.textSize ?? 13}
      TextColor3={props.textColor ?? WHITE}
      Text={props.text}
      TextWrapped={true}
      AutoButtonColor={false}
      Event={{
        Activated: props.onClick,
        MouseEnter: (b: TextButton) => detent(b, 1.02),
        MouseLeave: (b: TextButton) => detent(b, 1),
        MouseButton1Down: (b: TextButton) => detent(b, 0.96),
        MouseButton1Up: (b: TextButton) => detent(b, 1.02),
      }}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke
        Color={props.borderColor ?? BORDER}
        Thickness={1}
        ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
      />
    </textbutton>
  );
}

export function PopIn({ scale }: { scale: number }) {
  const ref = useRef<UIScale>();

  useEffect(() => {
    const ui = ref.current;
    if (!ui) return;
    ui.Scale = scale * 0.93;
    TweenService.Create(ui, new TweenInfo(0.16, Enum.EasingStyle.Quart, Enum.EasingDirection.Out), { Scale: scale }).Play();
  }, [scale]);

  return <uiscale ref={ref} />;
}
