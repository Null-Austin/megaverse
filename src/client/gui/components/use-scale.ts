import { useEffect, useState } from "@rbxts/react";
import { GuiService, UserInputService, Workspace } from "@rbxts/services";

// Everything is drawn for a 1280x720 screen and scaled once, by one number,
// so the pieces never drift apart from each other.
function read() {
  const view = Workspace.CurrentCamera?.ViewportSize ?? new Vector2(1280, 720);
  const touch = UserInputService.TouchEnabled;
  // phones get a floor so buttons stay big enough for thumbs
  const scale = math.clamp(math.min(view.X / 1280, view.Y / 720), touch ? 0.68 : 0.62, 2);
  const [inset] = GuiService.GetGuiInset();
  return { scale, width: view.X / scale, height: view.Y / scale, top: inset.Y / scale, touch };
}

export function useStage() {
  const [stage, setStage] = useState(read);
  useEffect(() => {
    const conn = Workspace.CurrentCamera?.GetPropertyChangedSignal("ViewportSize").Connect(() => setStage(read()));
    setStage(read());
    return () => conn?.Disconnect();
  }, []);
  return stage;
}

/** how much a window of this design size has to shrink (on top of the stage) to fit */
export function useFit(width: number, height: number) {
  const stage = useStage();
  return math.min(1, (stage.width - 24) / width, (stage.height - 24) / height);
}

// for the staff windows: same stage scale, shrunk further if the window would not fit
export function useScale(width: number, height: number, min = 0.3, max = 2) {
  const stage = useStage();
  const fit = math.min(stage.width / width, stage.height / height);
  return math.clamp(stage.scale * math.min(1, fit), min, math.max(max, stage.scale));
}
