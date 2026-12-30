/**
 * TopbarPlus integration helper (`@rbxts/topbar-plus`).
 * Keeps Roblox's native topbar lane clean with zero IgnoreGuiInset collisions.
 */

export interface TopbarButtonHandle {
  destroy: () => void;
  setLabel: (label: string) => void;
}

export function createTopbarButton(
  label: string,
  align: "Left" | "Right",
  onToggle: (selected: boolean) => void,
): TopbarButtonHandle | undefined {
  const [ok, IconModule] = pcall(() => require(game.GetService("ReplicatedStorage").FindFirstChild("rbxts_include")?.FindFirstChild("node_modules")?.FindFirstChild("@rbxts")?.FindFirstChild("topbar-plus") as ModuleScript));
  if (!ok || !typeIs(IconModule, "table")) return undefined;

  const ctor = IconModule as { new?: () => Record<string, (...args: unknown[]) => unknown> };
  if (!ctor.new) return undefined;

  const [made, icon] = pcall(() => {
    const inst = ctor.new!();
    if (typeIs(inst.setLabel, "function")) inst.setLabel(label);
    if (typeIs(inst.align, "function")) inst.align(align);
    if (typeIs(inst.bindEvent, "function")) {
      inst.bindEvent("selected", () => onToggle(true));
      inst.bindEvent("deselected", () => onToggle(false));
    }
    return inst;
  });

  if (!made) return undefined;
  return {
    destroy: () => {
      pcall(() => {
        if (typeIs(icon.destroy, "function")) icon.destroy();
      });
    },
    setLabel: (text: string) => {
      pcall(() => {
        if (typeIs(icon.setLabel, "function")) icon.setLabel(text);
      });
    },
  };
}
