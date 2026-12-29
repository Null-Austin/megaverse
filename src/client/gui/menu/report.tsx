import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import type { ReportCategory } from "shared/moderation/types";
import { BORDER, CARD, CORNER_CTRL, DARK, GOLD, GREEN, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { Button, Label } from "../common/widgets";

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
      <frame LayoutOrder={0} Size={new UDim2(1, 0, 0, 26)} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} />
        <Button text="Report Player" size={UDim2.fromOffset(120, 26)} color={mode === "report" ? DARK : CARD} borderColor={mode === "report" ? RED : BORDER} textColor={mode === "report" ? WHITE : PUTTY} onClick={() => setMode("report")} />
        <Button text="Modcall" size={UDim2.fromOffset(100, 26)} color={mode === "modcall" ? DARK : CARD} borderColor={mode === "modcall" ? GOLD : BORDER} textColor={mode === "modcall" ? GOLD : PUTTY} onClick={() => setMode("modcall")} />
      </frame>

      {mode === "report" && (
        <>
          <scrollingframe LayoutOrder={1} Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={2} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.X} ScrollingDirection={Enum.ScrollingDirection.X}>
            <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
            {[me, ...players].map((p) => (
              <Button key={p.Name} text={p === me ? "Self / Bug" : p.DisplayName} size={UDim2.fromOffset(108, 26)} color={target === p.Name ? DARK : CARD} borderColor={target === p.Name ? RED : BORDER} textColor={target === p.Name ? RED : PUTTY} textSize={11} onClick={() => setTarget(p.Name)} />
            ))}
          </scrollingframe>
          <frame LayoutOrder={2} Size={new UDim2(1, 0, 0, 26)} BackgroundTransparency={1}>
            <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
            {CATEGORIES.map((c) => (
              <Button key={c.id} text={c.label} size={UDim2.fromOffset(92, 26)} color={category === c.id ? DARK : CARD} borderColor={category === c.id ? RED : BORDER} textColor={category === c.id ? RED : PUTTY} textSize={11} onClick={() => setCategory(c.id)} />
            ))}
          </frame>
        </>
      )}

      <textbox
        LayoutOrder={3}
        Size={new UDim2(1, 0, 0, mode === "modcall" ? 120 : 84)}
        BackgroundColor3={CARD}
        BorderSizePixel={0}
        Text={note}
        PlaceholderText={mode === "modcall" ? "Briefly describe what needs attention..." : "What happened?"}
        PlaceholderColor3={GREY}
        TextColor3={WHITE}
        TextSize={13}
        Font={Enum.Font.GothamMedium}
        TextWrapped={true}
        TextXAlignment={Enum.TextXAlignment.Left}
        TextYAlignment={Enum.TextYAlignment.Top}
        ClearTextOnFocus={false}
        Change={{ Text: (b) => b.Text !== note && setNote(b.Text.sub(1, 240)) }}
      >
        <uicorner CornerRadius={CORNER_CTRL} />
        <uistroke Color={BORDER} Thickness={1} />
        <uipadding PaddingTop={new UDim(0, 6)} PaddingLeft={new UDim(0, 8)} PaddingRight={new UDim(0, 8)} />
      </textbox>

      <Button order={4} text={busy ? "..." : mode === "modcall" ? "Send Modcall" : "Submit"} size={UDim2.fromOffset(130, 30)} color={mode === "modcall" ? GOLD : RED} borderColor={mode === "modcall" ? GOLD : RED} textColor={DARK} onClick={send} />
      {status.size() > 0 && <Label order={5} text={status} size={new UDim2(1, 0, 0, 18)} color={GREEN} textSize={11} mono />}
    </frame>
  );
}
