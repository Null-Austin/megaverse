import React, { useEffect, useRef } from "@rbxts/react";
import { TweenService } from "@rbxts/services";
import { CARD, WHITE } from "./theme";

interface LabelProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  textSize?: number;
  color?: Color3;
  order?: number;
  center?: boolean;
  zindex?: number;
}

export function Label(props: LabelProps) {
  return (
    <textlabel BackgroundTransparency={1} Size={props.size} Position={props.position} AnchorPoint={props.anchor} LayoutOrder={props.order}
      Font={Enum.Font.GothamBold} Text={props.text} TextSize={props.textSize ?? 14} TextColor3={props.color ?? WHITE} TextWrapped={true}
      ZIndex={props.zindex} TextXAlignment={props.center ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left} />
  );
}

interface ButtonProps {
  text: string;
  size: UDim2;
  position?: UDim2;
  anchor?: Vector2;
  color?: Color3;
  textColor?: Color3;
  textSize?: number;
  order?: number;
  onClick: () => void;
}

function squish(button: TextButton, to: number) {
  let scale = button.FindFirstChild("Squish") as UIScale | undefined;
  if (!scale) {
    scale = new Instance("UIScale");
    scale.Name = "Squish";
    scale.Parent = button;
  }
  TweenService.Create(scale, new TweenInfo(0.09), { Scale: to }).Play();
}

export function Button(props: ButtonProps) {
  return (
    <textbutton Size={props.size} Position={props.position} AnchorPoint={props.anchor} LayoutOrder={props.order} BorderSizePixel={0}
      BackgroundColor3={props.color ?? CARD} Font={Enum.Font.GothamBold} TextSize={props.textSize ?? 14}
      TextColor3={props.textColor ?? WHITE} Text={props.text} TextWrapped={true}
      Event={{
        Activated: props.onClick,
        MouseEnter: (b: TextButton) => squish(b, 1.04),
        MouseLeave: (b: TextButton) => squish(b, 1),
        MouseButton1Down: (b: TextButton) => squish(b, 0.94),
        MouseButton1Up: (b: TextButton) => squish(b, 1),
      }}>
      <uicorner CornerRadius={new UDim(0, 6)} />
    </textbutton>
  );
}

// a uiscale that bounces in when it first shows up
export function PopIn({ scale }: { scale: number }) {
  const ref = useRef<UIScale>();

  useEffect(() => {
    const ui = ref.current;
    if (!ui) return;
    ui.Scale = scale * 0.85;
    TweenService.Create(ui, new TweenInfo(0.22, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale: scale }).Play();
  }, [scale]);

  return <uiscale ref={ref} />;
}
