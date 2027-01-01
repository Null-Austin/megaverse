import React, { useEffect, useMemo, useRef, useState } from "@rbxts/react";
import { Players, ReplicatedStorage, UserInputService } from "@rbxts/services";
import { AdminController, type AdminCommandDef } from "./admin-gui";
import { UtgController } from "./utg-gui";
import {
  BG_BASE,
  BG_ELEVATED,
  BG_SURFACE,
  BLUE,
  BORDER,
  CORNER_CTRL,
  FONT_BODY,
  FONT_MONO,
  GOLD,
  GREEN,
  GREY,
  MUTED,
  playUiSound,
  PUTTY,
  RED,
  WHITE,
} from "../common/theme";
import { Badge, Button, CornerTicks, Label, ModalShell, Panel, ScrollList, Sheen, TabBar, TextInput } from "../common/widgets";
import { useScale } from "../components/use-scale";

interface BuiltinCmd {
  id: string;
  usage: string;
  description: string;
  permission: string;
  category: string;
}

const MOD_BUILTINS: BuiltinCmd[] = [
  { id: "commands", usage: ";commands", description: "Open the command catalog window.", permission: "moderator", category: "system" },
  { id: "utg", usage: ";utg", description: "Open the staff admin-abuse / trolling presets GUI.", permission: "moderator", category: "system" },
  { id: "warn", usage: ";warn <player> <reason>", description: "Issue a recorded warning.", permission: "moderator", category: "moderation" },
  { id: "kick", usage: ";kick <player> <reason>", description: "Remove a player from this server.", permission: "moderator", category: "moderation" },
  { id: "tempban", usage: ";tempban <player> <hours> <reason>", description: "Temporary persisted ban.", permission: "moderator", category: "moderation" },
  { id: "ban", usage: ";ban <player> <reason>", description: "Permanent persisted ban.", permission: "admin", category: "moderation" },
  { id: "unban", usage: ";unban <userId> <reason>", description: "Remove an active ban record.", permission: "admin", category: "moderation" },
  { id: "note", usage: ";note <player> <text>", description: "Attach a staff note to a player.", permission: "moderator", category: "moderation" },
  { id: "wave", usage: ";wave", description: "Process queued anti-cheat ban wave.", permission: "admin", category: "moderation" },
  { id: "ac", usage: ";ac <on|off>", description: "Toggle anti-cheat enforcement on this server.", permission: "admin", category: "moderation" },
];

type Listener = () => void;

interface ConsoleState {
  barOpen: boolean;
  catalogOpen: boolean;
  prefill: string;
  status: string;
  statusOk: boolean;
}

const state: ConsoleState = {
  barOpen: false,
  catalogOpen: false,
  prefill: "",
  status: "",
  statusOk: true,
};

const listeners = new Set<Listener>();
const emit = () => listeners.forEach((fn) => fn());

let statusTimer: thread | undefined;
function setStatus(msg: string, ok = true) {
  state.status = msg;
  state.statusOk = ok;
  emit();
  if (statusTimer) task.cancel(statusTimer);
  statusTimer = task.delay(3.2, () => {
    state.status = "";
    emit();
  });
}

function findPlayer(partial: string): Player | undefined {
  const q = partial.lower();
  if (q === "me" || q === "@me") return Players.LocalPlayer;
  const all = Players.GetPlayers();
  return all.find((p) => p.Name.lower() === q) ?? all.find((p) => p.Name.lower().sub(1, q.size()) === q || p.DisplayName.lower().sub(1, q.size()) === q);
}

function resolveTargetList(raw: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (name: string) => {
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  };
  for (const part of raw.split(",")) {
    const trimmed = part.gsub("^%s+", "")[0].gsub("%s+$", "")[0];
    if (trimmed === "") continue;
    const q = trimmed.lower();
    if (q === "me" || q === "@me") {
      add(Players.LocalPlayer.Name);
    } else if (q === "all" || q === "@all") {
      for (const p of Players.GetPlayers()) add(p.Name);
    } else if (q === "others" || q === "@others") {
      for (const p of Players.GetPlayers()) {
        if (p !== Players.LocalPlayer) add(p.Name);
      }
    } else {
      const p = findPlayer(trimmed);
      add(p ? p.Name : trimmed);
    }
  }
  return out;
}

function splitTokens(raw: string): string[] {
  const trimmed = raw.gsub("^%s+", "")[0].gsub("%s+$", "")[0];
  if (trimmed === "") return [];
  const out: string[] = [];
  for (const [tok] of string.gmatch(trimmed, "%S+")) {
    out.push(tostring(tok));
  }
  return out;
}

const COMMAND_ALIASES: Record<string, string> = {
  hp: "sethp",
  tp: "bring",
  gm: "become",
  jump: "jumpheight",
  cd: "cooldown",
  random: "randomtool",
};

function buildUsage(cmd: AdminCommandDef): string {
  const parts: string[] = [];
  if (cmd.options) {
    for (const [k, opt] of pairs(cmd.options)) {
      const isOptional = typeIs(opt, "table") && "optional" in opt && (opt as { optional?: boolean }).optional === true;
      parts.push(isOptional ? `[${k}]` : `<${k}>`);
    }
  }
  return parts.size() > 0 ? `;${cmd.id} ${parts.join(" ")}` : `;${cmd.id}`;
}

function dispatchModAction(cmd: string, rest: string[]): boolean {
  const folder = ReplicatedStorage.FindFirstChild("ModerationRemotes");
  const staffQuery = folder?.FindFirstChild("StaffQuery") as RemoteFunction | undefined;
  if (!staffQuery) {
    setStatus("Moderation service unavailable.", false);
    playUiSound("error");
    return true;
  }

  const runAsync = (action: string, payload: unknown, label: string) => {
    task.spawn(() => {
      const [ok, res] = pcall(() => staffQuery.InvokeServer(action, payload) as { ok: boolean; message: string });
      if (!ok) {
        setStatus(`${label} failed.`, false);
        playUiSound("error");
        return;
      }
      setStatus(res.message, res.ok);
      playUiSound(res.ok ? "confirm" : "error");
    });
  };

  if (cmd === "wave") {
    runAsync("execute_wave", undefined, "wave");
    return true;
  }
  if (cmd === "ac") {
    const toggle = (rest[0] ?? "").lower();
    if (toggle !== "on" && toggle !== "off") {
      setStatus("Usage: ;ac <on|off>", false);
      return true;
    }
    runAsync("toggle_ac", toggle === "on", "ac");
    return true;
  }
  if (cmd === "unban") {
    const uid = tonumber(rest[0] ?? "");
    if (uid === undefined) {
      setStatus("Usage: ;unban <userId> <reason>", false);
      return true;
    }
    const reason = rest.size() > 1 ? rest.filter((_, i) => i >= 1).join(" ") : "Appeal approved";
    runAsync("act", { kind: "unban", targetId: uid, targetName: tostring(uid), reason }, "unban");
    return true;
  }

  const targetArg = rest[0];
  if (!targetArg) {
    setStatus(`Usage: ;${cmd} <player> <reason>`, false);
    return true;
  }
  const target = findPlayer(targetArg);
  if (!target) {
    setStatus(`Player '${targetArg}' not found.`, false);
    playUiSound("error");
    return true;
  }

  if (cmd === "tempban") {
    const hrs = tonumber(rest[1] ?? "24") ?? 24;
    const reason = rest.size() > 2 ? rest.filter((_, i) => i >= 2).join(" ") : "Rule violation";
    runAsync("act", { kind: "tempban", targetId: target.UserId, targetName: target.Name, durationSeconds: hrs * 3600, reason }, "tempban");
    return true;
  }

  const reason = rest.size() > 1 ? rest.filter((_, i) => i >= 1).join(" ") : cmd === "note" ? "" : "Staff action";
  runAsync("act", { kind: cmd, targetId: target.UserId, targetName: target.Name, reason }, cmd);
  return true;
}

export const CommandConsoleController = {
  openBar(prefill = "") {
    state.barOpen = true;
    state.prefill = prefill;
    emit();
  },
  closeBar() {
    state.barOpen = false;
    state.prefill = "";
    emit();
  },
  toggleBar() {
    state.barOpen = !state.barOpen;
    if (!state.barOpen) state.prefill = "";
    emit();
  },
  openCommandsGui() {
    state.catalogOpen = true;
    emit();
  },
  closeCommandsGui() {
    state.catalogOpen = false;
    emit();
  },
  executeRaw(rawLine: string): boolean {
    const trimmed = rawLine.gsub("^%s+", "")[0].gsub("%s+$", "")[0];
    if (trimmed.sub(1, 1) !== ";") return false;
    const body = trimmed.sub(2);
    const tokens = splitTokens(body);
    if (tokens.size() === 0) return true;

    const typedCmd = tokens[0].lower();
    const cmd = COMMAND_ALIASES[typedCmd] ?? typedCmd;
    const rest = tokens.filter((_, i) => i >= 1);

    if (cmd === "commands" || cmd === "cmds" || cmd === "help") {
      CommandConsoleController.openCommandsGui();
      setStatus("Opened command catalog.", true);
      playUiSound("confirm");
      return true;
    }

    if (cmd === "utg" || cmd === "troll") {
      UtgController.toggle();
      setStatus("Toggled UTG panel.", true);
      playUiSound("confirm");
      return true;
    }

    if (cmd === "warn" || cmd === "kick" || cmd === "tempban" || cmd === "ban" || cmd === "unban" || cmd === "note" || cmd === "wave" || cmd === "ac") {
      return dispatchModAction(cmd, rest);
    }

    // Match any registered server AdminCommandDef dynamically
    const snap = AdminController.getSnapshot();
    const match = snap.commands.find((c) => c.id.lower() === cmd || c.name.lower() === cmd);
    if (!match) {
      setStatus(`Unknown command ';${cmd}'. Try ;commands`, false);
      playUiSound("error");
      return true;
    }

    // Map positional tokens onto spec.options keys
    const args: Record<string, unknown> = {};
    let idx = 0;
    if (match.options) {
      for (const [k, opt] of pairs(match.options)) {
        const val = rest[idx];
        if (val !== undefined) {
          const optType = typeIs(opt, "table") && "type" in opt ? (opt as { type?: string }).type : undefined;
          if (optType === "player" || optType === "players") {
            let targetRaw = val;
            if (optType === "players") {
              while (idx + 1 < rest.size()) {
                const nextTok = rest[idx + 1];
                if (targetRaw.sub(targetRaw.size(), targetRaw.size()) === "," || nextTok.sub(1, 1) === ",") {
                  targetRaw = `${targetRaw}${nextTok}`;
                  idx += 1;
                } else {
                  break;
                }
              }
            }
            const resolved = resolveTargetList(targetRaw);
            args[k] = optType === "players" ? resolved : resolved[0] ?? val;
          } else if (optType === "number") {
            args[k] = tonumber(val) ?? val;
          } else if (optType === "boolean") {
            args[k] = val.lower() === "true" || val === "1" || val.lower() === "on";
          } else {
            // Last text arg swallows remaining tokens
            args[k] = rest.filter((_, i) => i >= idx).join(" ");
          }
          idx += 1;
        }
      }
    }

    const adminFolder = ReplicatedStorage.FindFirstChild("AdminRemotes");
    const adminEvent = adminFolder?.FindFirstChild("AdminCommandEvent") as RemoteEvent | undefined;
    if (!adminEvent) {
      setStatus("Admin bridge unavailable.", false);
      playUiSound("error");
      return true;
    }

    adminEvent.FireServer(match.id, args);
    setStatus(`Ran ;${match.id}`, true);
    playUiSound("confirm");
    return true;
  },
};

export function CommandConsole() {
  const [, redraw] = useState(0);
  const [adminSnap, setAdminSnap] = useState(() => AdminController.getSnapshot());
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("all");
  const boxRef = useRef<TextBox>();
  const scale = useScale(920, 560, 0.62, 1.08);

  useEffect(() => {
    const fn = () => redraw((n) => n + 1);
    listeners.add(fn);
    const unsub = AdminController.subscribeState(() => setAdminSnap(AdminController.getSnapshot()));
    return () => {
      listeners.delete(fn);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (state.barOpen) {
      setInput(state.prefill);
      task.defer(() => boxRef.current?.CaptureFocus());
    }
  }, [state.barOpen, state.prefill]);

  const authorized = adminSnap.commands.size() > 0 && adminSnap.userPermission.lower() !== "user";

  const catalog = useMemo<BuiltinCmd[]>(() => {
    if (!authorized) return [];
    const mapped: BuiltinCmd[] = adminSnap.commands.map((c) => ({
      id: c.id,
      usage: buildUsage(c),
      description: c.description,
      permission: c.permission,
      category: c.category ?? "players",
    }));
    const seen = new Set<string>(mapped.map((m) => m.id));
    const extras = MOD_BUILTINS.filter((b) => !seen.has(b.id));
    return [...extras, ...mapped];
  }, [authorized, adminSnap.commands]);

  // Ghost autofill suggestion (MDRT BackText style)
  const ghost = useMemo(() => {
    const q = input.gsub("^;", "")[0].lower();
    if (q === "") return "";
    const first = splitTokens(q)[0] ?? "";
    if (first === "") return "";
    const hit = catalog.find((c) => c.id.lower().sub(1, first.size()) === first);
    return hit ? hit.usage : "";
  }, [input, catalog]);

  // Tab completion inside command bar
  useEffect(() => {
    if (!state.barOpen) return;
    const conn = UserInputService.InputBegan.Connect((io) => {
      if (io.KeyCode === Enum.KeyCode.Escape) {
        CommandConsoleController.closeBar();
      } else if (io.KeyCode === Enum.KeyCode.Tab && ghost !== "") {
        const cmdOnly = splitTokens(ghost)[0];
        setInput(`${cmdOnly} `);
        task.defer(() => {
          const tb = boxRef.current;
          if (tb) {
            tb.CaptureFocus();
            tb.CursorPosition = cmdOnly.size() + 2;
          }
        });
      }
    });
    return () => conn.Disconnect();
  }, [state.barOpen, ghost]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    catalog.forEach((c) => set.add(c.category));
    const out = ["all"];
    set.forEach((v) => out.push(v));
    return out;
  }, [catalog]);

  if (!authorized) return undefined;

  const filtered = catalog.filter((c) => {
    if (cat !== "all" && c.category !== cat) return false;
    const q = search.lower();
    if (q === "") return true;
    return c.id.lower().find(q)[0] !== undefined || c.description.lower().find(q)[0] !== undefined;
  });

  return (
    <screengui key="CommandConsole" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={30} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      {/* MDRT-inspired Floating ';' Command Bar */}
      {(state.barOpen || state.status !== "") && (
        <frame
          AnchorPoint={new Vector2(0.5, 0)}
          Position={new UDim2(0.5, 0, 0, 52)}
          Size={UDim2.fromOffset(520, 72)}
          BackgroundTransparency={1}
        >
          <uiscale Scale={scale} />
          {state.barOpen && (
            <frame Size={new UDim2(1, 0, 0, 38)} BackgroundColor3={BG_BASE} BorderSizePixel={0}>
              <uicorner CornerRadius={CORNER_CTRL} />
              <uistroke Color={BLUE} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
              <CornerTicks color={BLUE} size={8} thickness={2} />
              <Sheen />

              <frame Size={new UDim2(0, 32, 1, 0)} BackgroundColor3={BG_ELEVATED} BorderSizePixel={0}>
                <Label text=";" size={UDim2.fromScale(1, 1)} color={GOLD} textSize={16} mono center />
              </frame>

              {/* Ghost autofill (BackText) */}
              {ghost !== "" && (
                <textlabel
                  Position={UDim2.fromOffset(42, 0)}
                  Size={new UDim2(1, -110, 1, 0)}
                  BackgroundTransparency={1}
                  Font={FONT_MONO}
                  Text={ghost.sub(2)}
                  TextSize={13}
                  TextColor3={MUTED}
                  TextXAlignment={Enum.TextXAlignment.Left}
                />
              )}

              <textbox
                ref={boxRef}
                Position={UDim2.fromOffset(42, 0)}
                Size={new UDim2(1, -110, 1, 0)}
                BackgroundTransparency={1}
                Font={FONT_MONO}
                Text={input}
                PlaceholderText="command arg... (try ;commands)"
                PlaceholderColor3={MUTED}
                TextColor3={WHITE}
                TextSize={13}
                TextXAlignment={Enum.TextXAlignment.Left}
                ClearTextOnFocus={false}
                Change={{ Text: (tb) => setInput(tb.Text) }}
                Event={{
                  FocusLost: (_tb, enterPressed) => {
                    if (enterPressed && input !== "") {
                      const line = input.sub(1, 1) === ";" ? input : `;${input}`;
                      CommandConsoleController.executeRaw(line);
                      setInput("");
                      CommandConsoleController.closeBar();
                    }
                  },
                }}
              />

              <Button
                text="RUN"
                size={UDim2.fromOffset(52, 26)}
                anchor={new Vector2(1, 0.5)}
                position={new UDim2(1, -6, 0.5, 0)}
                color={BLUE}
                borderColor={BLUE}
                textColor={BG_BASE}
                textSize={10}
                mono
                onClick={() => {
                  if (input === "") return;
                  const line = input.sub(1, 1) === ";" ? input : `;${input}`;
                  CommandConsoleController.executeRaw(line);
                  setInput("");
                  CommandConsoleController.closeBar();
                }}
              />
            </frame>
          )}

          {state.status !== "" && (
            <frame
              Position={UDim2.fromOffset(0, 42)}
              Size={new UDim2(1, 0, 0, 24)}
              BackgroundColor3={BG_SURFACE}
              BackgroundTransparency={0.1}
              BorderSizePixel={0}
            >
              <uicorner CornerRadius={CORNER_CTRL} />
              <uistroke Color={state.statusOk ? GREEN : RED} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
              <Label
                text={state.status}
                position={UDim2.fromOffset(10, 0)}
                size={new UDim2(1, -20, 1, 0)}
                color={state.statusOk ? GREEN : RED}
                textSize={11}
                mono
              />
            </frame>
          )}
        </frame>
      )}

      {/* ';commands' Catalog GUI in Megaverse Style */}
      {state.catalogOpen && (
        <ModalShell
          title="COMMANDS"
          accent={BLUE}
          size={UDim2.fromOffset(680, 430)}
          scale={scale}
          scrim={true}
          rightSlot={
            <Badge
              text={`${filtered.size()} CMDS`}
              color={GOLD}
              anchor={new Vector2(1, 0.5)}
              position={new UDim2(1, -44, 0.5, 0)}
              size={UDim2.fromOffset(72, 20)}
            />
          }
          onClose={() => CommandConsoleController.closeCommandsGui()}
        >
          <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
            <TextInput
              value={search}
              placeholder="Filter commands..."
              size={new UDim2(1, 0, 0, 30)}
              maxChars={60}
              onChange={setSearch}
            />
            <frame Position={UDim2.fromOffset(0, 36)} Size={new UDim2(1, 0, 0, 32)} BackgroundTransparency={1}>
              <TabBar
                tabs={categories.map((c) => ({ id: c, label: c, accent: c === "moderation" ? GOLD : BLUE }))}
                current={cat}
                onSelect={setCat}
                tabWidth={math.clamp(math.floor(640 / math.max(1, categories.size())) - 6, 76, 112)}
              />
            </frame>
            <ScrollList position={UDim2.fromOffset(0, 76)} size={new UDim2(1, 0, 1, -76)}>
              <uilistlayout Padding={new UDim(0, 5)} SortOrder={Enum.SortOrder.LayoutOrder} />
              {filtered.map((cmd, i) => (
                <Panel key={cmd.id} order={i} size={new UDim2(1, -6, 0, 52)} accentLeft={cmd.category === "moderation" ? GOLD : BLUE} padding={0}>
                  <textlabel
                    Position={UDim2.fromOffset(12, 6)}
                    Size={new UDim2(1, -170, 0, 18)}
                    BackgroundTransparency={1}
                    Font={FONT_MONO}
                    Text={cmd.usage}
                    TextSize={12}
                    TextColor3={WHITE}
                    TextXAlignment={Enum.TextXAlignment.Left}
                  />
                  <textlabel
                    Position={UDim2.fromOffset(12, 26)}
                    Size={new UDim2(1, -170, 0, 18)}
                    BackgroundTransparency={1}
                    Font={FONT_BODY}
                    Text={cmd.description}
                    TextSize={11}
                    TextColor3={PUTTY}
                    TextXAlignment={Enum.TextXAlignment.Left}
                  />
                  <Badge
                    text={cmd.permission.upper()}
                    color={cmd.permission === "admin" || cmd.permission === "developer" ? GOLD : GREY}
                    anchor={new Vector2(1, 0.5)}
                    position={new UDim2(1, -72, 0.5, 0)}
                    size={UDim2.fromOffset(74, 18)}
                  />
                  <Button
                    text="FILL"
                    size={UDim2.fromOffset(54, 26)}
                    anchor={new Vector2(1, 0.5)}
                    position={new UDim2(1, -10, 0.5, 0)}
                    color={BG_ELEVATED}
                    borderColor={BLUE}
                    textColor={BLUE}
                    textSize={10}
                    mono
                    onClick={() => {
                      CommandConsoleController.closeCommandsGui();
                      CommandConsoleController.openBar(`;${cmd.id} `);
                    }}
                  />
                </Panel>
              ))}
            </ScrollList>
          </frame>
        </ModalShell>
      )}
    </screengui>
  );
}
