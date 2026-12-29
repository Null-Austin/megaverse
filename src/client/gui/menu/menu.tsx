import React, { useEffect, useState } from "@rbxts/react";
import { Players, RunService, Workspace } from "@rbxts/services";
import { getMatch } from "shared/game/net";
import { BG_BASE, BG_ELEVATED, BLUE, BORDER, GOLD, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { createTopbarButton } from "../common/topbar";
import { Badge, Button, Label, ModalShell, Panel } from "../common/widgets";
import { useScale } from "../components/use-scale";
import { CommunityBoard } from "./community";
import { InventoryPage, ShopPage } from "./cosmetics";
import { ReportPage } from "./report";
import { SettingsPage } from "./settings";

const player = Players.LocalPlayer;
const match = getMatch();

type Page = "inventory" | "shop" | "board" | "report" | "settings";

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;

const PAGE_META: Record<Page, { title: string; accent: Color3 }> = {
  inventory: { title: "LOADOUT", accent: BLUE },
  shop: { title: "SHOP", accent: GOLD },
  board: { title: "COMMUNITY", accent: GOLD },
  report: { title: "REPORT", accent: RED },
  settings: { title: "SETTINGS", accent: BLUE },
};

export function Menu() {
  const [page, setPage] = useState<Page>();
  const [, redraw] = useState(0);
  const scale = useScale(840, 540, 0.5, 1.1);

  useEffect(() => {
    let waited = 0;
    const beat = RunService.Heartbeat.Connect((dt) => {
      waited += dt;
      if (waited < 0.3) return;
      waited = 0;
      redraw((n) => n + 1);
    });
    const tb = createTopbarButton("Menu", "Left", (sel) => {
      if (!sel) {
        setPage(undefined);
        return;
      }
      const p = (match.GetAttribute("Phase") as string | undefined) ?? "waiting";
      const inMatch = player.GetAttribute("Role") !== "spectator" && (p === "intro" || p === "loading" || p === "round");
      setPage(inMatch ? "settings" : "inventory");
    });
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
  const points = attr("Points", 0);
  const malice = attr("Malice", 1);

  return (
    <screengui key="Menu" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={5} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* Clean left rail — active accent bar, zero topbar overlap, zero staff leaks */}
      <frame
        AnchorPoint={new Vector2(0, 0.5)}
        Position={new UDim2(0, 12, playing ? 0.34 : 0.5, 0)}
        Size={UDim2.fromOffset(112, 268)}
        BackgroundTransparency={1}
      >
        <uiscale Scale={math.max(0.75, scale)} />
        <uilistlayout
          Padding={new UDim(0, 4)}
          SortOrder={Enum.SortOrder.LayoutOrder}
          VerticalAlignment={Enum.VerticalAlignment.Center}
        />

        {!playing && (
          <Panel order={0} size={UDim2.fromOffset(112, 42)} accentLeft={GOLD} padding={0}>
            <Label text={`${points} PP`} size={new UDim2(1, -14, 0, 18)} position={UDim2.fromOffset(10, 5)} color={GOLD} textSize={12} mono />
            <Label text={`malice ${malice}`} size={new UDim2(1, -14, 0, 13)} position={UDim2.fromOffset(10, 23)} color={GREY} textSize={10} mono />
          </Panel>
        )}

        {pages.map(([id, label], i) => {
          const active = open === id;
          const accent = PAGE_META[id].accent;
          return (
            <Button
              key={id}
              order={i + 1}
              text={label}
              size={UDim2.fromOffset(112, playing ? 26 : 30)}
              color={active ? BG_ELEVATED : BG_BASE}
              borderColor={active ? accent : BORDER}
              textColor={active ? WHITE : PUTTY}
              accentBar={active ? accent : undefined}
              onClick={() => setPage(active ? undefined : id)}
            />
          );
        })}
      </frame>

      {open !== undefined && (
        <ModalShell
          key={open}
          title={PAGE_META[open].title}
          accent={PAGE_META[open].accent}
          size={UDim2.fromOffset(664, 412)}
          position={UDim2.fromScale(0.53, 0.52)}
          scale={scale}
          scrim={true}
          rightSlot={
            <Badge
              text={phase === "intermission" && timeLeft !== undefined ? `NEXT ${timeLeft}s` : `${points} PP`}
              color={phase === "intermission" ? BLUE : GOLD}
              anchor={new Vector2(1, 0.5)}
              position={new UDim2(1, -40, 0.5, 0)}
              size={UDim2.fromOffset(78, 20)}
            />
          }
          onClose={() => setPage(undefined)}
        >
          {open === "inventory" && <InventoryPage />}
          {open === "shop" && <ShopPage />}
          {open === "board" && <CommunityBoard />}
          {open === "report" && <ReportPage />}
          {open === "settings" && <SettingsPage />}
        </ModalShell>
      )}
    </screengui>
  );
}
