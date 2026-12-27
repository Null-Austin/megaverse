import React, { useEffect, useMemo, useRef, useState } from "@rbxts/react";

export type PermissionLevel = "moderator" | "admin" | "superadmin" | string;

export type CommandOptionType = "players" | "player" | "string" | "number" | "boolean" | "enum";

export interface CommandOptionSpec {
  type: CommandOptionType;
  label?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string | number | boolean | string[];
  /** Choices for `enum` or prefilled suggestions for `players`/`player` */
  choices?: string[];
  min?: number;
  max?: number;
}

export interface AdminCommandDef {
  id: string;
  name: string;
  permission: PermissionLevel;
  description: string;
  category?: string;
  danger?: boolean;
  /** Supports shorthand `{ who: ["Alice", "Bob"] }` or rich specs `{ who: { type: "players", required: true } } */
  options?: Record<string, string[] | CommandOptionSpec>;
}

export interface CommandExecutionPayload {
  commandId: string;
  commandName: string;
  args: Record<string, unknown>;
  timestamp: number;
}

export interface AdminLogEntry {
  id: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
  timestamp: string;
}

export interface AdminGuiProps {
  commands?: AdminCommandDef[];
  userPermission?: PermissionLevel;
  initialOpen?: boolean;
  title?: string;
  onExecute?: (payload: CommandExecutionPayload) => void | Promise<string | void>;
  onVisibilityChange?: (visible: boolean) => void;
}

type Listener<T> = (value: T) => void;

const PERMISSION_RANK: Record<string, number> = {
  user: 0,
  moderator: 1,
  admin: 2,
  superadmin: 3,
  buddy: 3,
  developer: 4,
};

function hasPermission(userPerm: PermissionLevel, requiredPerm: PermissionLevel): boolean {
  const u = PERMISSION_RANK[userPerm.lower()];
  const r = PERMISSION_RANK[requiredPerm.lower()];
  if (u !== undefined && r !== undefined) {
    return u >= r;
  }
  return userPerm === requiredPerm;
}

function normalizeOptions(
  raw?: Record<string, string[] | CommandOptionSpec>,
): Array<{ key: string; spec: CommandOptionSpec }> {
  if (!raw) return [];
  const entries: Array<{ key: string; spec: CommandOptionSpec }> = [];
  for (const [key, value] of pairs(raw)) {
    if (typeIs(value, "table") && "type" in value) {
      entries.push({ key, spec: value as CommandOptionSpec });
    } else {
      const choices = (value as string[]) ?? [];
      entries.push({
        key,
        spec: {
          type: key.lower().find("who")[0] !== undefined || key.lower().find("player")[0] !== undefined
            ? "players"
            : "enum",
          label: key,
          choices,
          required: true,
        },
      });
    }
  }
  return entries;
}

class AdminUiController {
  private commands: AdminCommandDef[] = [];
  private userPermission: PermissionLevel = "user";
  private visible = false;
  private selectedCommandId: string | undefined = undefined;
  private searchQuery = "";
  private draftArgsByCommand = new Map<string, Record<string, unknown>>();

  private logs: AdminLogEntry[] = [];
  private executeHandler?: (payload: CommandExecutionPayload) => void | Promise<string | void>;

  private stateListeners = new Set<Listener<void>>();
  private execListeners = new Set<Listener<CommandExecutionPayload>>();
  private logSeq = 0;

  public subscribeState(listener: Listener<void>): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  public subscribeExecute(listener: Listener<CommandExecutionPayload>): () => void {
    this.execListeners.add(listener);
    return () => this.execListeners.delete(listener);
  }

  private emitState() {
    this.stateListeners.forEach((fn) => fn());
  }

  public setExecuteHandler(handler?: (payload: CommandExecutionPayload) => void | Promise<string | void>) {
    this.executeHandler = handler;
  }

  public getSnapshot() {
    return {
      commands: this.commands,
      userPermission: this.userPermission,
      visible: this.visible,
      selectedCommandId: this.selectedCommandId,
      searchQuery: this.searchQuery,
      logs: this.logs,
    };
  }

  public setSelectedCommand(commandId: string | undefined) {
    this.selectedCommandId = commandId;
    this.emitState();
  }

  public setSearchQuery(query: string) {
    this.searchQuery = query;
    this.emitState();
  }

  public getDraftArgs(commandId: string): Record<string, unknown> | undefined {
    return this.draftArgsByCommand.get(commandId);
  }

  public setDraftArgs(commandId: string, args: Record<string, unknown>) {
    this.draftArgsByCommand.set(commandId, args);
    this.emitState();
  }

  public clearDraftArgs(commandId?: string) {
    if (commandId) {
      this.draftArgsByCommand.delete(commandId);
    } else {
      this.draftArgsByCommand.clear();
    }
    this.emitState();
  }

  public setVisible(open: boolean) {
    this.visible = open;
    this.emitState();
  }

  public toggle() {
    this.setVisible(!this.visible);
  }

  public setPermission(permission: PermissionLevel) {
    this.userPermission = permission;
    this.emitState();
  }

  /** Replace or merge commands from JSON/config (e.g. from a RemoteEvent or DataStore). */
  public setCommands(defs: AdminCommandDef[], mode: "replace" | "merge" = "replace") {
    if (mode === "replace") {
      this.commands = [...defs];
    } else {
      const byId = new Map<string, AdminCommandDef>();
      for (const cmd of this.commands) byId.set(cmd.id, cmd);
      for (const cmd of defs) byId.set(cmd.id, cmd);
      this.commands = [];
      byId.forEach((cmd) => this.commands.push(cmd));
    }
    this.emitState();
  }

  /** Update a single option's choices (e.g., live player list) without wiping other commands. */
  public setCommandOptionChoices(commandId: string, optionKey: string, choices: string[]) {
    this.commands = this.commands.map((cmd) => {
      if (cmd.id !== commandId || !cmd.options) return cmd;
      const current = cmd.options[optionKey];
      const nextOpt: CommandOptionSpec =
        current && typeIs(current, "table") && "type" in current
          ? { ...(current as CommandOptionSpec), choices }
          : { type: "players", label: optionKey, choices, required: true };
      return {
        ...cmd,
        options: {
          ...cmd.options,
          [optionKey]: nextOpt,
        },
      };
    });
    this.emitState();
  }

  public log(message: string, level: AdminLogEntry["level"] = "info") {
    this.logSeq += 1;
    const now = os.date("%H:%M:%S");
    const entry: AdminLogEntry = {
      id: `log_${this.logSeq}`,
      level,
      message,
      timestamp: tostring(now),
    };
    this.logs = [entry, ...this.logs];
    if (this.logs.size() > 50) {
      this.logs.pop();
    }
    this.emitState();
  }

  public clearLogs() {
    this.logs = [];
    this.emitState();
  }

  public async execute(commandId: string, args: Record<string, unknown> = {}) {
    const cmd = this.commands.find((c) => c.id === commandId);
    if (!cmd) {
      this.log(`Unknown command: ${commandId}`, "error");
      return;
    }
    if (!hasPermission(this.userPermission, cmd.permission)) {
      this.log(`Blocked "${cmd.name}" (requires ${cmd.permission})`, "warn");
      return;
    }

    const payload: CommandExecutionPayload = {
      commandId: cmd.id,
      commandName: cmd.name,
      args,
      timestamp: os.clock(),
    };

    this.log(`Running ${cmd.name}...`, "info");
    this.execListeners.forEach((fn) => fn(payload));

    if (this.executeHandler) {
      const result = await this.executeHandler(payload);
      if (typeIs(result, "string") && result.size() > 0) {
        this.log(result, "success");
      } else {
        this.log(`${cmd.name} completed.`, "success");
      }
    }
  }
}

/** Singleton controller so other scripts can push commands, update player lists, or listen to executions. */
export const AdminController = new AdminUiController();

const THEME = {
  bg: Color3.fromRGB(15, 18, 24),
  panel: Color3.fromRGB(22, 27, 36),
  card: Color3.fromRGB(30, 37, 49),
  cardActive: Color3.fromRGB(41, 56, 79),
  border: Color3.fromRGB(52, 63, 82),
  text: Color3.fromRGB(236, 241, 248),
  muted: Color3.fromRGB(148, 163, 184),
  accent: Color3.fromRGB(56, 189, 248),
  danger: Color3.fromRGB(248, 113, 113),
  success: Color3.fromRGB(74, 222, 128),
  warn: Color3.fromRGB(251, 191, 36),
};

function logColor(level: AdminLogEntry["level"]): Color3 {
  if (level === "success") return THEME.success;
  if (level === "warn") return THEME.warn;
  if (level === "error") return THEME.danger;
  return THEME.muted;
}

export function AdminGui(props: AdminGuiProps) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const initializedRef = useRef(false);

  // Apply initial props once on first mount only
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    if (props.commands) {
      AdminController.setCommands(props.commands, "replace");
    }
    if (props.userPermission) {
      AdminController.setPermission(props.userPermission);
    }
    if (props.initialOpen !== undefined) {
      AdminController.setVisible(props.initialOpen);
    }
    AdminController.setExecuteHandler(props.onExecute);
  }, []);

  useEffect(() => {
    AdminController.setExecuteHandler(props.onExecute);
  }, [props.onExecute]);

  useEffect(() => {
    return AdminController.subscribeState(() => {
      setTick((t) => t + 1);
    });
  }, []);

  const snap = AdminController.getSnapshot();
  const hasAccess =
    PERMISSION_RANK[snap.userPermission.lower()] !== undefined &&
    PERMISSION_RANK[snap.userPermission.lower()] >= PERMISSION_RANK.moderator;
  const visible = snap.visible && hasAccess && snap.commands.size() > 0;

  useEffect(() => {
    props.onVisibilityChange?.(visible);
  }, [visible]);

  // ... (keep hooks above this return so hook order never changes)

  if (!visible) {
    return undefined;
  }

  useEffect(() => {
    props.onVisibilityChange?.(visible);
  }, [visible]);

  const filteredCommands = useMemo(() => {
    const q = search.lower().gsub("^%s+", "")[0].gsub("%s+$", "")[0];
    return snap.commands.filter((cmd) => {
      if (q === "") return true;
      return (
        cmd.name.lower().find(q)[0] !== undefined ||
        cmd.id.lower().find(q)[0] !== undefined ||
        cmd.description.lower().find(q)[0] !== undefined
      );
    });
  }, [snap.commands, search, tick]);

  const selectedCommand = useMemo(() => {
    if (filteredCommands.size() === 0) return undefined;
    return filteredCommands.find((c) => c.id === selectedId) ?? filteredCommands[0];
  }, [filteredCommands, selectedId]);

  // Reset form defaults when switching commands
  useEffect(() => {
    if (!selectedCommand) {
      setFormValues({});
      return;
    }
    const defaults: Record<string, unknown> = {};
    for (const { key, spec } of normalizeOptions(selectedCommand.options)) {
      if (spec.defaultValue !== undefined) {
        defaults[key] = spec.defaultValue;
      } else if (spec.type === "boolean") {
        defaults[key] = false;
      } else if (spec.type === "players") {
        defaults[key] = [];
      } else if (spec.type === "enum" && spec.choices && spec.choices.size() > 0) {
        defaults[key] = spec.choices[0];
      } else {
        defaults[key] = "";
      }
    }
    setFormValues(defaults);
  }, [selectedCommand?.id]);

  const canRunSelected = selectedCommand
    ? hasPermission(snap.userPermission, selectedCommand.permission)
    : false;

  const toggleMultiChoice = (key: string, choice: string) => {
    setFormValues((prev) => {
      const raw = prev[key];
      const current = typeIs(raw, "table") ? (raw as string[]) : [];
      const exists = current.includes(choice);
      const updated = exists ? current.filter((c) => c !== choice) : [...current, choice];
      return { ...prev, [key]: updated };
    });
  };

  const handleRun = async () => {
    if (!selectedCommand || !canRunSelected || busy) return;
    setBusy(true);
    try {
      await AdminController.execute(selectedCommand.id, formValues);
    } finally {
      setBusy(false);
    }
  };

  const optionEntries = normalizeOptions(selectedCommand?.options);

  return (
    <screengui
      ResetOnSpawn={false}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      Enabled={visible}
    >
      <frame
        Size={UDim2.fromScale(0.8, 0.82)}
        Position={UDim2.fromScale(0.5, 0.5)}
        AnchorPoint={new Vector2(0.5, 0.5)}
        BackgroundColor3={THEME.bg}
        BorderSizePixel={0}
      >
        <uicorner CornerRadius={new UDim(0, 12)} />
        <uistroke Color={THEME.border} Thickness={1} />

        {/* Top Bar */}
        <frame
          Size={new UDim2(1, 0, 0, 48)}
          BackgroundColor3={THEME.panel}
          BorderSizePixel={0}
        >
          <uipadding PaddingLeft={new UDim(0, 16)} PaddingRight={new UDim(0, 16)} />
          <textlabel
            Size={new UDim2(0.6, 0, 1, 0)}
            BackgroundTransparency={1}
            Text={props.title ?? "Admin Console"}
            TextColor3={THEME.text}
            TextSize={18}
            Font={Enum.Font.GothamBold}
            TextXAlignment={Enum.TextXAlignment.Left}
          />
          <textlabel
            Position={new UDim2(0.6, 0, 0.5, 0)}
            AnchorPoint={new Vector2(0, 0.5)}
            Size={new UDim2(0.32, -8, 0, 26)}
            BackgroundColor3={THEME.card}
            Text={`Role: ${snap.userPermission}`}
            TextColor3={THEME.accent}
            TextSize={13}
            Font={Enum.Font.GothamMedium}
          >
            <uicorner CornerRadius={new UDim(0, 6)} />
          </textlabel>
          <textbutton
            Position={new UDim2(1, 0, 0.5, 0)}
            AnchorPoint={new Vector2(1, 0.5)}
            Size={new UDim2(0, 32, 0, 32)}
            BackgroundColor3={THEME.card}
            Text="X"
            TextColor3={THEME.text}
            TextSize={14}
            Font={Enum.Font.GothamBold}
            Event={{ MouseButton1Click: () => AdminController.setVisible(false) }}
          >
            <uicorner CornerRadius={new UDim(0, 6)} />
          </textbutton>
        </frame>

        {/* Body */}
        <frame
          Position={new UDim2(0, 0, 0, 48)}
          Size={new UDim2(1, 0, 1, -48)}
          BackgroundTransparency={1}
        >
          <uilistlayout
            FillDirection={Enum.FillDirection.Horizontal}
            Padding={new UDim(0, 12)}
          />
          <uipadding
            PaddingTop={new UDim(0, 12)}
            PaddingBottom={new UDim(0, 12)}
            PaddingLeft={new UDim(0, 12)}
            PaddingRight={new UDim(0, 12)}
          />

          {/* Left: Search + Command List */}
          <frame
            Size={new UDim2(0.36, -6, 1, 0)}
            BackgroundColor3={THEME.panel}
            BorderSizePixel={0}
          >
            <uicorner CornerRadius={new UDim(0, 10)} />
            <uistroke Color={THEME.border} Thickness={1} />
            <uipadding
              PaddingTop={new UDim(0, 10)}
              PaddingBottom={new UDim(0, 10)}
              PaddingLeft={new UDim(0, 10)}
              PaddingRight={new UDim(0, 10)}
            />

            <textbox
              Size={new UDim2(1, 0, 0, 36)}
              BackgroundColor3={THEME.card}
              PlaceholderText="Search commands..."
              PlaceholderColor3={THEME.muted}
              Text={search}
              TextColor3={THEME.text}
              TextSize={14}
              Change={{
                Text: (rbx) => setSearch(rbx.Text),
              }}

              ClearTextOnFocus={false}
            >
              <uicorner CornerRadius={new UDim(0, 8)} />
              <uipadding PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
            </textbox>

            <scrollingframe
              Position={new UDim2(0, 0, 0, 46)}
              Size={new UDim2(1, 0, 1, -46)}
              BackgroundTransparency={1}
              ScrollBarThickness={4}
              CanvasSize={UDim2.fromOffset(0, 0)}
              AutomaticCanvasSize={Enum.AutomaticSize.Y}
            >
              <uilistlayout Padding={new UDim(0, 8)} />

              {filteredCommands.map((cmd) => {
                const active = selectedCommand?.id === cmd.id;
                const allowed = hasPermission(snap.userPermission, cmd.permission);
                return (
                  <textbutton
                    key={cmd.id}
                    Size={new UDim2(1, -6, 0, 62)}
                    BackgroundColor3={active ? THEME.cardActive : THEME.card}
                    AutoButtonColor={true}
                    Text=""
                    Event={{ MouseButton1Click: () => setSelectedId(cmd.id) }}
                  >
                    <uicorner CornerRadius={new UDim(0, 8)} />
                    <uistroke
                      Color={active ? THEME.accent : THEME.border}
                      Thickness={active ? 1.5 : 1}
                    />
                    <uipadding PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
                    <textlabel
                      Position={new UDim2(0, 0, 0, 8)}
                      Size={new UDim2(0.7, 0, 0, 20)}
                      BackgroundTransparency={1}
                      Text={cmd.name}
                      TextColor3={allowed ? THEME.text : THEME.muted}
                      TextSize={15}
                      Font={Enum.Font.GothamBold}
                      TextXAlignment={Enum.TextXAlignment.Left}
                    />
                    <textlabel
                      Position={new UDim2(1, 0, 0, 10)}
                      AnchorPoint={new Vector2(1, 0)}
                      Size={new UDim2(0.3, 0, 0, 18)}
                      BackgroundTransparency={1}
                      Text={cmd.permission}
                      TextColor3={allowed ? THEME.accent : THEME.warn}
                      TextSize={11}
                      Font={Enum.Font.GothamMedium}
                      TextXAlignment={Enum.TextXAlignment.Right}
                    />
                    <textlabel
                      Position={new UDim2(0, 0, 0, 30)}
                      Size={new UDim2(1, 0, 0, 24)}
                      BackgroundTransparency={1}
                      Text={cmd.description}
                      TextColor3={THEME.muted}
                      TextSize={12}
                      Font={Enum.Font.Gotham}
                      TextXAlignment={Enum.TextXAlignment.Left}
                      TextTruncate={Enum.TextTruncate.AtEnd}
                    />
                  </textbutton>
                );
              })}
            </scrollingframe>
          </frame>

          {/* Right: Command Inspector + Console Log */}
          <frame
            LayoutOrder={1}
            Size={new UDim2(0.64, -6, 1, 0)}
            BackgroundTransparency={1}
          >
            <uilistlayout
              FillDirection={Enum.FillDirection.Vertical}
              Padding={new UDim(0, 12)}
            />

            {/* Inspector */}
            <frame
              Size={new UDim2(1, 0, 0.65, -6)}
              BackgroundColor3={THEME.panel}
              BorderSizePixel={0}
            >
              <uicorner CornerRadius={new UDim(0, 10)} />
              <uistroke Color={THEME.border} Thickness={1} />
              <uipadding
                PaddingTop={new UDim(0, 14)}
                PaddingBottom={new UDim(0, 14)}
                PaddingLeft={new UDim(0, 14)}
                PaddingRight={new UDim(0, 14)}
              />

              {selectedCommand ? (
                <>
                  <textlabel
                    Size={new UDim2(1, 0, 0, 26)}
                    BackgroundTransparency={1}
                    Text={`${selectedCommand.name}  ·  ${selectedCommand.id}`}
                    TextColor3={THEME.text}
                    TextSize={18}
                    Font={Enum.Font.GothamBold}
                    TextXAlignment={Enum.TextXAlignment.Left}
                  />
                  <textlabel
                    Position={new UDim2(0, 0, 0, 28)}
                    Size={new UDim2(1, 0, 0, 22)}
                    BackgroundTransparency={1}
                    Text={selectedCommand.description}
                    TextColor3={THEME.muted}
                    TextSize={13}
                    Font={Enum.Font.Gotham}
                    TextXAlignment={Enum.TextXAlignment.Left}
                  />

                  <scrollingframe
                    Position={new UDim2(0, 0, 0, 58)}
                    Size={new UDim2(1, 0, 1, -112)}
                    BackgroundTransparency={1}
                    ScrollBarThickness={4}
                    CanvasSize={UDim2.fromOffset(0, 0)}
                    AutomaticCanvasSize={Enum.AutomaticSize.Y}
                  >
                    <uilistlayout Padding={new UDim(0, 10)} />

                    {optionEntries.map(({ key, spec }) => {
                      const val = formValues[key];
                      const choices = spec.choices ?? [];

                      return (
                        <frame
                          key={key}
                          Size={new UDim2(1, -6, 0, 0)}
                          AutomaticSize={Enum.AutomaticSize.Y}
                          BackgroundColor3={THEME.card}
                        >
                          <uicorner CornerRadius={new UDim(0, 8)} />
                          <uipadding
                            PaddingTop={new UDim(0, 8)}
                            PaddingBottom={new UDim(0, 8)}
                            PaddingLeft={new UDim(0, 10)}
                            PaddingRight={new UDim(0, 10)}
                          />
                          <uilistlayout Padding={new UDim(0, 6)} />

                          <textlabel
                            Size={new UDim2(1, 0, 0, 18)}
                            BackgroundTransparency={1}
                            Text={`${spec.label ?? key} (${spec.type})`}
                            TextColor3={THEME.text}
                            TextSize={13}
                            Font={Enum.Font.GothamMedium}
                            TextXAlignment={Enum.TextXAlignment.Left}
                          />

                          {(spec.type === "players" || spec.type === "enum") && choices.size() > 0 ? (
                            <frame
                              Size={new UDim2(1, 0, 0, 0)}
                              AutomaticSize={Enum.AutomaticSize.Y}
                              BackgroundTransparency={1}
                            >
                              <uigridlayout
                                CellSize={UDim2.fromOffset(120, 30)}
                                CellPadding={UDim2.fromOffset(6, 6)}
                              />
                              {choices.map((choice) => {
                                const selected =
                                  spec.type === "players"
                                    ? typeIs(val, "table") && (val as string[]).includes(choice)
                                    : val === choice;

                                return (
                                  <textbutton
                                    key={choice}
                                    BackgroundColor3={selected ? THEME.accent : THEME.panel}
                                    Text={choice}
                                    TextColor3={selected ? THEME.bg : THEME.text}
                                    TextSize={12}
                                    Font={Enum.Font.GothamMedium}
                                    Event={{
                                      MouseButton1Click: () => {
                                        if (spec.type === "players") {
                                          toggleMultiChoice(key, choice);
                                        } else {
                                          setFormValues((prev) => ({ ...prev, [key]: choice }));
                                        }
                                      },
                                    }}
                                  >
                                    <uicorner CornerRadius={new UDim(0, 6)} />
                                  </textbutton>
                                );
                              })}
                            </frame>
                          ) : spec.type === "boolean" ? (
                            <textbutton
                              Size={new UDim2(0, 140, 0, 32)}
                              BackgroundColor3={val ? THEME.success : THEME.panel}
                              Text={val ? "Enabled (true)" : "Disabled (false)"}
                              TextColor3={val ? THEME.bg : THEME.text}
                              TextSize={12}
                              Font={Enum.Font.GothamBold}
                              Event={{
                                MouseButton1Click: () =>
                                  setFormValues((prev) => ({ ...prev, [key]: !val })),
                              }}
                            >
                              <uicorner CornerRadius={new UDim(0, 6)} />
                            </textbutton>
                          ) : (
                            <textbox
                              Size={new UDim2(1, 0, 0, 34)}
                              BackgroundColor3={THEME.panel}
                              PlaceholderText={spec.placeholder ?? `Enter ${key}...`}
                              PlaceholderColor3={THEME.muted}
                              Text={tostring(val ?? "")}
                              Change={{
                                Text: (rbx) => {
                                  const rawText = rbx.Text;
                                  const parsed =
                                    spec.type === "number"
                                      ? tonumber(rawText) ?? rawText
                                      : rawText;
                                  setFormValues((prev) => ({ ...prev, [key]: parsed }));
                                },
                              }}

                              TextColor3={THEME.text}
                              TextSize={13}
                              Font={Enum.Font.Gotham}
                              ClearTextOnFocus={false}
                            >
                              <uicorner CornerRadius={new UDim(0, 6)} />
                              <uipadding PaddingLeft={new UDim(0, 8)} PaddingRight={new UDim(0, 8)} />
                            </textbox>
                          )}
                        </frame>
                      );
                    })}
                  </scrollingframe>

                  <textbutton
                    Position={new UDim2(1, 0, 1, 0)}
                    AnchorPoint={new Vector2(1, 1)}
                    Size={new UDim2(0, 180, 0, 40)}
                    BackgroundColor3={
                      !canRunSelected
                        ? THEME.card
                        : selectedCommand.danger
                          ? THEME.danger
                          : THEME.accent
                    }
                    Text={
                      !canRunSelected
                        ? `Requires ${selectedCommand.permission}`
                        : busy
                          ? "Executing..."
                          : `Execute ${selectedCommand.name}`
                    }
                    TextColor3={!canRunSelected ? THEME.muted : THEME.bg}
                    TextSize={14}
                    Font={Enum.Font.GothamBold}
                    Event={{ MouseButton1Click: handleRun }}
                  >
                    <uicorner CornerRadius={new UDim(0, 8)} />
                  </textbutton>
                </>
              ) : (
                <textlabel
                  Size={new UDim2(1, 0, 1, 0)}
                  BackgroundTransparency={1}
                  Text="No matching commands."
                  TextColor3={THEME.muted}
                  TextSize={15}
                  Font={Enum.Font.Gotham}
                />
              )}
            </frame>

            {/* Output Log */}
            <frame
              LayoutOrder={1}
              Size={new UDim2(1, 0, 0.35, -6)}
              BackgroundColor3={THEME.panel}
              BorderSizePixel={0}
            >
              <uicorner CornerRadius={new UDim(0, 10)} />
              <uistroke Color={THEME.border} Thickness={1} />
              <uipadding
                PaddingTop={new UDim(0, 10)}
                PaddingBottom={new UDim(0, 10)}
                PaddingLeft={new UDim(0, 12)}
                PaddingRight={new UDim(0, 12)}
              />

              <textlabel
                Size={new UDim2(0.7, 0, 0, 20)}
                BackgroundTransparency={1}
                Text="Activity Log"
                TextColor3={THEME.text}
                TextSize={13}
                Font={Enum.Font.GothamBold}
                TextXAlignment={Enum.TextXAlignment.Left}
              />
              <textbutton
                Position={new UDim2(1, 0, 0, 0)}
                AnchorPoint={new Vector2(1, 0)}
                Size={new UDim2(0, 64, 0, 20)}
                BackgroundColor3={THEME.card}
                Text="Clear"
                TextColor3={THEME.muted}
                TextSize={11}
                Font={Enum.Font.GothamMedium}
                Event={{ MouseButton1Click: () => AdminController.clearLogs() }}
              >
                <uicorner CornerRadius={new UDim(0, 5)} />
              </textbutton>

              <scrollingframe
                Position={new UDim2(0, 0, 0, 26)}
                Size={new UDim2(1, 0, 1, -26)}
                BackgroundTransparency={1}
                ScrollBarThickness={3}
                CanvasSize={UDim2.fromOffset(0, 0)}
                AutomaticCanvasSize={Enum.AutomaticSize.Y}
              >
                <uilistlayout Padding={new UDim(0, 4)} />
                {snap.logs.map((entry) => (
                  <textlabel
                    key={entry.id}
                    Size={new UDim2(1, -4, 0, 18)}
                    BackgroundTransparency={1}
                    Text={`[${entry.timestamp}] ${entry.message}`}
                    TextColor3={logColor(entry.level)}
                    TextSize={12}
                    Font={Enum.Font.Code}
                    TextXAlignment={Enum.TextXAlignment.Left}
                    TextTruncate={Enum.TextTruncate.AtEnd}
                  />
                ))}
              </scrollingframe>
            </frame>
          </frame>
        </frame>
      </frame>
    </screengui>
  );
}