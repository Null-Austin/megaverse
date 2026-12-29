import { useEffect, useState } from "@rbxts/react";
import { Workspace } from "@rbxts/services";

// one number to shrink a whole panel by, so nothing moves around inside it
export function useScale(width: number, height: number, min = 0.3, max = 1) {
  const read = () => {
    const view = Workspace.CurrentCamera?.ViewportSize;
    return view ? math.clamp(math.min(view.X / width, view.Y / height), min, max) : 1;
  };
  const [scale, setScale] = useState(read);

  useEffect(() => {
    // viewport changes when a phone rotates
    const conn = Workspace.CurrentCamera?.GetPropertyChangedSignal("ViewportSize").Connect(() => setScale(read()));
    return () => conn?.Disconnect();
  }, []);

  return scale;
}
