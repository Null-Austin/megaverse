import React from "@rbxts/react";
import { useStage } from "../components/use-scale";

/** A full screen layer you can lay out in design pixels. */
export function Stage({ children }: React.PropsWithChildren) {
  const { scale } = useStage();
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1 / scale, 1 / scale)}>
      <uiscale Scale={scale} />
      {children}
    </frame>
  );
}
