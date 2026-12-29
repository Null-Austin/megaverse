import React, { useEffect, useState } from "@rbxts/react";
import { Players, RunService, Workspace } from "@rbxts/services";
import { getMatch } from "shared/game/net";
import { BLUE, DARK, GOLD, GREY, RED } from "../common/theme";
import { Button, Label, PopIn } from "../common/widgets";
import { useScale } from "../components/use-scale";
import { InventoryPage, ShopPage } from "./cosmetics";
import { SettingsPage } from "./settings";

const player = Players.LocalPlayer;
const match = getMatch();

type Page = "inventory" | "shop" | "settings";

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;

// am I the one with the most
function upNext() {
  const mine = attr("Malice", 1);
  const others = Players.GetPlayers().filter((p) => p !== player);
  return others.size() > 0 && others.every((p) => ((p.GetAttribute("Malice") as number | undefined) ?? 1) < mine);
}

export function Menu() {
  const [page, setPage] = useState<Page>();
  const [, redraw] = useState(0);
  const scale = useScale(760, 500, 0.3, 1.2);

  useEffect(() => {
    let waited = 0;
    const beat = RunService.Heartbeat.Connect((dt) => {
      waited += dt;
      if (waited < 0.2) return;
      waited = 0;
      redraw((n) => n + 1);
    });
    return () => beat.Disconnect();
  }, []);

  const phase = match.GetAttribute("Phase") as string | undefined;
  const playing = player.GetAttribute("Role") !== "spectator" && (phase === "intro" || phase === "loading" || phase === "round");

  // nothing opens by itself. it only closes itself when you're pulled into a round
  useEffect(() => {
    if (playing) setPage(undefined);
  }, [playing]);

  // mid round you still get settings, everything else waits for the lobby
  const pages: [Page, string][] = playing ? [["settings", "Settings"]] : [["inventory", "Inventory"], ["shop", "Shop"], ["settings", "Settings"]];
  const open = pages.some(([id]) => id === page) ? page : undefined;
  const endsAt = match.GetAttribute("EndsAt") as number | undefined;
  const first = upNext();

  return (
    <screengui key="Menu" ResetOnSpawn={false} DisplayOrder={5} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* left rail */}
      <frame AnchorPoint={new Vector2(0, 0.5)} Position={new UDim2(0, 12, playing ? 0.3 : 0.5, 0)} Size={UDim2.fromOffset(110, 200)}
        BackgroundTransparency={1}>
        <uiscale Scale={math.max(0.7, scale)} />
        <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} VerticalAlignment={Enum.VerticalAlignment.Center} />
        {!playing && <Label order={0} text={`${attr("Points", 0)} PP`} size={UDim2.fromOffset(110, 18)} color={GOLD} textSize={15} center />}
        {!playing && (
          <Label order={1} text={first ? `Malice ${attr("Malice", 1)}\nyou're up next` : `Malice ${attr("Malice", 1)}`}
            size={UDim2.fromOffset(110, first ? 34 : 18)} color={first ? RED : GREY} textSize={13} center />
        )}
        {pages.map(([id, label], i) => (
          <Button key={id} order={i + 2} text={label} size={UDim2.fromOffset(110, playing ? 30 : 40)} color={open === id ? BLUE : DARK}
            onClick={() => setPage(open === id ? undefined : id)} />
        ))}
      </frame>

      {open !== undefined && (
        <frame key={open} AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.52)} Size={UDim2.fromOffset(620, 390)}
          BackgroundColor3={DARK} BackgroundTransparency={0.05} BorderSizePixel={0} Active={true}>
          <PopIn scale={scale} />
          <uicorner CornerRadius={new UDim(0, 10)} />
          <Label text={phase === "intermission" && endsAt !== undefined ? `Round starts in ${math.max(0, math.ceil(endsAt - Workspace.GetServerTimeNow()))}` : playing ? "Settings" : "Lobby"}
            size={new UDim2(1, -200, 0, 24)} position={UDim2.fromOffset(14, 8)} textSize={16} />
          <Label text={`${attr("Points", 0)} PP`} size={UDim2.fromOffset(120, 24)} position={new UDim2(1, -180, 0, 8)} color={GOLD} textSize={16} />
          <Button text="X" size={UDim2.fromOffset(30, 26)} position={new UDim2(1, -40, 0, 8)} onClick={() => setPage(undefined)} />

          <frame BackgroundTransparency={1} Position={UDim2.fromOffset(12, 42)} Size={new UDim2(1, -24, 1, -54)}>
            {open === "inventory" && <InventoryPage />}
            {open === "shop" && <ShopPage />}
            {open === "settings" && <SettingsPage />}
          </frame>
        </frame>
      )}
    </screengui>
  );
}
