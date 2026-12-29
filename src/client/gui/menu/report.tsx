import React, { useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import type { ReportCategory } from "shared/moderation/types";
import { BORDER, CARD, CORNER_CTRL, DARK, GREEN, GREY, PUTTY, RED, WHITE } from "../common/theme";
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
  const [target, setTarget] = useState(players[0]?.Name ?? me.Name);
  const [category, setCategory] = useState<ReportCategory>("griefing");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("Staff see your note along with current round context.");
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (busy) return;
    setBusy(true);
    setStatus("Sending...");
    task.spawn(() => {
      const remote = ReplicatedStorage.FindFirstChild("ModerationRemotes")?.FindFirstChild("SubmitReport") as RemoteFunction | undefined;
      if (!remote) {
        setBusy(false);
        return setStatus("Moderation service unavailable right now.");
      }
      const [ok, res] = pcall(() => remote.InvokeServer(target, category, note) as { ok: boolean; message: string });
      setBusy(false);
      if (!ok) return setStatus("Server didn't respond.");
      setStatus(res.message);
      if (res.ok) setNote("");
    });
  };

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
      <Label order={0} text="PLAYER TO REPORT (OR YOURSELF FOR A BUG)" size={new UDim2(1, 0, 0, 15)} color={GREY} textSize={11} mono />
      <scrollingframe
        LayoutOrder={1}
        Size={new UDim2(1, 0, 0, 32)}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        ScrollBarThickness={2}
        CanvasSize={new UDim2()}
        AutomaticCanvasSize={Enum.AutomaticSize.X}
        ScrollingDirection={Enum.ScrollingDirection.X}
      >
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} />
        {[me, ...players].map((p) => (
          <Button
            key={p.Name}
            text={p === me ? "Self / Bug" : p.DisplayName}
            size={UDim2.fromOffset(116, 28)}
            color={target === p.Name ? DARK : CARD}
            borderColor={target === p.Name ? RED : BORDER}
            textColor={target === p.Name ? RED : PUTTY}
            textSize={12}
            onClick={() => setTarget(p.Name)}
          />
        ))}
      </scrollingframe>

      <Label order={2} text="CATEGORY" size={new UDim2(1, 0, 0, 15)} color={GREY} textSize={11} mono />
      <frame LayoutOrder={3} Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1}>
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 5)} />
        {CATEGORIES.map((c) => (
          <Button
            key={c.id}
            text={c.label}
            size={UDim2.fromOffset(98, 28)}
            color={category === c.id ? DARK : CARD}
            borderColor={category === c.id ? RED : BORDER}
            textColor={category === c.id ? RED : PUTTY}
            textSize={12}
            onClick={() => setCategory(c.id)}
          />
        ))}
      </frame>

      <Label order={4} text="WHAT HAPPENED" size={new UDim2(1, 0, 0, 15)} color={GREY} textSize={11} mono />
      <textbox
        LayoutOrder={5}
        Size={new UDim2(1, 0, 0, 88)}
        BackgroundColor3={CARD}
        BorderSizePixel={0}
        Text={note}
        PlaceholderText="Short and concrete helps staff act faster."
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
        <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
        <uipadding PaddingTop={new UDim(0, 8)} PaddingLeft={new UDim(0, 8)} PaddingRight={new UDim(0, 8)} />
      </textbox>

      <Button order={6} text={busy ? "Sending..." : "Send Report"} size={UDim2.fromOffset(160, 34)} color={RED} borderColor={RED} onClick={submit} />
      <Label order={7} text={status} size={new UDim2(1, 0, 0, 22)} color={status.find("logged")[0] !== undefined ? GREEN : GREY} textSize={12} mono />
    </frame>
  );
}
