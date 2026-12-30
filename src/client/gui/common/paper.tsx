import React from "@rbxts/react";
import { art, PORTRAITS } from "./art";
import { FONT_HAND, MARGIN, PAPER, PENCIL, RULE } from "./theme";

/** a scrap of ruled notebook paper */
export function Paper(props: React.PropsWithChildren<{
  size: UDim2;
  lines: number;
  gap?: number;
  margin?: number;
  position?: UDim2;
  anchor?: Vector2;
  order?: number;
}>) {
  const gap = props.gap ?? 18;
  return (
    <frame Size={props.size} Position={props.position} AnchorPoint={props.anchor} LayoutOrder={props.order}
      BackgroundColor3={PAPER} BorderSizePixel={0} ClipsDescendants={true}>
      <uicorner CornerRadius={new UDim(0, 3)} />
      {new Array<number>(props.lines, 0).map((_, i) => (
        <frame key={`r${i}`} Position={UDim2.fromOffset(0, (i + 1) * gap)} Size={new UDim2(1, 0, 0, 1)}
          BackgroundColor3={RULE} BackgroundTransparency={0.45} BorderSizePixel={0} />
      ))}
      {props.margin !== undefined && (
        <frame Position={UDim2.fromOffset(props.margin, 0)} Size={new UDim2(0, 1, 1, 0)} BackgroundColor3={MARGIN}
          BorderSizePixel={0} />
      )}
      {props.children}
    </frame>
  );
}

/** the character's pencil drawing, or their initial until somebody draws them */
export function Portrait(props: { id: string; size: number; position?: UDim2; anchor?: Vector2; order?: number }) {
  const image = art(PORTRAITS, props.id);
  return (
    <Paper size={UDim2.fromOffset(props.size, props.size)} position={props.position} anchor={props.anchor}
      order={props.order} lines={math.floor(props.size / 12)} gap={12}>
      {image !== undefined ? (
        <imagelabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Image={image} ScaleType={Enum.ScaleType.Fit} />
      ) : (
        <textlabel BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Font={FONT_HAND} Text={props.id.sub(1, 1)}
          TextSize={props.size * 0.7} TextColor3={PENCIL} />
      )}
    </Paper>
  );
}
