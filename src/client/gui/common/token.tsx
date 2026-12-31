// Everything chunky in the UI is a painted slab: a drop of ink, a slightly crooked outline and a
// fill that doesn't quite line up with it. Plain frames only, so nothing has to be uploaded.
// Rotated frames ignore ClipsDescendants: keep tilted ones out of scrolling lists.
import React from "@rbxts/react";
import { BG_BASE, BLOT, CLAMP, FONT_DISPLAY, INK, PAPER, WHITE } from "./theme";

const centered = new Vector2(0.5, 0.5);
const middle = UDim2.fromScale(0.5, 0.5);
export const hexHeight = (width: number) => math.floor(width * 0.9);

export function Slab(props: { color: Color3; edge?: Color3; tilt?: number; radius?: number }) {
  const tilt = props.tilt ?? 0.8;
  const radius = new UDim(0, props.radius ?? 9);
  const inset = props.edge ? 7 : 3;
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={0}>
      <frame Position={UDim2.fromOffset(4, 5)} Size={UDim2.fromScale(1, 1)} BackgroundColor3={INK} BackgroundTransparency={0.55}
        BorderSizePixel={0} Rotation={tilt}>
        <uicorner CornerRadius={radius} />
      </frame>
      <frame Size={UDim2.fromScale(1, 1)} BackgroundColor3={INK} BorderSizePixel={0} Rotation={tilt}>
        <uicorner CornerRadius={radius} />
      </frame>
      {props.edge && (
        <frame AnchorPoint={centered} Position={middle} Size={new UDim2(1, -6, 1, -6)} BackgroundColor3={props.edge}
          BorderSizePixel={0} Rotation={-tilt * 0.4}>
          <uicorner CornerRadius={radius} />
        </frame>
      )}
      <frame AnchorPoint={centered} Position={new UDim2(0.5, 1, 0.5, 0)} Size={new UDim2(1, -inset * 2, 1, -inset * 2)}
        BackgroundColor3={props.color} BorderSizePixel={0} Rotation={-tilt * 0.6}>
        <uicorner CornerRadius={new UDim(0, math.max(3, (props.radius ?? 9) - 3))} />
      </frame>
    </frame>
  );
}

/** a small daub of paint (pips, markers) */
export function Hex(props: { width: number; color: Color3; position?: UDim2; anchor?: Vector2; zindex?: number }) {
  return (
    <frame Size={UDim2.fromOffset(props.width, hexHeight(props.width))} Position={props.position} AnchorPoint={props.anchor}
      ZIndex={props.zindex} BackgroundColor3={props.color} BorderSizePixel={0} Rotation={props.width < 40 ? 8 : 0}>
      <uicorner CornerRadius={new UDim(0.3, 0)} />
    </frame>
  );
}

/** the currency: a blot of ink with the splashes still around it */
export function Blot(props: { size: number; position?: UDim2; anchor?: Vector2; color?: Color3; order?: number }) {
  const color = props.color ?? BLOT;
  // x, y, diameter as fractions of the icon
  const drops: [number, number, number][] = [
    [0.5, 0.54, 0.68], [0.3, 0.36, 0.34], [0.72, 0.4, 0.3], [0.62, 0.78, 0.32], [0.86, 0.14, 0.18], [0.1, 0.78, 0.15], [0.42, 0.08, 0.1],
  ];
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromOffset(props.size, props.size)} Position={props.position}
      AnchorPoint={props.anchor} LayoutOrder={props.order}>
      {drops.map(([x, y, d], i) => (
        <frame key={`d${i}`} AnchorPoint={centered} Position={UDim2.fromScale(x, y)} Size={UDim2.fromScale(d, d)}
          BackgroundColor3={color} BorderSizePixel={0}>
          <uicorner CornerRadius={new UDim(1, 0)} />
        </frame>
      ))}
      <frame Position={UDim2.fromScale(0.34, 0.36)} Size={UDim2.fromScale(0.14, 0.2)} BackgroundColor3={WHITE}
        BackgroundTransparency={0.35} BorderSizePixel={0} Rotation={30}>
        <uicorner CornerRadius={new UDim(1, 0)} />
      </frame>
    </frame>
  );
}

/** a square paint tile with a coloured brush border */
export function Token(props: React.PropsWithChildren<{
  width: number;
  accent?: Color3;
  core?: Color3;
  position?: UDim2;
  anchor?: Vector2;
  order?: number;
  zindex?: number;
}>) {
  const w = props.width;
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromOffset(w, hexHeight(w))} Position={props.position}
      AnchorPoint={props.anchor} LayoutOrder={props.order} ZIndex={props.zindex}>
      <Slab color={props.core ?? BG_BASE} edge={props.accent} tilt={w % 4 < 2 ? -2.5 : 2} radius={math.floor(w * 0.16)} />
      <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={3}>
        {props.children}
      </frame>
    </frame>
  );
}

/** a painted strip, for buttons, timers and banners */
export function LongHex(props: React.PropsWithChildren<{
  width: number;
  height: number;
  color?: Color3;
  edge?: Color3;
  tilt?: number;
  position?: UDim2;
  anchor?: Vector2;
  order?: number;
}>) {
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromOffset(props.width, props.height)} Position={props.position}
      AnchorPoint={props.anchor} LayoutOrder={props.order}>
      <Slab color={props.color ?? BG_BASE} edge={props.edge} tilt={props.tilt ?? 160 / props.width} />
      <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={3}>
        {props.children}
      </frame>
    </frame>
  );
}

// a canvas group clips and fades the rotated pieces as one picture
export function cut(ratio: number, shown: number, hidden: number, fromLeft: boolean) {
  const r = math.clamp(ratio, 0.002, 0.996);
  const [first, second] = fromLeft ? [shown, hidden] : [hidden, shown];
  const at = fromLeft ? r : 1 - r;
  return new NumberSequence([
    new NumberSequenceKeypoint(0, first),
    new NumberSequenceKeypoint(at, first),
    new NumberSequenceKeypoint(at + 0.001, second),
    new NumberSequenceKeypoint(1, second),
  ]);
}

export function HexBar(props: {
  width: number;
  height: number;
  ratio: number;
  color: Color3;
  position?: UDim2;
  anchor?: Vector2;
  label?: string;
}) {
  return (
    <LongHex width={props.width} height={props.height} position={props.position} anchor={props.anchor} edge={CLAMP}>
      <canvasgroup BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Visible={props.ratio > 0}>
        <uigradient Transparency={cut(props.ratio, 0, 1, true)} />
        <LongHex width={props.width - 8} height={props.height - 7} color={props.color}
          position={middle} anchor={centered} />
      </canvasgroup>
      {props.label !== undefined && (
        <textlabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={2} Font={FONT_DISPLAY} Text={props.label}
          TextSize={math.max(11, props.height - 11)} TextColor3={WHITE} TextStrokeTransparency={0.35} />
      )}
    </LongHex>
  );
}

/** a window: a painted board held up with two bits of tape */
export function Plate(props: { color: Color3; edge: Color3; cut?: number }) {
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={0}>
      <Slab color={props.color} edge={props.edge} tilt={0.3} radius={12} />
      {[[0.16, -5], [0.82, 4]].map(([x, turn]) => (
        <frame key={`t${turn}`} AnchorPoint={centered} Position={UDim2.fromScale(x, 0)} Size={UDim2.fromOffset(74, 20)}
          Rotation={turn} BackgroundColor3={PAPER} BackgroundTransparency={0.3} BorderSizePixel={0} />
      ))}
    </frame>
  );
}
