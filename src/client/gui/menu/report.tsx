import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import type { ReportCategory } from "shared/moderation/types";
import { BG_BASE, BG_SURFACE, BORDER, GOLD, GREEN, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { Button, Divider, Label, TabBar, TextInput } from "../common/widgets";

const CATEGORIES: { id: ReportCategory; label: string }[] = [
  { id: "griefing", label: "Griefing" },
  { id: "exploiting", label: "Exploiting" },
  { id: "harassment", label: "Harassment" },
  { id: "bug", label: "Bug" },
  { id: "other", label: "Other" },
];

export function ReportPage() {
  const me = Players.LocalPlayer;
  const players = Players.GetPlayers().filter((p) => p !== me);
  const [mode, setMode] = useState<"report" | "modcall">("report");
  const [target, setTarget] = useState(players[0]?.Name ?? me.Name);
  const [category, setCategory] = useState<ReportCategory>("griefing");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const send = () => {
    if (busy) return;
    setBusy(true);
    task.spawn(() => {
      const folder = ReplicatedStorage.FindFirstChild("ModerationRemotes");
      const remote = folder?.FindFirstChild(mode === "modcall" ? "SubmitModcall" : "SubmitReport") as RemoteFunction | undefined;
      if (!remote) {
        setBusy(false);
        return setStatus("Unavailable right now.");
      }
      const [ok, res] = pcall(() =>
        (mode === "modcall" ? remote.InvokeServer(note) : remote.InvokeServer(target, category, note)) as {
          ok: boolean;
          message: string;
        },
      );
      setBusy(false);
      if (!ok) return setStatus("Request failed.");
      setStatus(res.message);
      if (res.ok) setNote("");
    });
  };

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />

      <TabBar
        order={0}
        tabs={[
          { id: "report", label: "Report Player", accent: RED },
          { id: "modcall", label: "Modcall", accent: GOLD },
        ]}
        current={mode}
        onSelect={setMode}
        tabWidth={128}
      />

      {mode === "report" && (
        <>
          <Label order={1} text="PLAYER" size={new UDim2(1, 0, 0, 12)} textSize={9} color={GREY} mono />
          <scrollingframe
            LayoutOrder={2}
            Size={new UDim2(1, 0, 0, 28)}
            BackgroundTransparency={1}
            BorderSizePixel={0}
            ScrollBarThickness={2}
            ScrollBarImageColor3={BORDER}
            CanvasSize={new UDim2()}
            AutomaticCanvasSize={Enum.AutomaticSize.X}
            ScrollingDirection={Enum.ScrollingDirection.X}
          >
            <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
            {[me, ...players].map((p) => (
              <Button
                key={p.Name}
                text={p === me ? "Self / Bug" : p.DisplayName}
                size={UDim2.fromOffset(108, 26)}
                color={target === p.Name ? BG_BASE : BG_SURFACE}
                borderColor={target === p.Name ? RED : BORDER}
                textColor={target === p.Name ? WHITE : PUTTY}
                textSize={11}
                onClick={() => setTarget(p.Name)}
              />
            ))}
          </scrollingframe>

          <Label order={3} text="CATEGORY" size={new UDim2(1, 0, 0, 12)} textSize={9} color={GREY} mono />
          <frame LayoutOrder={4} Size={new UDim2(1, 0, 0, 26)} BackgroundTransparency={1}>
            <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
            {CATEGORIES.map((c) => (
              <Button
                key={c.id}
                text={c.label}
                size={UDim2.fromOffset(92, 26)}
                color={category === c.id ? BG_BASE : BG_SURFACE}
                borderColor={category === c.id ? RED : BORDER}
                textColor={category === c.id ? RED : PUTTY}
                textSize={11}
                onClick={() => setCategory(c.id)}
              />
            ))}
          </frame>
        </>
      )}

      <Divider order={5} />
      <Label
        order={6}
        text={mode === "modcall" ? "DETAILS" : "NOTE"}
        size={new UDim2(1, 0, 0, 12)}
        textSize={9}
        color={GREY}
        mono
      />
      <TextInput
        order={7}
        value={note}
        placeholder={mode === "modcall" ? "Briefly describe what needs attention..." : "What happened?"}
        size={new UDim2(1, 0, 0, mode === "modcall" ? 136 : 86)}
        multiLine={true}
        maxChars={240}
        onChange={setNote}
      />

      <frame LayoutOrder={8} Size={new UDim2(1, 0, 0, 32)} BackgroundTransparency={1}>
        <Button
          text={busy ? "Sending..." : mode === "modcall" ? "Send Modcall" : "Submit Report"}
          size={UDim2.fromOffset(140, 30)}
          color={mode === "modcall" ? GOLD : RED}
          borderColor={mode === "modcall" ? GOLD : RED}
          textColor={BG_BASE}
          onClick={send}
        />
        {status.size() > 0 && (
          <Label
            text={status}
            position={UDim2.fromOffset(152, 0)}
            size={new UDim2(1, -152, 0, 30)}
            color={GREEN}
            textSize={11}
            mono
          />
        )}
      </frame>
    </frame>
  );
}
