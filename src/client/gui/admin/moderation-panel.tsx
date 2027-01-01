import React, { useEffect, useState } from "@rbxts/react";
import { Players, ReplicatedStorage, SoundService } from "@rbxts/services";
import type { AntiCheatFlag, AuditLogEntry, BanRecord, ModActionType, ModerationCase, PlayerReport } from "shared/moderation/types";
import { useScale } from "../components/use-scale";

// Classic utilitarian 2013-2016 Roblox Admin Portal palette — intentionally raw, dense, functional
const SHEET = Color3.fromRGB(18, 20, 25);
const HEADER = Color3.fromRGB(30, 38, 52);
const PANEL = Color3.fromRGB(24, 27, 33);
const ROW_ALT = Color3.fromRGB(30, 34, 42);
const LINE = Color3.fromRGB(56, 62, 74);
const INK = Color3.fromRGB(234, 238, 244);
const MUTED = Color3.fromRGB(142, 150, 164);
const LINK = Color3.fromRGB(96, 164, 240);
const WARN_RED = Color3.fromRGB(178, 48, 48);
const PROTECTED_BG = Color3.fromRGB(205, 86, 82);

type Tab = "queue" | "user" | "ac" | "global" | "audit" | "banland";

interface BanWaveItem {
  userId: number;
  userName: string;
  score: number;
  reasons: string[];
}

const UI_ON = Color3.fromRGB(48, 128, 76);

function uiPing(pitch: number, volume = 0.2) {
  const s = new Instance("Sound");
  s.SoundId = "rbxasset://sounds/clickfast.wav";
  s.Volume = volume;
  s.PlaybackSpeed = pitch;
  s.Parent = SoundService;
  s.Play();
  s.Ended.Once(() => s.Destroy());
}

function Btn({ text, size, pos, onClick, bg, fg }: { text: string; size: UDim2; pos?: UDim2; onClick: () => void; bg?: Color3; fg?: Color3 }) {
  return (
    <textbutton
      Size={size}
      Position={pos}
      BackgroundColor3={bg ?? Color3.fromRGB(36, 41, 50)}
      BorderSizePixel={1}
      BorderColor3={LINE}
      Font={Enum.Font.GothamMedium}
      Text={text}
      TextSize={11}
      TextColor3={fg ?? INK}
      Event={{ Activated: onClick }}
    />
  );
}

export function ModerationPanel({ onClose }: { onClose: () => void }) {
  const scale = useScale(900, 560, 0.5, 1.05);
  const [advanced, setAdvanced] = useState(false);
  const [tab, setTab] = useState<Tab>("queue");
  const [backend, setBackend] = useState("...");
  const [acEnabled, setAcEnabled] = useState(true);
  const [reports, setReports] = useState<PlayerReport[]>([]);
  const [audit, setAudit] = useState<AuditLogEntry[]>([]);
  const [banWave, setBanWave] = useState<BanWaveItem[]>([]);
  const [target, setTarget] = useState<Player | undefined>(Players.GetPlayers()[0]);
  const [targetProtected, setTargetProtected] = useState(false);
  const [targetBan, setTargetBan] = useState<BanRecord>();
  const [history, setHistory] = useState<ModerationCase[]>([]);
  const [flags, setFlags] = useState<AntiCheatFlag[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [announceText, setAnnounceText] = useState("");
  const [joinQuery, setJoinQuery] = useState("");
  const [status, setStatus] = useState("");
  const [hideAdmin, setHideAdmin] = useState(true);
  const [announceAction, setAnnounceAction] = useState(false);
  const [serverOnly, setServerOnly] = useState(false);
  const [banDuration, setBanDuration] = useState<number>(86400);
  const [cmdLine, setCmdLine] = useState("");

  const invoke = (action: string, payload?: unknown) => {
    const remote = ReplicatedStorage.FindFirstChild("ModerationRemotes")?.FindFirstChild("StaffQuery") as RemoteFunction | undefined;
    if (!remote) return undefined;
    const [ok, res] = pcall(() => remote.InvokeServer(action, payload) as Record<string, unknown>);
    return ok ? res : undefined;
  };

  const refresh = () => {
    task.spawn(() => {
      const res = invoke("overview");
      if (!res || res.ok !== true) return setStatus("Denied");
      setBackend(tostring(res.backend ?? "memory"));
      setAcEnabled(res.acEnabled !== false);
      setReports((res.reports as PlayerReport[] | undefined) ?? []);
      setAudit((res.audit as AuditLogEntry[] | undefined) ?? []);
      setBanWave((res.banWave as BanWaveItem[] | undefined) ?? []);
    });
  };

  const loadDossier = (p: Player) => {
    setTarget(p);
    task.spawn(() => {
      const res = invoke("dossier", p.UserId);
      if (!res || res.ok !== true) return;
      setTargetProtected(res.protectedUser === true);
      setTargetBan(res.ban as BanRecord | undefined);
      setHistory((res.history as ModerationCase[] | undefined) ?? []);
      setFlags((res.flags as AntiCheatFlag[] | undefined) ?? []);
    });
  };

  const act = (kind: ModActionType, durationSeconds?: number, overrideReason?: string) => {
    if (!target) return;
    uiPing(kind === "kick" || kind === "ban" || kind === "tempban" ? 0.75 : 1.15);
    task.spawn(() => {
      const rText = overrideReason ?? noteInput;
      const res = invoke("act", {
        targetId: target.UserId,
        targetName: target.Name,
        kind,
        reason: rText.size() > 0 ? rText : `${kind} via console`,
        durationSeconds,
        hideAdmin,
        announce: announceAction,
        serverOnly,
      });
      setStatus(tostring(res?.message ?? "Done"));
      setNoteInput("");
      loadDossier(target);
      refresh();
    });
  };

  const runCmdLine = () => {
    const raw = cmdLine.sub(1, 200);
    setCmdLine("");
    if (raw.size() === 0) return;
    const clean = raw.sub(1, 1) === ";" ? raw.sub(2) : raw;
    const parts = clean.split(" ");
    const verb = (parts[0] ?? "").lower();
    const rest = parts.filter((_, idx) => idx > 0).join(" ");
    if (verb === "warn") act("warn", undefined, rest);
    else if (verb === "kick") act("kick", undefined, rest);
    else if (verb === "ban") act("ban", undefined, rest);
    else if (verb === "tempban") act("tempban", banDuration, rest);
    else if (verb === "unban") act("unban", undefined, rest);
    else if (verb === "note") act("note", undefined, rest);
    else if (verb === "wave") runWave();
    else if (verb === "ac" && rest.lower() === "on" && !acEnabled) toggleAc();
    else if (verb === "ac" && rest.lower() === "off" && acEnabled) toggleAc();
    else setStatus(`Unknown cmd: ;${verb}`);
  };

  const triage = (reportId: string, state: "resolved" | "dismissed") => {
    task.spawn(() => {
      invoke("triage", { reportId, status: state });
      refresh();
    });
  };

  const toggleAc = () => {
    task.spawn(() => {
      const res = invoke("toggle_ac", !acEnabled);
      if (res && res.ok === true) {
        setAcEnabled(res.acEnabled !== false);
        setStatus(tostring(res.message ?? ""));
      }
    });
  };

  const runWave = () => {
    task.spawn(() => {
      const res = invoke("execute_wave");
      setStatus(tostring(res?.message ?? ""));
      refresh();
    });
  };

  const sendAnnounce = (global: boolean) => {
    task.spawn(() => {
      const res = invoke("announce", { text: announceText, global });
      setStatus(tostring(res?.message ?? ""));
      if (res?.ok === true) setAnnounceText("");
    });
  };

  const joinUser = () => {
    task.spawn(() => {
      const res = invoke("join_user", joinQuery);
      setStatus(tostring(res?.message ?? ""));
    });
  };

  useEffect(() => {
    refresh();
    if (target) loadDossier(target);
  }, []);

  const tabs: [Tab, string][] = advanced
    ? [
        ["queue", `Reports / Calls (${reports.filter((r) => r.status === "open").size()})`],
        ["user", "User Admin"],
        ["ac", `Anti-Cheat (${banWave.size()})`],
        ["global", "Server / Global"],
        ["audit", "Audit Log"],
        ["banland", "Banland"],
      ]
    : [
        ["queue", `Queue (${reports.filter((r) => r.status === "open").size()})`],
        ["user", "Players"],
      ];

  return (
    <screengui key="ModerationPanel" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={12}>
      <frame
        AnchorPoint={new Vector2(0.5, 0.5)}
        Position={UDim2.fromScale(0.5, 0.5)}
        Size={UDim2.fromOffset(advanced ? 800 : 540, advanced ? 480 : 380)}
        BackgroundColor3={SHEET}
        BorderSizePixel={1}
        BorderColor3={LINE}
        Active={true}
      >
        <uiscale Scale={scale} />

        {/* Classic Admin Header */}
        <frame Size={new UDim2(1, 0, 0, 28)} BackgroundColor3={HEADER} BorderSizePixel={0}>
          <textlabel
            Position={UDim2.fromOffset(8, 0)}
            Size={new UDim2(1, -240, 1, 0)}
            BackgroundTransparency={1}
            Font={Enum.Font.GothamBold}
            Text={`Moderation  |  store=${backend}  |  ac=${acEnabled ? "ON" : "OFF"}`}
            TextSize={12}
            TextColor3={new Color3(1, 1, 1)}
            TextXAlignment={Enum.TextXAlignment.Left}
          />
          <Btn
            text={advanced ? "Simple" : "Advanced"}
            size={UDim2.fromOffset(72, 20)}
            pos={new UDim2(1, -162, 0, 4)}
            onClick={() => {
              setAdvanced((v) => !v);
              setTab("queue");
            }}
          />
          <Btn text="Refresh" size={UDim2.fromOffset(58, 20)} pos={new UDim2(1, -86, 0, 4)} onClick={refresh} />
          <Btn text="X" size={UDim2.fromOffset(22, 20)} pos={new UDim2(1, -25, 0, 4)} onClick={onClose} />
        </frame>

        {/* Tab Strip */}
        <frame Position={UDim2.fromOffset(8, 34)} Size={new UDim2(1, -16, 0, 24)} BackgroundTransparency={1}>
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
          {tabs.map(([id, label]) => (
            <Btn
              key={id}
              text={label}
              size={UDim2.fromOffset(122, 22)}
              bg={tab === id ? PANEL : ROW_ALT}
              fg={tab === id ? LINK : INK}
              onClick={() => setTab(id)}
            />
          ))}
          <textlabel Size={UDim2.fromOffset(180, 22)} BackgroundTransparency={1} Font={Enum.Font.RobotoMono} Text={status} TextSize={10} TextColor3={WARN_RED} TextXAlignment={Enum.TextXAlignment.Left} />
        </frame>

        {/* Body */}
        <frame Position={UDim2.fromOffset(8, 64)} Size={new UDim2(1, -16, 1, -72)} BackgroundColor3={PANEL} BorderSizePixel={1} BorderColor3={LINE}>
          {tab === "queue" && (
            <scrollingframe Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
              <uilistlayout Padding={new UDim(0, 2)} />
              {reports.size() === 0 && (
                <textlabel Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1} Font={Enum.Font.RobotoMono} Text="  No reports or modcalls." TextSize={11} TextColor3={MUTED} TextXAlignment={Enum.TextXAlignment.Left} />
              )}
              {reports.map((r, i) => (
                <frame key={r.id} Size={new UDim2(1, 0, 0, 44)} BackgroundColor3={i % 2 === 0 ? PANEL : ROW_ALT} BorderSizePixel={0}>
                  <textlabel
                    Position={UDim2.fromOffset(6, 3)}
                    Size={new UDim2(1, -140, 0, 16)}
                    BackgroundTransparency={1}
                    Font={Enum.Font.RobotoMono}
                    Text={`${r.kind === "modcall" ? "[MODCALL]" : "[REPORT]"} ${r.id} | ${r.reporterName} -> ${r.targetName} | ${r.category} | ${r.status}`}
                    TextSize={10}
                    TextColor3={r.kind === "modcall" ? WARN_RED : INK}
                    TextXAlignment={Enum.TextXAlignment.Left}
                  />
                  <textlabel
                    Position={UDim2.fromOffset(6, 21)}
                    Size={new UDim2(1, -140, 0, 18)}
                    BackgroundTransparency={1}
                    Font={Enum.Font.Gotham}
                    Text={r.note}
                    TextSize={11}
                    TextColor3={MUTED}
                    TextXAlignment={Enum.TextXAlignment.Left}
                  />
                  {r.status === "open" && (
                    <>
                      <Btn text="Resolve" size={UDim2.fromOffset(58, 20)} pos={new UDim2(1, -124, 0, 12)} onClick={() => triage(r.id, "resolved")} />
                      <Btn text="Dismiss" size={UDim2.fromOffset(58, 20)} pos={new UDim2(1, -62, 0, 12)} onClick={() => triage(r.id, "dismissed")} />
                    </>
                  )}
                </frame>
              ))}
            </scrollingframe>
          )}

          {tab === "user" && (
            <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
              <scrollingframe Size={new UDim2(0, 148, 1, 0)} BackgroundColor3={ROW_ALT} BorderSizePixel={1} BorderColor3={LINE} ScrollBarThickness={3} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
                <uilistlayout Padding={new UDim(0, 2)} />
                {Players.GetPlayers().map((p) => (
                  <Btn key={p.UserId} text={p.Name} size={new UDim2(1, 0, 0, 24)} bg={target === p ? HEADER : PANEL} fg={target === p ? new Color3(1, 1, 1) : INK} onClick={() => loadDossier(p)} />
                ))}
              </scrollingframe>

              <frame Position={UDim2.fromOffset(154, 0)} Size={new UDim2(1, -154, 1, 0)} BackgroundTransparency={1}>
                <uipadding PaddingTop={new UDim(0, 4)} PaddingLeft={new UDim(0, 6)} PaddingRight={new UDim(0, 6)} />
                {targetProtected && (
                  <frame Size={new UDim2(1, 0, 0, 20)} BackgroundColor3={PROTECTED_BG} BorderSizePixel={0}>
                    <textlabel Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} Font={Enum.Font.GothamBold} Text="This user is a Protected User" TextSize={11} TextColor3={new Color3(1, 1, 1)} />
                  </frame>
                )}
                <textlabel
                  Position={UDim2.fromOffset(0, targetProtected ? 22 : 2)}
                  Size={new UDim2(1, 0, 0, 18)}
                  BackgroundTransparency={1}
                  Font={Enum.Font.RobotoMono}
                  Text={target ? `User: ${target.Name} (ID: ${target.UserId}) | Ban: ${targetBan ? targetBan.reason : "OK"}` : "Select user"}
                  TextSize={11}
                  TextColor3={INK}
                  TextXAlignment={Enum.TextXAlignment.Left}
                />
                <textbox
                  Position={UDim2.fromOffset(0, targetProtected ? 42 : 22)}
                  Size={new UDim2(1, 0, 0, 24)}
                  BackgroundColor3={PANEL}
                  BorderSizePixel={1}
                  BorderColor3={LINE}
                  Font={Enum.Font.Gotham}
                  Text={noteInput}
                  PlaceholderText="Note / reason..."
                  TextSize={11}
                  TextColor3={INK}
                  ClearTextOnFocus={false}
                  Change={{ Text: (b) => b.Text !== noteInput && setNoteInput(b.Text.sub(1, 200)) }}
                />
                <frame Position={UDim2.fromOffset(0, targetProtected ? 70 : 50)} Size={new UDim2(1, 0, 0, 22)} BackgroundTransparency={1}>
                  <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
                  <Btn text="Note" size={UDim2.fromOffset(48, 22)} onClick={() => act("note")} />
                  <Btn text="Srv Note" size={UDim2.fromOffset(58, 22)} onClick={() => act("server_note")} />
                  <Btn text="Warn" size={UDim2.fromOffset(48, 22)} onClick={() => act("warn")} />
                  <Btn text="Kick" size={UDim2.fromOffset(48, 22)} bg={WARN_RED} fg={new Color3(1, 1, 1)} onClick={() => act("kick")} />
                  {advanced && (
                    <>
                      <Btn text="Temp Ban" size={UDim2.fromOffset(62, 22)} bg={WARN_RED} fg={new Color3(1, 1, 1)} onClick={() => act("tempban", banDuration)} />
                      <Btn text="Perm Ban" size={UDim2.fromOffset(62, 22)} bg={WARN_RED} fg={new Color3(1, 1, 1)} onClick={() => act("ban")} />
                      <Btn text="Unban" size={UDim2.fromOffset(50, 22)} onClick={() => act("unban")} />
                    </>
                  )}
                </frame>

                {advanced && (
                  <frame Position={UDim2.fromOffset(0, targetProtected ? 96 : 76)} Size={new UDim2(1, 0, 0, 22)} BackgroundTransparency={1}>
                    <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 4)} />
                    <Btn text={hideAdmin ? "Hide: ON" : "Hide: OFF"} size={UDim2.fromOffset(70, 20)} bg={hideAdmin ? UI_ON : ROW_ALT} onClick={() => setHideAdmin((v) => !v)} />
                    <Btn text={announceAction ? "Announce: ON" : "Announce: OFF"} size={UDim2.fromOffset(92, 20)} bg={announceAction ? UI_ON : ROW_ALT} onClick={() => setAnnounceAction((v) => !v)} />
                    <Btn text={serverOnly ? "SrvBan: ON" : "SrvBan: OFF"} size={UDim2.fromOffset(82, 20)} bg={serverOnly ? UI_ON : ROW_ALT} onClick={() => setServerOnly((v) => !v)} />
                    <Btn text="1h" size={UDim2.fromOffset(30, 20)} bg={banDuration === 3600 ? HEADER : ROW_ALT} onClick={() => setBanDuration(3600)} />
                    <Btn text="1d" size={UDim2.fromOffset(30, 20)} bg={banDuration === 86400 ? HEADER : ROW_ALT} onClick={() => setBanDuration(86400)} />
                    <Btn text="7d" size={UDim2.fromOffset(30, 20)} bg={banDuration === 604800 ? HEADER : ROW_ALT} onClick={() => setBanDuration(604800)} />
                  </frame>
                )}

                {/* User Log + AC Flags Table */}
                <scrollingframe Position={UDim2.fromOffset(0, (targetProtected ? 98 : 78) + (advanced ? 26 : 0))} Size={new UDim2(1, 0, 1, -((targetProtected ? 102 : 82) + (advanced ? 54 : 0)))} BackgroundColor3={SHEET} BorderSizePixel={1} BorderColor3={LINE} ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
                  <uilistlayout Padding={new UDim(0, 1)} />
                  {history.map((c, i) => (
                    <textlabel
                      key={c.id}
                      Size={new UDim2(1, 0, 0, 18)}
                      BackgroundColor3={i % 2 === 0 ? PANEL : ROW_ALT}
                      BorderSizePixel={0}
                      Font={Enum.Font.RobotoMono}
                      Text={` ${c.action.upper()} | ${c.actorName} | ${c.reason} [${c.serverId}]`}
                      TextSize={10}
                      TextColor3={c.action === "ac_flag" ? WARN_RED : INK}
                      TextXAlignment={Enum.TextXAlignment.Left}
                    />
                  ))}
                  {flags.size() === 0 && history.size() === 0 && (
                    <textlabel Size={new UDim2(1, 0, 0, 22)} BackgroundTransparency={1} Font={Enum.Font.RobotoMono} Text="  No logs recorded." TextSize={10} TextColor3={MUTED} TextXAlignment={Enum.TextXAlignment.Left} />
                  )}
                </scrollingframe>

                {advanced && (
                  <frame AnchorPoint={new Vector2(0, 1)} Position={UDim2.fromScale(0, 1)} Size={new UDim2(1, 0, 0, 24)} BackgroundColor3={PANEL} BorderSizePixel={1} BorderColor3={LINE}>
                    <textbox
                      Position={UDim2.fromOffset(6, 0)}
                      Size={new UDim2(1, -68, 1, 0)}
                      BackgroundTransparency={1}
                      Font={Enum.Font.RobotoMono}
                      Text={cmdLine}
                      PlaceholderText=";warn / ;kick / ;tempban / ;ban / ;note / ;wave / ;ac off"
                      TextSize={10}
                      TextColor3={INK}
                      TextXAlignment={Enum.TextXAlignment.Left}
                      ClearTextOnFocus={false}
                      Change={{ Text: (b) => b.Text !== cmdLine && setCmdLine(b.Text.sub(1, 160)) }}
                      Event={{ FocusLost: (_b, enter) => enter && runCmdLine() }}
                    />
                    <Btn text="Run" size={UDim2.fromOffset(54, 20)} pos={new UDim2(1, -56, 0, 2)} bg={HEADER} fg={new Color3(1, 1, 1)} onClick={runCmdLine} />
                  </frame>
                )}
              </frame>
            </frame>
          )}

          {tab === "ac" && (
            <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
              <uipadding PaddingTop={new UDim(0, 8)} PaddingLeft={new UDim(0, 8)} PaddingRight={new UDim(0, 8)} />
              <Btn text={acEnabled ? "Disable AC (This Server)" : "Enable AC (This Server)"} size={UDim2.fromOffset(190, 26)} onClick={toggleAc} />
              <Btn text={`Execute Ban Wave (${banWave.size()})`} size={UDim2.fromOffset(180, 26)} pos={UDim2.fromOffset(200, 0)} bg={WARN_RED} fg={new Color3(1, 1, 1)} onClick={runWave} />
              <scrollingframe Position={UDim2.fromOffset(0, 34)} Size={new UDim2(1, 0, 1, -40)} BackgroundColor3={SHEET} BorderSizePixel={1} BorderColor3={LINE} ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
                <uilistlayout Padding={new UDim(0, 2)} />
                {banWave.size() === 0 && (
                  <textlabel Size={new UDim2(1, 0, 0, 24)} BackgroundTransparency={1} Font={Enum.Font.RobotoMono} Text="  Ban wave queue is empty." TextSize={10} TextColor3={MUTED} TextXAlignment={Enum.TextXAlignment.Left} />
                )}
                {banWave.map((b) => (
                  <textlabel key={b.userId} Size={new UDim2(1, 0, 0, 20)} BackgroundColor3={PANEL} Font={Enum.Font.RobotoMono} Text={`  ${b.userName} (${b.userId}) | score=${b.score} | ${b.reasons.join(", ")}`} TextSize={10} TextColor3={WARN_RED} TextXAlignment={Enum.TextXAlignment.Left} />
                ))}
              </scrollingframe>
            </frame>
          )}

          {tab === "global" && (
            <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
              <uipadding PaddingTop={new UDim(0, 10)} PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
              <textlabel Size={new UDim2(1, 0, 0, 16)} BackgroundTransparency={1} Font={Enum.Font.GothamBold} Text="Announcement" TextSize={12} TextColor3={INK} TextXAlignment={Enum.TextXAlignment.Left} />
              <textbox Position={UDim2.fromOffset(0, 20)} Size={new UDim2(1, 0, 0, 26)} BackgroundColor3={PANEL} BorderSizePixel={1} BorderColor3={LINE} Text={announceText} PlaceholderText="Message..." TextSize={12} TextColor3={INK} Font={Enum.Font.Gotham} ClearTextOnFocus={false} Change={{ Text: (b) => b.Text !== announceText && setAnnounceText(b.Text.sub(1, 180)) }} />
              <Btn text="This Server" size={UDim2.fromOffset(100, 24)} pos={UDim2.fromOffset(0, 52)} onClick={() => sendAnnounce(false)} />
              <Btn text="All Servers (Global)" size={UDim2.fromOffset(140, 24)} pos={UDim2.fromOffset(108, 52)} bg={HEADER} fg={new Color3(1, 1, 1)} onClick={() => sendAnnounce(true)} />

              <textlabel Position={UDim2.fromOffset(0, 96)} Size={new UDim2(1, 0, 0, 16)} BackgroundTransparency={1} Font={Enum.Font.GothamBold} Text="Join Player Across Servers (Username or UserId)" TextSize={12} TextColor3={INK} TextXAlignment={Enum.TextXAlignment.Left} />
              <textbox Position={UDim2.fromOffset(0, 116)} Size={UDim2.fromOffset(260, 26)} BackgroundColor3={PANEL} BorderSizePixel={1} BorderColor3={LINE} Text={joinQuery} PlaceholderText="username or user id" TextSize={12} TextColor3={INK} Font={Enum.Font.RobotoMono} ClearTextOnFocus={false} Change={{ Text: (b) => b.Text !== joinQuery && setJoinQuery(b.Text) }} />
              <Btn text="Join Server" size={UDim2.fromOffset(96, 26)} pos={UDim2.fromOffset(268, 116)} bg={HEADER} fg={new Color3(1, 1, 1)} onClick={joinUser} />
            </frame>
          )}

          {tab === "banland" && (
            <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
              <textlabel Size={new UDim2(1, 0, 0, 26)} BackgroundTransparency={1} Font={Enum.Font.GothamBold} Text={target ? `BANLAND // ${target.Name}` : "BANLAND // NO PLAYER"} TextSize={16} TextColor3={targetBan ? WARN_RED : INK} TextXAlignment={Enum.TextXAlignment.Left} />
              <textlabel Position={UDim2.fromOffset(0, 34)} Size={new UDim2(1, 0, 0, 34)} BackgroundColor3={targetBan ? PROTECTED_BG : PANEL} BorderSizePixel={1} BorderColor3={LINE} Font={Enum.Font.RobotoMono} Text={targetBan ? `ACTIVE  ${targetBan.reason}  •  ${targetBan.expiresAt === 0 ? "PERMANENT" : "UNTIL " + tostring(targetBan.expiresAt)}` : "CLEAR // NO ACTIVE BAN"} TextSize={11} TextColor3={targetBan ? new Color3(1, 1, 1) : UI_ON} TextXAlignment={Enum.TextXAlignment.Left} />
              <Btn text="Temp Ban" size={UDim2.fromOffset(120, 30)} pos={UDim2.fromOffset(0, 82)} bg={HEADER} fg={new Color3(1, 1, 1)} onClick={() => act("tempban", banDuration)} />
              <Btn text="Permanent Ban" size={UDim2.fromOffset(120, 30)} pos={UDim2.fromOffset(128, 82)} bg={WARN_RED} fg={new Color3(1, 1, 1)} onClick={() => act("ban")} />
              <Btn text="Unban" size={UDim2.fromOffset(120, 30)} pos={UDim2.fromOffset(256, 82)} bg={UI_ON} fg={new Color3(1, 1, 1)} onClick={() => act("unban")} />
            </frame>
          )}

          {tab === "audit" && (
            <scrollingframe Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} BorderSizePixel={0} ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
              <uilistlayout Padding={new UDim(0, 1)} />
              {audit.map((a, i) => (
                <textlabel key={a.id} Size={new UDim2(1, 0, 0, 18)} BackgroundColor3={i % 2 === 0 ? PANEL : ROW_ALT} BorderSizePixel={0} Font={Enum.Font.RobotoMono} Text={` [${a.serverId}] ${a.actorName}(${a.actorRole}) -> ${a.action} ${a.targetName ?? ""}: ${a.detail}`} TextSize={10} TextColor3={INK} TextXAlignment={Enum.TextXAlignment.Left} />
              ))}
            </scrollingframe>
          )}
        </frame>
      </frame>
    </screengui>
  );
}
