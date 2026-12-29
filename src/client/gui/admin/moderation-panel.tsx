import React, { useEffect, useState } from "@rbxts/react";
import { Players, ReplicatedStorage } from "@rbxts/services";
import type { AuditLogEntry, ModActionType, ModerationCase, PlayerReport } from "shared/moderation/types";
import { BLUE, BORDER, CARD, CORNER_CTRL, CORNER_PANEL, DARK, GOLD, GREEN, GREY, PUTTY, RED, WHITE } from "../common/theme";
import { Button, Label, PopIn } from "../common/widgets";
import { useScale } from "../components/use-scale";

type Tab = "reports" | "cases" | "audit";

export function ModerationPanel({ onClose }: { onClose: () => void }) {
  const scale = useScale(860, 520, 0.5, 1.1);
  const [tab, setTab] = useState<Tab>("reports");
  const [backend, setBackend] = useState("...");
  const [reports, setReports] = useState<PlayerReport[]>([]);
  const [audit, setAudit] = useState<AuditLogEntry[]>([]);
  const [history, setHistory] = useState<ModerationCase[]>([]);
  const [selected, setSelected] = useState<Player | undefined>(Players.GetPlayers()[0]);
  const [reason, setReason] = useState("");
  const [armedAction, setArmedAction] = useState<ModActionType>();
  const [status, setStatus] = useState("");

  const invoke = (action: string, payload?: unknown) => {
    const remote = ReplicatedStorage.FindFirstChild("ModerationRemotes")?.FindFirstChild("StaffQuery") as RemoteFunction | undefined;
    if (!remote) {
      setStatus("ModerationRemotes missing.");
      return undefined;
    }
    const [ok, res] = pcall(() => remote.InvokeServer(action, payload) as Record<string, unknown>);
    if (!ok) {
      setStatus("Server call failed.");
      return undefined;
    }
    return res;
  };

  const refresh = () => {
    task.spawn(() => {
      const res = invoke("overview");
      if (!res || res.ok !== true) {
        setStatus((res?.message as string | undefined) ?? "No access.");
        return;
      }
      setBackend(tostring(res.backend ?? "memory"));
      setReports((res.reports as PlayerReport[] | undefined) ?? []);
      setAudit((res.audit as AuditLogEntry[] | undefined) ?? []);
    });
  };

  const loadHistory = (p: Player) => {
    setSelected(p);
    setArmedAction(undefined);
    task.spawn(() => {
      const res = invoke("history", p.UserId);
      if (res && res.ok === true) {
        setHistory((res.history as ModerationCase[] | undefined) ?? []);
      }
    });
  };

  const runAction = (kind: ModActionType, durationSeconds?: number) => {
    if (!selected) return;
    if ((kind === "ban" || kind === "kick") && armedAction !== kind) {
      setArmedAction(kind);
      setStatus(`Click ${kind.upper()} again to confirm.`);
      return;
    }
    setArmedAction(undefined);
    task.spawn(() => {
      const res = invoke("act", {
        targetId: selected.UserId,
        targetName: selected.Name,
        kind,
        reason: reason.size() > 0 ? reason : "Reviewed by staff",
        durationSeconds,
      });
      setStatus((res?.message as string | undefined) ?? "Done.");
      setReason("");
      loadHistory(selected);
      refresh();
    });
  };

  const triage = (reportId: string, state: "resolved" | "dismissed") => {
    task.spawn(() => {
      const res = invoke("triage", { reportId, status: state });
      setStatus((res?.message as string | undefined) ?? "Updated.");
      refresh();
    });
  };

  useEffect(() => {
    refresh();
    if (selected) loadHistory(selected);
  }, []);

  const tabs: [Tab, string][] = [
    ["reports", `Reports (${reports.filter((r) => r.status === "open").size()})`],
    ["cases", "Players & Cases"],
    ["audit", "Audit Log"],
  ];

  return (
    <screengui key="ModerationPanel" ResetOnSpawn={false} DisplayOrder={12} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <frame
        AnchorPoint={new Vector2(0.5, 0.5)}
        Position={UDim2.fromScale(0.5, 0.5)}
        Size={UDim2.fromOffset(720, 440)}
        BackgroundColor3={DARK}
        BorderSizePixel={0}
        Active={true}
      >
        <PopIn scale={scale} />
        <uicorner CornerRadius={CORNER_PANEL} />
        <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />

        {/* Header */}
        <frame Size={new UDim2(1, 0, 0, 36)} BackgroundColor3={CARD} BorderSizePixel={0}>
          <uicorner CornerRadius={CORNER_PANEL} />
          <Label text={`STAFF DESK  //  BACKEND: ${backend.upper()}`} size={new UDim2(1, -180, 1, 0)} position={UDim2.fromOffset(12, 0)} textSize={12} color={GOLD} mono />
          <Button text="Refresh" size={UDim2.fromOffset(74, 24)} position={new UDim2(1, -116, 0, 6)} textSize={11} onClick={refresh} />
          <Button text="X" size={UDim2.fromOffset(28, 24)} position={new UDim2(1, -36, 0, 6)} onClick={onClose} />
        </frame>

        {/* Tab Bar */}
        <frame Position={UDim2.fromOffset(12, 44)} Size={new UDim2(1, -24, 0, 28)} BackgroundTransparency={1}>
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} />
          {tabs.map(([id, label]) => (
            <Button
              key={id}
              text={label}
              size={UDim2.fromOffset(146, 28)}
              color={tab === id ? DARK : CARD}
              borderColor={tab === id ? BLUE : BORDER}
              textColor={tab === id ? BLUE : PUTTY}
              onClick={() => setTab(id)}
            />
          ))}
          <Label text={status} size={new UDim2(0, 240, 1, 0)} color={GREEN} textSize={11} mono />
        </frame>

        {/* Content */}
        <frame Position={UDim2.fromOffset(12, 80)} Size={new UDim2(1, -24, 1, -92)} BackgroundTransparency={1}>
          {tab === "reports" && (
            <scrollingframe Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={3} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
              <uilistlayout Padding={new UDim(0, 6)} />
              {reports.size() === 0 && <Label text="No open reports in this server." size={new UDim2(1, 0, 0, 26)} color={GREY} mono />}
              {reports.map((r) => (
                <frame key={r.id} Size={new UDim2(1, -6, 0, 74)} BackgroundColor3={CARD} BorderSizePixel={0}>
                  <uicorner CornerRadius={CORNER_CTRL} />
                  <uistroke Color={r.status === "open" ? RED : BORDER} Thickness={1} />
                  <Label text={`${r.id}  •  ${r.category.upper()}  •  ${r.status.upper()}  (${r.contextPhase})`} size={new UDim2(1, -210, 0, 16)} position={UDim2.fromOffset(10, 6)} color={r.status === "open" ? RED : GREY} textSize={10} mono />
                  <Label text={`${r.reporterName} -> ${r.targetName}`} size={new UDim2(1, -210, 0, 18)} position={UDim2.fromOffset(10, 23)} textSize={13} />
                  <Label text={r.note.size() > 0 ? r.note : "(No note attached)"} size={new UDim2(1, -210, 0, 26)} position={UDim2.fromOffset(10, 42)} textSize={11} color={PUTTY} />
                  {r.status === "open" && (
                    <frame AnchorPoint={new Vector2(1, 0.5)} Position={new UDim2(1, -10, 0.5, 0)} Size={UDim2.fromOffset(180, 28)} BackgroundTransparency={1}>
                      <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} />
                      <Button text="Resolve" size={UDim2.fromOffset(86, 28)} color={DARK} borderColor={GREEN} textColor={GREEN} textSize={11} onClick={() => triage(r.id, "resolved")} />
                      <Button text="Dismiss" size={UDim2.fromOffset(86, 28)} color={DARK} borderColor={BORDER} textColor={GREY} textSize={11} onClick={() => triage(r.id, "dismissed")} />
                    </frame>
                  )}
                </frame>
              ))}
            </scrollingframe>
          )}

          {tab === "cases" && (
            <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
              <scrollingframe Size={new UDim2(0, 180, 1, 0)} BackgroundColor3={CARD} BorderSizePixel={0} ScrollBarThickness={3} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
                <uicorner CornerRadius={CORNER_CTRL} />
                <uistroke Color={BORDER} Thickness={1} />
                <uilistlayout Padding={new UDim(0, 4)} />
                <uipadding PaddingTop={new UDim(0, 6)} PaddingLeft={new UDim(0, 6)} PaddingRight={new UDim(0, 6)} />
                {Players.GetPlayers().map((p) => (
                  <Button
                    key={p.UserId}
                    text={p.DisplayName}
                    size={new UDim2(1, 0, 0, 28)}
                    color={selected === p ? DARK : CARD}
                    borderColor={selected === p ? BLUE : BORDER}
                    textColor={selected === p ? WHITE : PUTTY}
                    onClick={() => loadHistory(p)}
                  />
                ))}
              </scrollingframe>

              <frame Position={UDim2.fromOffset(192, 0)} Size={new UDim2(1, -192, 1, 0)} BackgroundColor3={CARD} BorderSizePixel={0}>
                <uicorner CornerRadius={CORNER_CTRL} />
                <uistroke Color={BORDER} Thickness={1} />
                <uipadding PaddingTop={new UDim(0, 8)} PaddingBottom={new UDim(0, 8)} PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
                <Label text={selected ? `${selected.Name}  (${selected.UserId})` : "Select a player"} size={new UDim2(1, 0, 0, 20)} textSize={14} mono />
                <textbox
                  Position={UDim2.fromOffset(0, 26)}
                  Size={new UDim2(1, 0, 0, 30)}
                  BackgroundColor3={DARK}
                  BorderSizePixel={0}
                  Text={reason}
                  PlaceholderText="Reason or internal staff note..."
                  PlaceholderColor3={GREY}
                  TextColor3={WHITE}
                  TextSize={12}
                  Font={Enum.Font.GothamMedium}
                  ClearTextOnFocus={false}
                  Change={{ Text: (b) => b.Text !== reason && setReason(b.Text.sub(1, 200)) }}
                >
                  <uicorner CornerRadius={CORNER_CTRL} />
                  <uistroke Color={BORDER} Thickness={1} />
                </textbox>
                <frame Position={UDim2.fromOffset(0, 62)} Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1}>
                  <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} />
                  <Button text="Note" size={UDim2.fromOffset(82, 28)} color={DARK} borderColor={BLUE} textColor={BLUE} textSize={11} onClick={() => runAction("note")} />
                  <Button text="Warn" size={UDim2.fromOffset(82, 28)} color={DARK} borderColor={GOLD} textColor={GOLD} textSize={11} onClick={() => runAction("warn")} />
                  <Button
                    text={armedAction === "kick" ? "CONFIRM?" : "Kick"}
                    size={UDim2.fromOffset(92, 28)}
                    color={armedAction === "kick" ? RED : DARK}
                    borderColor={RED}
                    textColor={armedAction === "kick" ? WHITE : RED}
                    textSize={11}
                    onClick={() => runAction("kick")}
                  />
                  <Button
                    text={armedAction === "ban" ? "CONFIRM?" : "Ban"}
                    size={UDim2.fromOffset(92, 28)}
                    color={armedAction === "ban" ? RED : DARK}
                    borderColor={RED}
                    textColor={armedAction === "ban" ? WHITE : RED}
                    textSize={11}
                    onClick={() => runAction("ban")}
                  />
                </frame>

                <Label text={`HISTORY (${history.size()})`} size={new UDim2(1, 0, 0, 16)} position={UDim2.fromOffset(0, 98)} color={GREY} textSize={10} mono />
                <scrollingframe Position={UDim2.fromOffset(0, 116)} Size={new UDim2(1, 0, 1, -116)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={3} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
                  <uilistlayout Padding={new UDim(0, 4)} />
                  {history.size() === 0 && <Label text="Clean record." size={new UDim2(1, 0, 0, 20)} color={GREEN} textSize={12} mono />}
                  {history.map((c) => (
                    <frame key={c.id} Size={new UDim2(1, -6, 0, 40)} BackgroundColor3={DARK} BorderSizePixel={0}>
                      <uicorner CornerRadius={CORNER_CTRL} />
                      <Label text={`${c.id}  •  ${c.action.upper()}  by ${c.actorName}`} size={new UDim2(1, -12, 0, 15)} position={UDim2.fromOffset(6, 4)} color={GOLD} textSize={10} mono />
                      <Label text={c.reason} size={new UDim2(1, -12, 0, 16)} position={UDim2.fromOffset(6, 20)} color={PUTTY} textSize={11} />
                    </frame>
                  ))}
                </scrollingframe>
              </frame>
            </frame>
          )}

          {tab === "audit" && (
            <scrollingframe Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={3} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
              <uilistlayout Padding={new UDim(0, 4)} />
              {audit.size() === 0 && <Label text="No audit entries recorded yet." size={new UDim2(1, 0, 0, 22)} color={GREY} mono />}
              {audit.map((a) => (
                <frame key={a.id} Size={new UDim2(1, -6, 0, 38)} BackgroundColor3={CARD} BorderSizePixel={0}>
                  <uicorner CornerRadius={CORNER_CTRL} />
                  <uistroke Color={BORDER} Thickness={1} />
                  <Label
                    text={`[${a.serverId}] ${a.actorName} (${a.actorRole})  ->  ${a.action.upper()}${a.targetName ? ` on ${a.targetName}` : ""}`}
                    size={new UDim2(1, -14, 0, 15)}
                    position={UDim2.fromOffset(8, 4)}
                    color={BLUE}
                    textSize={10}
                    mono
                  />
                  <Label text={a.detail} size={new UDim2(1, -14, 0, 15)} position={UDim2.fromOffset(8, 20)} color={PUTTY} textSize={11} />
                </frame>
              ))}
            </scrollingframe>
          )}
        </frame>
      </frame>
    </screengui>
  );
}
