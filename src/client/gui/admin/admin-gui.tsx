import React, { useEffect, useMemo, useState } from "@rbxts/react";
import { Players, UserInputService } from "@rbxts/services";
import { useScale } from "../components/use-scale";
import { DataEditor } from "./data-editor";

export type PermissionLevel = "moderator" | "admin" | "superadmin" | string;

export type CommandOptionType =
  | "players"
  | "player"
  | "tools"
  | "string"
  | "number"
  | "boolean"
  | "enum"
  | "assets";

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
  /** Supports shorthand `{ who: ["Alice", "Bob"] }` or rich specs `{ who: { type: "players", required: true } }` */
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
          type:
            key.lower().find("who")[0] !== undefined || key.lower().find("player")[0] !== undefined
              ? "players"
              : "enum",
          label: key,
          choices,
          required: true,
        },
      });
    }
  }
  // pairs() order is random
  entries.sort((a, b) => (a.key === "who" ? b.key !== "who" : b.key !== "who" && a.key < b.key));
  return entries;
}

function buildDefaults(cmd: AdminCommandDef): Record<string, unknown> {
  const defaults: Record<string, unknown> = {};
  for (const { key, spec } of normalizeOptions(cmd.options)) {
    if (spec.defaultValue !== undefined) {
      defaults[key] = spec.defaultValue;
    } else if (spec.type === "boolean") {
      defaults[key] = false;
    } else if (spec.type === "players" || spec.type === "tools") {
      defaults[key] = [];
    } else if (spec.type === "assets") {
      defaults[key] = typeIs(spec.defaultValue, "table") ? spec.defaultValue : [];
    } else if (spec.type === "enum" && spec.choices && spec.choices.size() > 0) {
      defaults[key] = spec.choices[0];
    } else {
      defaults[key] = "";
    }
  }
  return defaults;
}

interface DragSession {
  startInputPos: Vector2;
  startFramePos: Vector2;
}

class AdminUiController {
  private commands: AdminCommandDef[] = [];
  private userPermission: PermissionLevel = "user";
  private visible = false;
  private initialized = false;

  private selectedCommandId: string | undefined = undefined;
  private searchQuery = "";
  private draftArgsByCommand = new Map<string, Record<string, unknown>>();
  private windowPosition = UDim2.fromScale(0.5, 0.5);
  private category = "all";

  private logs: AdminLogEntry[] = [];
  private executeHandler?: (payload: CommandExecutionPayload) => void | Promise<string | void>;

  private stateListeners = new Set<Listener<void>>();
  private execListeners = new Set<Listener<CommandExecutionPayload>>();
  private logSeq = 0;

  public consumeInitFlag(): boolean {
    if (this.initialized) return false;
    this.initialized = true;
    return true;
  }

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

  public getWindowPosition() {
    return this.windowPosition;
  }

  public setWindowPosition(position: UDim2) {
    this.windowPosition = position;
  }

  public getCategory() {
    return this.category;
  }

  public setCategory(category: string) {
    this.category = category;
    this.emitState();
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

  /** Update a single option's choices (e.g., live player list or tools) without wiping other commands. */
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
    const entry: AdminLogEntry = {
      id: `log_${this.logSeq}`,
      level,
      message,
      timestamp: tostring(os.date("%H:%M:%S")),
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

export const AdminController = new AdminUiController();

let activeDrag: DragSession | undefined;
let boundWindowFrame: Frame | undefined;
let windowListenersConnected = false;

function ensureWindowDragListeners() {
  if (windowListenersConnected) return;
  windowListenersConnected = true;

  UserInputService.InputChanged.Connect((input) => {
    const target = boundWindowFrame;
    if (!activeDrag || !target || !target.Parent) return;
    if (
      input.UserInputType !== Enum.UserInputType.MouseMovement &&
      input.UserInputType !== Enum.UserInputType.Touch
    ) {
      return;
    }

    const parent = (target.Parent as ScreenGui).AbsoluteSize;
    const x = activeDrag.startFramePos.X + input.Position.X - activeDrag.startInputPos.X;
    const y = activeDrag.startFramePos.Y + input.Position.Y - activeDrag.startInputPos.Y;
    // kept as scale so it stays on screen when the phone rotates
    target.Position = UDim2.fromScale(math.clamp(x / parent.X, 0.1, 0.9), math.clamp(y / parent.Y, 0.1, 0.9));
  });

  UserInputService.InputEnded.Connect((input) => {
    const target = boundWindowFrame;
    if (!activeDrag || !target) return;
    if (
      input.UserInputType === Enum.UserInputType.MouseButton1 ||
      input.UserInputType === Enum.UserInputType.Touch
    ) {
      activeDrag = undefined;
      AdminController.setWindowPosition(target.Position);
    }
  });
}

function beginDrag(input: InputObject) {
  const target = boundWindowFrame;
  if (!target || !target.Parent) return;
  if (
    input.UserInputType !== Enum.UserInputType.MouseButton1 &&
    input.UserInputType !== Enum.UserInputType.Touch
  ) {
    return;
  }

  ensureWindowDragListeners();

  const parent = (target.Parent as ScreenGui).AbsoluteSize;
  activeDrag = {
    startInputPos: new Vector2(input.Position.X, input.Position.Y),
    startFramePos: new Vector2(
      target.Position.X.Scale * parent.X + target.Position.X.Offset,
      target.Position.Y.Scale * parent.Y + target.Position.Y.Offset,
    ),
  };
}

const THEME = {
  bg: Color3.fromRGB(18, 20, 25),
  panel: Color3.fromRGB(24, 27, 33),
  card: Color3.fromRGB(32, 36, 44),
  cardActive: Color3.fromRGB(46, 58, 78),
  border: Color3.fromRGB(56, 62, 74),
  text: Color3.fromRGB(234, 238, 244),
  muted: Color3.fromRGB(142, 150, 164),
  accent: Color3.fromRGB(82, 148, 226),
  danger: Color3.fromRGB(218, 68, 68),
  success: Color3.fromRGB(78, 196, 126),
  warn: Color3.fromRGB(232, 180, 72),
};

function logColor(level: AdminLogEntry["level"]): Color3 {
  if (level === "success") return THEME.success;
  if (level === "warn") return THEME.warn;
  if (level === "error") return THEME.danger;
  return THEME.muted;
}

export function AdminGui(props: AdminGuiProps) {
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  // a bit of margin around the 720x460 window
  const scale = useScale(680, 460, 0.3, 1.05);

  useEffect(() => {
    if (!AdminController.consumeInitFlag()) return;
    if (props.commands) AdminController.setCommands(props.commands, "replace");
    if (props.userPermission) AdminController.setPermission(props.userPermission);
    if (props.initialOpen !== undefined) AdminController.setVisible(props.initialOpen);
    AdminController.setExecuteHandler(props.onExecute);
  }, []);

  useEffect(() => {
    AdminController.setExecuteHandler(props.onExecute);
  }, [props.onExecute]);

  useEffect(() => {
    return AdminController.subscribeState(() => setTick((t) => t + 1));
  }, []);

  const snap = AdminController.getSnapshot();
  const hasAccess =
    PERMISSION_RANK[snap.userPermission.lower()] !== undefined &&
    PERMISSION_RANK[snap.userPermission.lower()] >= PERMISSION_RANK.moderator;
  const visible = snap.visible && hasAccess && snap.commands.size() > 0;

  useEffect(() => {
    props.onVisibilityChange?.(visible);
  }, [visible]);

  const filteredCommands = useMemo(() => {
    const q = snap.searchQuery.lower().gsub("^%s+", "")[0].gsub("%s+$", "")[0];
    const category = AdminController.getCategory();
    const list = snap.commands.filter((cmd) => {
      if (category !== "all" && cmd.category !== category) return false;
      if (q === "") return true;
      // plain find, typing "(" used to break the whole menu
      const has = (text: string) => text.lower().find(q, 1, true)[0] !== undefined;
      return has(cmd.name) || has(cmd.id) || has(cmd.description);
    });
    return list.sort((x, y) => x.name < y.name);
  }, [snap.commands, snap.searchQuery, tick]);

  const selectedCommand = useMemo(() => {
    if (filteredCommands.size() === 0) return undefined;
    return filteredCommands.find((c) => c.id === snap.selectedCommandId) ?? filteredCommands[0];
  }, [filteredCommands, snap.selectedCommandId]);

  if (!visible) {
    return undefined;
  }

  const formValues = selectedCommand
    ? AdminController.getDraftArgs(selectedCommand.id) ?? buildDefaults(selectedCommand)
    : {};

  const updateDraft = (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => {
    if (!selectedCommand) return;
    const current = AdminController.getDraftArgs(selectedCommand.id) ?? buildDefaults(selectedCommand);
    AdminController.setDraftArgs(selectedCommand.id, updater(current));
  };

  const toggleMultiChoice = (key: string, choice: string) => {
    updateDraft((prev) => {
      const raw = prev[key];
      const current = typeIs(raw, "table") ? (raw as string[]) : [];
      const exists = current.includes(choice);
      const updated = exists ? current.filter((c) => c !== choice) : [...current, choice];
      return { ...prev, [key]: updated };
    });
  };

  const toggleToolChoice = (key: string, choice: string, allChoices: string[]) => {
    const realTools = allChoices.filter((c) => c.lower() !== "all");
    updateDraft((prev) => {
      const raw = prev[key];
      const current = typeIs(raw, "table")
        ? (raw as string[]).filter((c) => c.lower() !== "all")
        : [];
      if (choice.lower() === "all") {
        const allSelected = realTools.size() > 0 && realTools.every((name) => current.includes(name));
        return { ...prev, [key]: allSelected ? [] : [...realTools] };
      }
      const exists = current.includes(choice);
      const updated = exists ? current.filter((c) => c !== choice) : [...current, choice];
      return { ...prev, [key]: updated };
    });
  };

  const canRunSelected = selectedCommand
    ? hasPermission(snap.userPermission, selectedCommand.permission)
    : false;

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
    <screengui ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={10} ZIndexBehavior={Enum.ZIndexBehavior.Sibling} Enabled={visible}>
      <frame
        ref={(rbx) => {
          boundWindowFrame = rbx;
        }}
        Size={UDim2.fromOffset(680, 460)}
        Position={AdminController.getWindowPosition()}
        AnchorPoint={new Vector2(0.5, 0.5)}
        BackgroundColor3={THEME.bg}
        BorderSizePixel={0}
      >
        <uiscale Scale={scale} />
        <uicorner CornerRadius={new UDim(0, 0)} />
        <uistroke Color={THEME.border} Thickness={1} />

        {/* Top Bar (Draggable) */}
        <frame
          Size={new UDim2(1, 0, 0, 48)}
          BackgroundColor3={THEME.panel}
          BorderSizePixel={0}
          Active={true}
          Event={{ InputBegan: (_rbx, input) => beginDrag(input) }}
        >
          <uipadding PaddingLeft={new UDim(0, 16)} PaddingRight={new UDim(0, 16)} />
          <textlabel
            Size={new UDim2(0.4, 0, 1, 0)}
            BackgroundTransparency={1}
            Text={props.title ?? "Admin Console"}
            TextColor3={THEME.text}
            TextSize={18}
            Font={Enum.Font.GothamBold}
            TextXAlignment={Enum.TextXAlignment.Left}
          />
          {snap.userPermission === "developer" && (
            <textbutton
              Position={new UDim2(0.42, 0, 0.5, 0)}
              AnchorPoint={new Vector2(0, 0.5)}
              Size={new UDim2(0, 100, 0, 30)}
              BackgroundColor3={editing ? THEME.accent : THEME.card}
              Text={editing ? "commands" : "data store"}
              TextColor3={editing ? THEME.bg : THEME.text}
              TextSize={13}
              Font={Enum.Font.GothamBold}
              Event={{ MouseButton1Click: () => setEditing(!editing) }}
            >
              <uicorner CornerRadius={new UDim(0, 0)} />
            </textbutton>
          )}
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
            <uicorner CornerRadius={new UDim(0, 0)} />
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
            <uicorner CornerRadius={new UDim(0, 0)} />
          </textbutton>
        </frame>

        {editing && (
          <frame Position={new UDim2(0, 12, 0, 60)} Size={new UDim2(1, -24, 1, -72)} BackgroundTransparency={1}>
            <DataEditor />
          </frame>
        )}

        {/* Body */}
        <frame Position={new UDim2(0, 0, 0, 48)} Size={new UDim2(1, 0, 1, -48)} BackgroundTransparency={1} Visible={!editing}>
          <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 12)} SortOrder={Enum.SortOrder.LayoutOrder} />
          <uipadding
            PaddingTop={new UDim(0, 12)}
            PaddingBottom={new UDim(0, 12)}
            PaddingLeft={new UDim(0, 12)}
            PaddingRight={new UDim(0, 12)}
          />

          {/* Left: Search + Command List */}
          <frame Size={new UDim2(0.36, -6, 1, 0)} BackgroundColor3={THEME.panel} BorderSizePixel={0}>
            <uicorner CornerRadius={new UDim(0, 0)} />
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
              Text={snap.searchQuery}
              TextColor3={THEME.text}
              TextSize={14}
              ClearTextOnFocus={false}
              Change={{ Text: (rbx) => AdminController.setSearchQuery(rbx.Text) }}
            >
              <uicorner CornerRadius={new UDim(0, 0)} />
              <uipadding PaddingLeft={new UDim(0, 10)} PaddingRight={new UDim(0, 10)} />
            </textbox>

            <frame Position={new UDim2(0, 0, 0, 42)} Size={new UDim2(1, 0, 0, 28)} BackgroundTransparency={1}>
              <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
              {["all", "players", "game", "round", "silly"].map((name, i) => (
                <textbutton
                  key={name}
                  LayoutOrder={i}
                  Size={new UDim2(0.2, -3, 1, 0)}
                  BackgroundColor3={AdminController.getCategory() === name ? THEME.accent : THEME.card}
                  Text={name}
                  TextColor3={AdminController.getCategory() === name ? THEME.bg : THEME.text}
                  TextSize={12}
                  Font={Enum.Font.GothamBold}
                  Event={{ MouseButton1Click: () => AdminController.setCategory(name) }}
                >
                  <uicorner CornerRadius={new UDim(0, 0)} />
                </textbutton>
              ))}
            </frame>

            <scrollingframe
              Position={new UDim2(0, 0, 0, 76)}
              Size={new UDim2(1, 0, 1, -76)}
              BackgroundTransparency={1}
              ScrollBarThickness={4}
              CanvasSize={UDim2.fromOffset(0, 0)}
              AutomaticCanvasSize={Enum.AutomaticSize.Y}
            >
              <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />

              {filteredCommands.map((cmd, order) => {
                const active = selectedCommand?.id === cmd.id;
                const allowed = hasPermission(snap.userPermission, cmd.permission);
                return (
                  <textbutton
                    key={cmd.id}
                    LayoutOrder={order}
                    Size={new UDim2(1, -6, 0, 62)}
                    BackgroundColor3={active ? THEME.cardActive : THEME.card}
                    AutoButtonColor={true}
                    Text=""
                    Event={{ MouseButton1Click: () => AdminController.setSelectedCommand(cmd.id) }}
                  >
                    <uicorner CornerRadius={new UDim(0, 0)} />
                    <uistroke Color={active ? THEME.accent : THEME.border} Thickness={active ? 1.5 : 1} />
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
          <frame LayoutOrder={1} Size={new UDim2(0.64, -6, 1, 0)} BackgroundTransparency={1}>
            <uilistlayout FillDirection={Enum.FillDirection.Vertical} Padding={new UDim(0, 12)} SortOrder={Enum.SortOrder.LayoutOrder} />

            {/* Inspector */}
            <frame Size={new UDim2(1, 0, 0.65, -6)} BackgroundColor3={THEME.panel} BorderSizePixel={0}>
              <uicorner CornerRadius={new UDim(0, 0)} />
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
                    <uilistlayout Padding={new UDim(0, 10)} SortOrder={Enum.SortOrder.LayoutOrder} />

                    {optionEntries.map(({ key, spec }, order) => {
                      const val = formValues[key];
                      const choices = spec.choices ?? [];
                      const isMultiSelect = spec.type === "players" || spec.type === "tools";
                      const isToolPicker = spec.type === "tools" || key === "tools";
                      const realTools = choices.filter((c) => c.lower() !== "all");
                      const selectedValues = typeIs(val, "table") ? (val as string[]) : [];

                      return (
                        <frame
                          key={`${selectedCommand.id}_${key}`}
                          LayoutOrder={order}
                          Size={new UDim2(1, -6, 0, 0)}
                          AutomaticSize={Enum.AutomaticSize.Y}
                          BackgroundColor3={THEME.card}
                        >
                          <uicorner CornerRadius={new UDim(0, 0)} />
                          <uipadding
                            PaddingTop={new UDim(0, 8)}
                            PaddingBottom={new UDim(0, 8)}
                            PaddingLeft={new UDim(0, 10)}
                            PaddingRight={new UDim(0, 10)}
                          />
                          <uilistlayout Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />

                          <textlabel
                            LayoutOrder={0}
                            Size={new UDim2(1, 0, 0, 18)}
                            BackgroundTransparency={1}
                            Text={spec.label ?? key}
                            TextColor3={THEME.text}
                            TextSize={13}
                            Font={Enum.Font.GothamMedium}
                            TextXAlignment={Enum.TextXAlignment.Left}
                          />

                          {spec.type === "players" && (
                            <frame LayoutOrder={1} Size={new UDim2(1, 0, 0, 30)} BackgroundTransparency={1}>
                              <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
                              {["me", "everyone", "nobody"].map((quick, i) => (
                                <textbutton
                                  key={quick}
                                  LayoutOrder={i}
                                  Size={UDim2.fromOffset(90, 30)}
                                  BackgroundColor3={THEME.cardActive}
                                  Text={quick}
                                  TextColor3={THEME.accent}
                                  TextSize={13}
                                  Font={Enum.Font.GothamBold}
                                  Event={{
                                    MouseButton1Click: () => {
                                      const picked =
                                        quick === "me" ? [Players.LocalPlayer.Name] : quick === "everyone" ? [...choices] : [];
                                      updateDraft((prev) => ({ ...prev, [key]: picked }));
                                    },
                                  }}
                                >
                                  <uicorner CornerRadius={new UDim(0, 0)} />
                                </textbutton>
                              ))}
                            </frame>
                          )}

                          {spec.type === "assets" && choices.size() > 0 ? (
                            <scrollingframe
                              LayoutOrder={2}
                              Size={new UDim2(1, 0, 0, 188)}
                              CanvasSize={new UDim2()}
                              AutomaticCanvasSize={Enum.AutomaticSize.Y}
                              BackgroundTransparency={1}
                              BorderSizePixel={0}
                              ScrollBarThickness={4}
                            >
                              <uigridlayout CellSize={UDim2.fromOffset(108, 128)} CellPadding={UDim2.fromOffset(6, 6)} />
                              {choices.map((assetId) => {
                                const selected = selectedValues.includes(assetId);
                                return (
                                  <frame key={assetId} BackgroundColor3={selected ? THEME.accent : THEME.panel} Size={UDim2.fromOffset(108, 128)}>
                                    <uicorner CornerRadius={new UDim(0, 4)} />
                                    <imagelabel
                                      Size={new UDim2(1, -8, 0, 74)}
                                      Position={UDim2.fromOffset(4, 4)}
                                      BackgroundColor3={THEME.card}
                                      Image={`https://www.roblox.com/asset-thumbnail/image?assetId=${assetId}&width=210&height=210&format=png`}
                                      ScaleType={Enum.ScaleType.Fit}
                                    />
                                    <textlabel
                                      Position={new UDim2(0, 4, 0, 82)}
                                      Size={new UDim2(1, -8, 0, 14)}
                                      BackgroundTransparency={1}
                                      Text={assetId}
                                      TextColor3={THEME.text}
                                      TextSize={9}
                                      Font={Enum.Font.GothamMedium}
                                    />
                                    <textbutton
                                      Position={new UDim2(0, 4, 0, 100)}
                                      Size={new UDim2(1, -8, 0, 20)}
                                      BackgroundColor3={selected ? THEME.success : THEME.cardActive}
                                      Text={selected ? "Selected" : "Select"}
                                      TextColor3={selected ? THEME.bg : THEME.text}
                                      TextSize={9}
                                      Font={Enum.Font.GothamBold}
                                      Event={{ MouseButton1Click: () => toggleMultiChoice(key, assetId) }}
                                    />
                                  </frame>
                                );
                              })}
                            </scrollingframe>
                          ) : (spec.type === "players" || spec.type === "tools" || spec.type === "enum") && choices.size() > 0 ? (
                            <frame LayoutOrder={2} Size={new UDim2(1, 0, 0, 0)} AutomaticSize={Enum.AutomaticSize.Y} BackgroundTransparency={1}>
                              <uigridlayout CellSize={UDim2.fromOffset(120, 30)} CellPadding={UDim2.fromOffset(6, 6)} />
                              {choices.map((choice) => {
                                const isAllChip = choice.lower() === "all";
                                const selected = isToolPicker
                                  ? isAllChip
                                    ? realTools.size() > 0 && realTools.every((name) => selectedValues.includes(name))
                                    : selectedValues.includes(choice)
                                  : isMultiSelect
                                    ? selectedValues.includes(choice)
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
                                        if (key === "tools") {
                                          toggleToolChoice(key, choice, choices);
                                        } else if (isMultiSelect) {
                                          toggleMultiChoice(key, choice);
                                        } else {
                                          updateDraft((prev) => ({ ...prev, [key]: choice }));
                                        }
                                      },
                                    }}
                                  >
                                    <uicorner CornerRadius={new UDim(0, 0)} />
                                  </textbutton>
                                );
                              })}
                            </frame>
                          ) : spec.type === "boolean" ? (
                            <textbutton
                              LayoutOrder={2}
                              Size={new UDim2(0, 140, 0, 32)}
                              BackgroundColor3={val ? THEME.success : THEME.panel}
                              Text={val ? "Enabled (true)" : "Disabled (false)"}
                              TextColor3={val ? THEME.bg : THEME.text}
                              TextSize={12}
                              Font={Enum.Font.GothamBold}
                              Event={{ MouseButton1Click: () => updateDraft((prev) => ({ ...prev, [key]: !val })) }}
                            >
                              <uicorner CornerRadius={new UDim(0, 0)} />
                            </textbutton>
                          ) : (
                            <textbox
                              LayoutOrder={2}
                              Size={new UDim2(1, 0, 0, 34)}
                              BackgroundColor3={THEME.panel}
                              PlaceholderText={spec.placeholder ?? `Enter ${key}...`}
                              PlaceholderColor3={THEME.muted}
                              Text={tostring(val ?? "")}
                              TextColor3={THEME.text}
                              TextSize={13}
                              Font={Enum.Font.Gotham}
                              ClearTextOnFocus={false}
                              Change={{
                                Text: (rbx) => {
                                  // Keep the raw text so decimals like "1.6" can be typed; the server parses it
                                  const rawText = rbx.Text;
                                  updateDraft((prev) => ({ ...prev, [key]: rawText }));
                                },
                              }}
                            >
                              <uicorner CornerRadius={new UDim(0, 0)} />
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
                    BackgroundColor3={!canRunSelected ? THEME.card : selectedCommand.danger ? THEME.danger : THEME.accent}
                    Text={!canRunSelected ? `Requires ${selectedCommand.permission}` : busy ? "Executing..." : `Execute ${selectedCommand.name}`}
                    TextColor3={!canRunSelected ? THEME.muted : THEME.bg}
                    TextSize={14}
                    Font={Enum.Font.GothamBold}
                    Event={{ MouseButton1Click: handleRun }}
                  >
                    <uicorner CornerRadius={new UDim(0, 0)} />
                  </textbutton>
                </>
              ) : (
                <textlabel Size={new UDim2(1, 0, 1, 0)} BackgroundTransparency={1} Text="No matching commands." TextColor3={THEME.muted} TextSize={15} Font={Enum.Font.Gotham} />
              )}
            </frame>

            {/* Output Log */}
            <frame LayoutOrder={1} Size={new UDim2(1, 0, 0.35, -6)} BackgroundColor3={THEME.panel} BorderSizePixel={0}>
              <uicorner CornerRadius={new UDim(0, 0)} />
              <uistroke Color={THEME.border} Thickness={1} />
              <uipadding PaddingTop={new UDim(0, 10)} PaddingBottom={new UDim(0, 10)} PaddingLeft={new UDim(0, 12)} PaddingRight={new UDim(0, 12)} />
              <textlabel Size={new UDim2(0.7, 0, 0, 20)} BackgroundTransparency={1} Text="Activity Log" TextColor3={THEME.text} TextSize={13} Font={Enum.Font.GothamBold} TextXAlignment={Enum.TextXAlignment.Left} />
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
                <uicorner CornerRadius={new UDim(0, 0)} />
              </textbutton>
              <scrollingframe
                Position={new UDim2(0, 0, 0, 26)}
                Size={new UDim2(1, 0, 1, -26)}
                BackgroundTransparency={1}
                ScrollBarThickness={3}
                CanvasSize={UDim2.fromOffset(0, 0)}
                AutomaticCanvasSize={Enum.AutomaticSize.Y}
              >
                <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
                {snap.logs.map((entry, i) => (
                  <textlabel
                    key={entry.id}
                    LayoutOrder={i}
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
