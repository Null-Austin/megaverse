import React, { useEffect, useState } from "@rbxts/react";
import { Players, ReplicatedStorage, RunService, Workspace } from "@rbxts/services";
import { PATCH_NOTES } from "shared/game/community";
import { getMatch } from "shared/game/net";
import { BLUE, BORDER, CARD, CORNER_CTRL, CORNER_PANEL, DARK, GOLD, GREEN, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { Button, Label, PopIn } from "../common/widgets";
import { useScale } from "../components/use-scale";
import { CommunityBoard } from "./community";
import { InventoryPage, ShopPage } from "./cosmetics";
import { ReportPage } from "./report";
import { SettingsPage } from "./settings";

const player = Players.LocalPlayer;
const match = getMatch();

type Page = "inventory" | "shop" | "board" | "report" | "settings";

const attr = <T,>(name: string, fallback: T) => (player.GetAttribute(name) as T | undefined) ?? fallback;

function upNext() {
  const mine = attr("Malice", 1);
  const others = Players.GetPlayers().filter((p) => p !== player);
  return others.size() > 0 && others.every((p) => ((p.GetAttribute("Malice") as number | undefined) ?? 1) < mine);
}

function TelemetryChip({ text, accent, order }: { text: string; accent: Color3; order: number }) {
  return (
    <frame
      LayoutOrder={order}
      Size={UDim2.fromOffset(0, 22)}
      AutomaticSize={Enum.AutomaticSize.X}
      BackgroundColor3={DARK}
      BackgroundTransparency={0.12}
      BorderSizePixel={0}
    >
      <uicorner CornerRadius={CORNER_CTRL} />
      <uistroke Color={accent} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
      <uipadding PaddingLeft={new UDim(0, 8)} PaddingRight={new UDim(0, 8)} />
      <textlabel
        BackgroundTransparency={1}
        Size={new UDim2(0, 0, 1, 0)}
        AutomaticSize={Enum.AutomaticSize.X}
        Font={Enum.Font.RobotoMono}
        Text={text}
        TextSize={11}
        TextColor3={accent}
      />
    </frame>
  );
}

export function Menu() {
  const [page, setPage] = useState<Page>();
  const [, redraw] = useState(0);
  const scale = useScale(820, 520, 0.45, 1.15);

  useEffect(() => {
    let waited = 0;
    const beat = RunService.Heartbeat.Connect((dt) => {
      waited += dt;
      if (waited < 0.25) return;
      waited = 0;
      redraw((n) => n + 1);
    });
    return () => beat.Disconnect();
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
  const first = upNext();
  const mood = (match.GetAttribute("ServerMood") as string | undefined) ?? "CLEAR";
  const creatorHere = match.GetAttribute("CreatorPresent") === true;
  const latestVersion = PATCH_NOTES[0]?.version ?? "v0.9";

  const pageTitle =
    open === "inventory"
      ? "LOADOUT  //  CHARACTERS & COSMETICS"
      : open === "shop"
        ? "SUPPLY  //  COSMETICS & EMOTES"
        : open === "board"
          ? "COMMUNITY BOARD"
          : open === "report"
            ? "SEND REPORT"
            : open === "settings"
              ? "SETTINGS"
              : "";

  const pingLab = () => {
    const remote = ReplicatedStorage.FindFirstChild("CommunityRemotes")?.FindFirstChild("JoinLab") as RemoteEvent | undefined;
    if (remote) remote.FireServer();
    else setPage("board");
  };

  return (
    <screengui key="Menu" ResetOnSpawn={false} DisplayOrder={5} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* Top Broadcast Telemetry Strip — live server feel without clutter */}
      {!playing && (
        <frame
          AnchorPoint={new Vector2(0.5, 0)}
          Position={new UDim2(0.5, 0, 0, 10)}
          Size={UDim2.fromOffset(0, 24)}
          AutomaticSize={Enum.AutomaticSize.X}
          BackgroundTransparency={1}
        >
          <uiscale Scale={math.max(0.75, scale)} />
          <uilistlayout
            FillDirection={Enum.FillDirection.Horizontal}
            Padding={new UDim(0, 6)}
            SortOrder={Enum.SortOrder.LayoutOrder}
            VerticalAlignment={Enum.VerticalAlignment.Center}
          />
          <TelemetryChip order={0} text={`SERVER: ${mood}`} accent={PUTTY} />
          <TelemetryChip
            order={1}
            text={phase === "intermission" && timeLeft !== undefined ? `NEXT ROUND ${timeLeft}S` : phase.upper()}
            accent={phase === "intermission" ? BLUE : GREY}
          />
          <TelemetryChip order={2} text={`${Players.GetPlayers().size()} ONLINE`} accent={GREY} />
          {creatorHere && <TelemetryChip order={3} text="CREATOR IN SERVER" accent={GOLD} />}
        </frame>
      )}

      {/* Asymmetric Left Hardware Rail */}
      <frame
        AnchorPoint={new Vector2(0, 0.5)}
        Position={new UDim2(0, 12, playing ? 0.34 : 0.5, 0)}
        Size={UDim2.fromOffset(122, 320)}
        BackgroundTransparency={1}
      >
        <uiscale Scale={math.max(0.72, scale)} />
        <uilistlayout Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} VerticalAlignment={Enum.VerticalAlignment.Center} />

        {!playing && (
          <frame LayoutOrder={0} Size={UDim2.fromOffset(122, 54)} BackgroundColor3={DARK} BackgroundTransparency={0.08} BorderSizePixel={0}>
            <uicorner CornerRadius={CORNER_CTRL} />
            <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
            <Label text={`${attr("Points", 0)} PP`} size={new UDim2(1, -12, 0, 18)} position={UDim2.fromOffset(6, 5)} color={GOLD} textSize={14} mono />
            <Label
              text={first ? `MALICE ${attr("Malice", 1)} • NEXT` : `MALICE ${attr("Malice", 1)}`}
              size={new UDim2(1, -12, 0, 14)}
              position={UDim2.fromOffset(6, 24)}
              color={first ? RED : GREY}
              textSize={10}
              mono
            />
            <Label text={`BUILD ${latestVersion}`} size={new UDim2(1, -12, 0, 12)} position={UDim2.fromOffset(6, 38)} color={GREY} textSize={9} mono />
          </frame>
        )}

        {pages.map(([id, label], i) => (
          <Button
            key={id}
            order={i + 2}
            text={id === "board" ? `${label}  •` : label}
            size={UDim2.fromOffset(122, playing ? 28 : 34)}
            color={open === id ? CARD : DARK}
            borderColor={open === id ? (id === "report" ? RED : BLUE) : BORDER}
            textColor={open === id ? WHITE : PUTTY}
            onClick={() => setPage(open === id ? undefined : id)}
          />
        ))}

        {!playing && (
          <Button
            order={99}
            text="R&D WING"
            size={UDim2.fromOffset(122, 30)}
            color={DARK}
            borderColor={GOLD}
            textColor={GOLD}
            textSize={11}
            mono
            onClick={pingLab}
          />
        )}
      </frame>

      {/* Main Console Frame */}
      {open !== undefined && (
        <frame
          key={open}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.53, 0.52)}
          Size={UDim2.fromOffset(660, 412)}
          BackgroundColor3={DARK}
          BackgroundTransparency={0.04}
          BorderSizePixel={0}
          Active={true}
        >
          <PopIn scale={scale} />
          <uicorner CornerRadius={CORNER_PANEL} />
          <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />

          {/* Title strip */}
          <frame Size={new UDim2(1, 0, 0, 34)} BackgroundColor3={CARD} BorderSizePixel={0}>
            <uicorner CornerRadius={CORNER_PANEL} />
            <Label text={pageTitle} size={new UDim2(1, -220, 1, 0)} position={UDim2.fromOffset(12, 0)} textSize={12} color={WHITE} mono />
            <Label
              text={phase === "intermission" && timeLeft !== undefined ? `T-${timeLeft}s` : `${attr("Points", 0)} PP`}
              size={new UDim2(0, 110, 1, 0)}
              position={new UDim2(1, -152, 0, 0)}
              color={phase === "intermission" ? GREEN : GOLD}
              textSize={12}
              mono
            />
            <Button text="X" size={UDim2.fromOffset(28, 22)} position={new UDim2(1, -36, 0, 6)} color={DARK} borderColor={BORDER} onClick={() => setPage(undefined)} />
          </frame>

          <frame BackgroundTransparency={1} Position={UDim2.fromOffset(12, 44)} Size={new UDim2(1, -24, 1, -56)}>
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
