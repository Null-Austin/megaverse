// On duty: click anyone to open their case file. Everything shown or done here is re-checked server side.
import React, { useEffect, useState } from "@rbxts/react";
import { GuiService, Players, ReplicatedStorage, UserInputService, Workspace } from "@rbxts/services";
import { BG_ELEVATED, GOLD, GRAPE, GREY, INK, PUTTY, RED, SLIME, WHITE } from "../common/theme";
import { Stage } from "../common/stage";
import { Button, Label, ModalShell, ScrollList, TextInput } from "../common/widgets";
import { useFit } from "../components/use-scale";
import { DataEditor } from "./data-editor";

const player = Players.LocalPlayer;

interface Card {
  ok: boolean;
  message: string;
  name: string;
  display: string;
  rank: string;
  age: number;
  role: string;
  health: number;
  blots: number;
  malice: number;
  outranked: boolean;
}
interface Case {
  action: string;
  reason: string;
  actorName: string;
  createdAt: number;
}

const ask = (action: string, id?: number) =>
  (ReplicatedStorage.WaitForChild("StaffMode") as RemoteFunction).InvokeServer(action, id) as Card;
const desk = (action: string, payload: unknown) =>
  (ReplicatedStorage.WaitForChild("ModerationRemotes").WaitForChild("StaffQuery") as RemoteFunction).InvokeServer(action, payload) as {
    ok: boolean;
    message?: string;
    history?: Case[];
    flags?: unknown[];
  };

function watch(who: Player) {
  const camera = Workspace.CurrentCamera;
  const humanoid = who.Character?.FindFirstChildOfClass("Humanoid");
  if (camera && humanoid) camera.CameraSubject = humanoid;
}

export function StaffMode() {
  const [duty, setDuty] = useState(player.GetAttribute("StaffMode") === true);
  const [who, setWho] = useState<Player>();
  const [card, setCard] = useState<Card>();
  const [history, setHistory] = useState<Case[]>([]);
  const [flags, setFlags] = useState(0);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("");
  const [db, setDb] = useState(false);
  const fit = useFit(700, 440);
  const developer = player.GetAttribute("CurrentRole") === "developer";

  const load = (target: Player) => {
    setWho(target);
    setCard(undefined);
    setHistory([]);
    setFlags(0);
    setDb(false);
    task.spawn(() => {
      const got = ask("card", target.UserId);
      if (!got.ok) return setStatus(got.message);
      setCard(got);
      const file = desk("dossier", target.UserId);
      setHistory(file.history ?? []);
      setFlags(file.flags?.size() ?? 0);
    });
  };

  const close = () => {
    setWho(undefined);
    setDb(false);
    watch(player);
  };

  useEffect(() => {
    const changed = player.GetAttributeChangedSignal("StaffMode").Connect(() => {
      const on = player.GetAttribute("StaffMode") === true;
      setDuty(on);
      if (!on) close();
    });
    return () => changed.Disconnect();
  }, []);

  useEffect(() => player.SetAttribute("CaseOpen", who !== undefined), [who]);

  useEffect(() => {
    if (!duty) return;
    const click = UserInputService.InputBegan.Connect((input, used) => {
      if (used) return;
      const kind = input.UserInputType;
      if (kind !== Enum.UserInputType.MouseButton1 && kind !== Enum.UserInputType.Touch) return;
      const camera = Workspace.CurrentCamera;
      if (!camera) return;
      const inset = GuiService.GetGuiInset()[0];
      const ray = camera.ScreenPointToRay(input.Position.X, input.Position.Y + (kind === Enum.UserInputType.Touch ? inset.Y : 0));
      const params = new RaycastParams();
      params.FilterType = Enum.RaycastFilterType.Exclude;
      params.FilterDescendantsInstances = player.Character ? [player.Character] : [];
      const hit = Workspace.Raycast(ray.Origin, ray.Direction.mul(500), params);
      const model = hit?.Instance.FindFirstAncestorOfClass("Model");
      const target = model ? Players.GetPlayerFromCharacter(model) : undefined;
      if (target) load(target);
    });
    return () => click.Disconnect();
  }, [duty]);

  const run = (action: string) => {
    if (!who) return;
    task.spawn(() => setStatus(ask(action, who.UserId).message));
  };
  const judge = (kind: string) => {
    if (!who) return;
    task.spawn(() => {
      const got = desk("act", { targetId: who.UserId, targetName: who.Name, kind, reason });
      setStatus(got.message ?? (got.ok ? "Done." : "No."));
      if (got.ok && who.Parent) load(who);
    });
  };

  const act = (text: string, x: number, color: Color3, onClick: () => void) => (
    <Button text={text} size={UDim2.fromOffset(100, 30)} position={UDim2.fromOffset(x, 0)} color={color} onClick={onClick} />
  );

  return (
    <screengui key="StaffMode" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={11}>
      <Stage>
        <frame BackgroundTransparency={1} AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -12, 0, 52)} Size={UDim2.fromOffset(150, 64)}>
          <Button text={duty ? "ON DUTY" : "Go on duty"} size={UDim2.fromOffset(150, 32)} color={duty ? GRAPE : BG_ELEVATED}
            textColor={duty ? SLIME : WHITE} onClick={() => task.spawn(() => setStatus(ask("duty").message))} />
          <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(-90, 36)} Size={UDim2.fromOffset(240, 20)} Text={status}
            TextColor3={SLIME} TextStrokeColor3={INK} TextStrokeTransparency={0} TextSize={14} Font={Enum.Font.PatrickHand}
            TextXAlignment={Enum.TextXAlignment.Right} />
        </frame>

        {who && !db && (
          <ModalShell title="Case File" subtitle={`${who.DisplayName}  @${who.Name}`} accent={GRAPE} size={UDim2.fromOffset(664, 412)}
            scale={fit} onClose={close}>
            {card ? (
              <Label size={new UDim2(1, 0, 0, 44)} textSize={16} color={PUTTY}
                text={`${card.rank}  -  id ${who.UserId}  -  account ${card.age} days  -  ${card.role}, ${card.health} HP\n${card.blots} Blots  -  malice ${card.malice}  -  ${flags} anticheat flags`} />
            ) : (
              <Label size={new UDim2(1, 0, 0, 44)} text="Pulling the file..." color={GREY} />
            )}
            <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 52)} Size={new UDim2(1, 0, 0, 30)}>
              {act("Watch", 0, BG_ELEVATED, () => watch(who))}
              {act("Go to", 108, BG_ELEVATED, () => run("goto"))}
              {act("Bring", 216, BG_ELEVATED, () => run("bring"))}
              {act("Freeze", 324, BG_ELEVATED, () => run("freeze"))}
              {developer && act("Database", 432, GOLD, () => setDb(true))}
            </frame>
            <frame BackgroundTransparency={1} Position={UDim2.fromOffset(0, 92)} Size={new UDim2(1, 0, 0, 30)}>
              <TextInput value={reason} placeholder="Reason (goes on their record)" size={UDim2.fromOffset(300, 30)} onChange={setReason} />
              {act("Warn", 310, GOLD, () => judge("warn"))}
              {act("Kick", 418, RED, () => judge("kick"))}
              {act("Ban", 526, RED, () => judge("ban"))}
            </frame>
            <ScrollList position={UDim2.fromOffset(0, 132)} size={new UDim2(1, 0, 1, -132)}>
              <uilistlayout Padding={new UDim(0, 3)} SortOrder={Enum.SortOrder.LayoutOrder} />
              {history.size() === 0 && <Label text="No history. Clean page." size={new UDim2(1, 0, 0, 22)} color={GREY} />}
              {history.map((c, i) => (
                <Label key={`h${i}`} order={i} size={new UDim2(1, -8, 0, 22)} textSize={14}
                  text={`${os.date("!%d %b", c.createdAt) as unknown as string}  ${c.action}  by ${c.actorName}: ${c.reason}`} />
              ))}
            </ScrollList>
          </ModalShell>
        )}
        {who && db && (
          <ModalShell title="Database" subtitle={who.Name} accent={GOLD} size={UDim2.fromOffset(664, 412)} scale={fit} onClose={() => setDb(false)}>
            <DataEditor key={`${who.UserId}`} initial={who.UserId} />
          </ModalShell>
        )}
      </Stage>
    </screengui>
  );
}
