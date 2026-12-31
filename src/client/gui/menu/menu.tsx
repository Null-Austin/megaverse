import React, { useEffect, useState } from "@rbxts/react";
import { Players, RunService, Workspace } from "@rbxts/services";
import { getMatch } from "shared/game/net";
import { BLOT, BLUE, FONT_TITLE, INK, MUSTARD, PAPER, PENCIL, playUiSound, RED, SAGE, GRAPE, WHITE } from "../common/theme";
import { createTopbarButton } from "../common/topbar";
import { Badge, Label, ModalShell } from "../common/widgets";
import { useFit, useStage } from "../components/use-scale";
import { Stage } from "../common/stage";
import { Blot, LongHex } from "../common/token";
import { CommunityBoard } from "./community";
import { InventoryPage, ShopPage } from "./cosmetics";
import { ReportPage } from "./report";
import { SettingsPage } from "./settings";

const player = Players.LocalPlayer;
const match = getMatch();

type Page = "inventory" | "shop" | "board" | "report" | "settings";

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;

const PAGE_META: Record<Page, { title: string; accent: Color3 }> = {
  inventory: { title: "Loadout", accent: BLUE },
  shop: { title: "Shop", accent: MUSTARD },
  board: { title: "The Board", accent: GRAPE },
  report: { title: "Report", accent: RED },
  settings: { title: "Settings", accent: SAGE },
};

export function Menu() {
  const [page, setPage] = useState<Page>();
  const [, redraw] = useState(0);
  const stage = useStage();
  const fit = useFit(700, 440);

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
  // lets the ctrl lock give the mouse back while a window is up
  useEffect(() => player.SetAttribute("MenuOpen", open !== undefined), [open]);
  const endsAt = match.GetAttribute("EndsAt") as number | undefined;
  const timeLeft = endsAt !== undefined ? math.max(0, math.ceil(endsAt - Workspace.GetServerTimeNow())) : undefined;
  const points = attr("Points", 0);
  const malice = attr("Malice", 1);

  return (
    <screengui key="Menu" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={5} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <Stage>
        {/* left rail: your points in a token, then the pages */}
        <frame AnchorPoint={new Vector2(0, 0.5)} Position={new UDim2(0, 14, playing ? 0.32 : stage.touch ? 0.46 : 0.5, 0)}
          Size={UDim2.fromOffset(156, 360)} BackgroundTransparency={1}>
          <uilistlayout Padding={new UDim(0, stage.touch ? 5 : 8)} SortOrder={Enum.SortOrder.LayoutOrder}
            VerticalAlignment={Enum.VerticalAlignment.Center} />
          {!playing && (
            <LongHex order={0} width={150} height={56} color={PAPER} edge={BLOT} tilt={-3}>
              <Blot size={36} position={UDim2.fromOffset(10, 9)} />
              <textbutton BackgroundTransparency={1} Size={new UDim2(1, -48, 1, 0)} Position={UDim2.fromOffset(48, 0)} Font={FONT_TITLE}
                Text={`${points}`} TextSize={26} TextColor3={PENCIL} Event={{ Activated: () => setPage("shop") }} />
            </LongHex>
          )}
          {!playing && <Label order={1} text={`Blots   -   malice ${malice}`} size={UDim2.fromOffset(150, 16)} textSize={14} center />}
          {pages.map(([id, label], i) => {
            const active = open === id;
            return (
              <LongHex key={id} order={i + 2} width={active ? 156 : 140 + (i % 2) * 8} height={38} color={PAGE_META[id].accent}
                edge={active ? WHITE : undefined} tilt={i % 2 === 0 ? -2.2 : 1.6}>
                <textbutton BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} Font={FONT_TITLE} Text={label} TextSize={19}
                  TextColor3={WHITE} TextStrokeColor3={INK} TextStrokeTransparency={0.2}
                  Event={{ Activated: () => { playUiSound("click"); setPage(active ? undefined : id); } }} />
              </LongHex>
            );
          })}
        </frame>

      {open !== undefined && (
          <ModalShell key={open} title={PAGE_META[open].title} accent={PAGE_META[open].accent} size={UDim2.fromOffset(664, 412)}
            position={UDim2.fromScale(0.53, 0.52)} scale={fit} scrim={true}
            rightSlot={
              <Badge text={phase === "intermission" && timeLeft !== undefined ? `NEXT ${timeLeft}s` : `${points} Blots`}
                color={phase === "intermission" ? BLUE : WHITE} anchor={new Vector2(1, 0.5)} position={new UDim2(1, -40, 0.5, 0)}
                size={UDim2.fromOffset(78, 20)} />
            }
            onClose={() => setPage(undefined)}>
            {open === "inventory" && <InventoryPage />}
            {open === "shop" && <ShopPage />}
            {open === "board" && <CommunityBoard />}
            {open === "report" && <ReportPage />}
            {open === "settings" && <SettingsPage />}
          </ModalShell>
        )}
      </Stage>
    </screengui>
  );
}
