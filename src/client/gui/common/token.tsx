// The Mega Token is the one shape the whole UI is built from. Everything here is plain frames
// (a flat topped hexagon is three rotated rectangles), so it works before any image is uploaded.
// Rotated frames ignore ClipsDescendants: keep these out of scrolling lists.
import React from "@rbxts/react";
import { BG_BASE, BLUE, CLAMP, FONT_DISPLAY, WHITE } from "./theme";

const ROOT3 = math.sqrt(3);
export const hexHeight = (width: number) => (width * ROOT3) / 2;

export function Hex(props: { width: number; color: Color3; position?: UDim2; anchor?: Vector2; zindex?: number }) {
  const h = hexHeight(props.width);
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromOffset(props.width, h)} Position={props.position}
      AnchorPoint={props.anchor} ZIndex={props.zindex}>
      {[0, 60, 120].map((turn) => (
        <frame key={`h${turn}`} AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.5)}
          Size={UDim2.fromOffset(props.width / 2, h)} Rotation={turn} BackgroundColor3={props.color} BorderSizePixel={0} />
      ))}
    </frame>
  );
}

const centered = new Vector2(0.5, 0.5);
const middle = UDim2.fromScale(0.5, 0.5);

/** The token itself: slate body, three clamps on every other corner, lit ring, dark core. */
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
  const h = hexHeight(w);
  const radius = w / 2;
  const clamp = radius * 0.46;
  const thick = math.max(3, w * 0.085);
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromOffset(w, h)} Position={props.position}
      AnchorPoint={props.anchor} LayoutOrder={props.order} ZIndex={props.zindex}>
      <Hex width={w * 0.93} color={BG_BASE} anchor={centered} position={middle} />
      {[-60, 60, 180].map((corner) =>
        [-120, 120].map((side) => {
          const c = math.rad(corner);
          const along = math.rad(corner + side);
          const x = math.cos(c) * radius * 0.94 + (math.cos(along) * clamp) / 2;
          const y = math.sin(c) * radius * 0.94 + (math.sin(along) * clamp) / 2;
          return (
            <frame key={`c${corner}_${side}`} AnchorPoint={centered} Position={new UDim2(0.5, x, 0.5, y)}
              Size={UDim2.fromOffset(clamp + thick * 0.5, thick)} Rotation={corner + side} BackgroundColor3={CLAMP}
              BorderSizePixel={0} />
          );
        }),
      )}
      <Hex width={w * 0.76} color={props.accent ?? BLUE} anchor={centered} position={middle} />
      <Hex width={w * 0.65} color={props.core ?? BG_BASE} anchor={centered} position={middle} />
      <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={3}>
        {props.children}
      </frame>
    </frame>
  );
}

/** a bar with token corners on both ends */
export function LongHex(props: React.PropsWithChildren<{
  width: number;
  height: number;
  color?: Color3;
  edge?: Color3;
  position?: UDim2;
  anchor?: Vector2;
  order?: number;
}>) {
  const { width, height } = props;
  const layer = (w: number, h: number, color: Color3, key: string) => {
    const tip = (h * 2) / ROOT3;
    return (
      <frame key={key} BackgroundTransparency={1} AnchorPoint={centered} Position={middle} Size={UDim2.fromOffset(w, h)}>
        <Hex width={tip} color={color} />
        <Hex width={tip} color={color} position={UDim2.fromOffset(w - tip, 0)} />
        <frame Position={UDim2.fromOffset(tip / 2, 0)} Size={UDim2.fromOffset(w - tip, h)} BackgroundColor3={color} BorderSizePixel={0} />
      </frame>
    );
  };
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromOffset(width, height)} Position={props.position}
      AnchorPoint={props.anchor} LayoutOrder={props.order}>
      {props.edge && layer(width, height, props.edge, "edge")}
      {layer(props.edge ? width - 5 : width, props.edge ? height - 4 : height, props.color ?? BG_BASE, "fill")}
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

/** a window with its corners cut off at 45 degrees */
export function Plate(props: { color: Color3; edge: Color3; cut?: number }) {
  const c = props.cut ?? 18;
  const shape = (color: Color3, inset: number, k: number) => (
    <frame key={`p${inset}`} BackgroundTransparency={1} Position={UDim2.fromOffset(inset, inset)}
      Size={new UDim2(1, -inset * 2, 1, -inset * 2)}>
      <frame Position={UDim2.fromOffset(0, k)} Size={new UDim2(1, 0, 1, -k * 2)} BackgroundColor3={color} BorderSizePixel={0} />
      <frame Position={UDim2.fromOffset(k, 0)} Size={new UDim2(1, -k * 2, 1, 0)} BackgroundColor3={color} BorderSizePixel={0} />
      {[
        UDim2.fromOffset(k, k),
        new UDim2(1, -k, 0, k),
        new UDim2(0, k, 1, -k),
        new UDim2(1, -k, 1, -k),
      ].map((at, i) => (
        <frame key={`d${i}`} AnchorPoint={centered} Position={at} Size={UDim2.fromOffset(k * 1.414, k * 1.414)} Rotation={45}
          BackgroundColor3={color} BorderSizePixel={0} />
      ))}
    </frame>
  );
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={0}>
      {shape(props.edge, 0, c)}
      {shape(props.color, 2, c - 1)}
    </frame>
  );
}
