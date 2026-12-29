import React, { useEffect, useState } from "@rbxts/react";
import { Players, RunService, Workspace } from "@rbxts/services";
import { getMatch } from "shared/game/net";
import { BLUE, BORDER, CARD, CORNER_CTRL, DARK, GOLD, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { createTopbarButton } from "../common/topbar";
import { Button, Label } from "../common/widgets";
import { useScale } from "../components/use-scale";
import { CommunityBoard } from "./community";
import { InventoryPage, ShopPage } from "./cosmetics";
import { ReportPage } from "./report";
import { SettingsPage } from "./settings";

const player = Players.LocalPlayer;
const match = getMatch();

type Page = "inventory" | "shop" | "board" | "report" | "settings";

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;

export function Menu() {
  const [page, setPage] = useState<Page>();
  const [, redraw] = useState(0);
  const scale = useScale(820, 520, 0.5, 1.1);

  useEffect(() => {
    let waited = 0;
    const beat = RunService.Heartbeat.Connect((dt) => {
      waited += dt;
      if (waited < 0.3) return;
      waited = 0;
      redraw((n) => n + 1);
    });
    // Optional TopbarPlus button for Menu when package is installed
    const tb = createTopbarButton("Menu", "Left", (sel) => setPage(sel ? "inventory" : undefined));
    return () => {
      beat.Disconnect();
      tb?.destroy();
    };
  }, []);

  const phase = (match.GetAttribute("Phase") as string | undefined) ?? "waiting";
  const playing = player.GetAttribute("Role") !== "spectator" && (phase === "intro" || phase === "loading" || phase === "round");

  useEffect(() => {
    if (playing) setPage(undefined);
  }, [playing]);

  const pages: [Page, string][] = playing
    ? [
        ["report", "Report"],
        ["settings", "Settings"],
      ]
    : [
        ["inventory", "Loadout"],
        ["shop", "Shop"],
        ["board", "Board"],
        ["report", "Report"],
        ["settings", "Settings"],
      ];

  const open = pages.some(([id]) => id === page) ? page : undefined;
  const endsAt = match.GetAttribute("EndsAt") as number | undefined;
  const timeLeft = endsAt !== undefined ? math.max(0, math.ceil(endsAt - Workspace.GetServerTimeNow())) : undefined;

  return (
    <screengui key="Menu" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={5} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* Clean left rail — no topbar overlap, no public R&D/staff leaks */}
      <frame
        AnchorPoint={new Vector2(0, 0.5)}
        Position={new UDim2(0, 12, playing ? 0.34 : 0.5, 0)}
        Size={UDim2.fromOffset(106, 260)}
        BackgroundTransparency={1}
      >
        <uiscale Scale={math.max(0.75, scale)} />
        <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} VerticalAlignment={Enum.VerticalAlignment.Center} />

        {!playing && (
          <frame LayoutOrder={0} Size={UDim2.fromOffset(106, 36)} BackgroundColor3={DARK} BackgroundTransparency={0.18} BorderSizePixel={0}>
            <uistroke Color={BORDER} Thickness={1} />
            <Label text={`${attr("Points", 0)} PP`} size={new UDim2(1, -10, 0, 16)} position={UDim2.fromOffset(6, 3)} color={GOLD} textSize={12} mono />
            <Label text={`malice ${attr("Malice", 1)}`} size={new UDim2(1, -10, 0, 12)} position={UDim2.fromOffset(6, 19)} color={GREY} textSize={10} mono />
          </frame>
        )}

        {pages.map(([id, label], i) => (
          <Button
            key={id}
            order={i + 1}
            text={label}
            size={UDim2.fromOffset(106, playing ? 26 : 30)}
            color={open === id ? CARD : DARK}
            borderColor={open === id ? (id === "report" ? RED : BLUE) : BORDER}
            textColor={open === id ? WHITE : PUTTY}
            onClick={() => setPage(open === id ? undefined : id)}
          />
        ))}
      </frame>

      {open !== undefined && (
        <frame
          key={open}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.52, 0.52)}
          Size={UDim2.fromOffset(640, 396)}
          BackgroundColor3={DARK}
          BackgroundTransparency={0.04}
          BorderSizePixel={0}
          Active={true}
        >
          <uiscale Scale={scale} />
          <uistroke Color={BORDER} Thickness={1} />

          <frame Size={new UDim2(1, 0, 0, 30)} BackgroundColor3={CARD} BorderSizePixel={0}>
            <Label text={open.upper()} size={new UDim2(1, -180, 1, 0)} position={UDim2.fromOffset(10, 0)} textSize={12} mono />
            <Label
              text={phase === "intermission" && timeLeft !== undefined ? `${timeLeft}s` : `${attr("Points", 0)} PP`}
              size={new UDim2(0, 90, 1, 0)}
              position={new UDim2(1, -128, 0, 0)}
              color={GOLD}
              textSize={11}
              mono
            />
            <Button text="x" size={UDim2.fromOffset(24, 20)} position={new UDim2(1, -30, 0, 5)} onClick={() => setPage(undefined)} />
          </frame>

          <frame BackgroundTransparency={1} Position={UDim2.fromOffset(10, 38)} Size={new UDim2(1, -20, 1, -48)}>
            {open === "inventory" && <InventoryPage />}
            {open === "shop" && <ShopPage />}
            {open === "board" && <CommunityBoard />}
            {open === "report" && <ReportPage />}
            {open === "settings" && <SettingsPage />}
          </frame>
        </frame>
      )}
    </screengui>
  );
}
