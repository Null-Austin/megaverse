import React, { useEffect, useState } from "@rbxts/react";
import { Players, ReplicatedStorage, UserInputService } from "@rbxts/services";
import { AdminController } from "./admin-gui";
import {
  BG_BASE,
  BG_ELEVATED,
  BG_SURFACE,
  BLUE,
  BORDER,
  DEFAULT_PREVIEW_IMAGE,
  GOLD,
  GREEN,
  GREY,
  playUiSound,
  PUTTY,
  RED,
  WHITE,
} from "../common/theme";
import { Badge, Button, Divider, Label, ModalShell, Panel, PreviewImage, ScrollList } from "../common/widgets";
import { useScale } from "../components/use-scale";

type Listener = () => void;
let isOpen = false;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((fn) => fn());

export const UtgController = {
  open() {
    isOpen = true;
    emit();
  },
  close() {
    isOpen = false;
    emit();
  },
  toggle() {
    isOpen = !isOpen;
    emit();
  },
};

export function UtgGui() {
  const [, redraw] = useState(0);
  const [adminSnap, setAdminSnap] = useState(() => AdminController.getSnapshot());
  const [targetName, setTargetName] = useState(Players.LocalPlayer.Name);
  const [status, setStatus] = useState("");
  const [statusOk, setStatusOk] = useState(true);
  const [busy, setBusy] = useState(false);
  const scale = useScale(900, 560, 0.62, 1.08);

  useEffect(() => {
    const fn = () => redraw((n) => n + 1);
    listeners.add(fn);
    const unsub = AdminController.subscribeState(() => setAdminSnap(AdminController.getSnapshot()));
    return () => {
      listeners.delete(fn);
      unsub();
    };
  }, []);

  // Client-side blaster trigger while holding StormtrooperBlaster
  useEffect(() => {
    const conn = UserInputService.InputBegan.Connect((input, processed) => {
      if (processed || input.UserInputType !== Enum.UserInputType.MouseButton1) return;
      const char = Players.LocalPlayer.Character;
      if (!char?.FindFirstChild("StormtrooperBlaster") && !char?.FindFirstChild("BigIron")) return;
      const mouse = Players.LocalPlayer.GetMouse();
      const folder = ReplicatedStorage.FindFirstChild("UtgRemotes");
      const fire = folder?.FindFirstChild("UtgBlasterFire") as RemoteEvent | undefined;
      if (fire) fire.FireServer(mouse.Hit.Position);
    });
    return () => conn.Disconnect();
  }, []);

  const authorized = adminSnap.commands.size() > 0 && adminSnap.userPermission.lower() !== "user";
  if (!authorized || !isOpen) return undefined;

  const players = Players.GetPlayers();

  const runAction = (action: string) => {
    if (busy) return;
    setBusy(true);
    task.spawn(() => {
      const folder = ReplicatedStorage.FindFirstChild("UtgRemotes");
      const remote = folder?.FindFirstChild("UtgAction") as RemoteFunction | undefined;
      if (!remote) {
        setBusy(false);
        setStatusOk(false);
        setStatus("UTG service unavailable.");
        playUiSound("error");
        return;
      }
      const [ok, res] = pcall(() => remote.InvokeServer({ action, targetName }) as { ok: boolean; message: string });
      setBusy(false);
      if (!ok) {
        setStatusOk(false);
        setStatus("Action failed.");
        playUiSound("error");
        return;
      }
      setStatusOk(res.ok);
      setStatus(res.message);
      playUiSound(res.ok ? "confirm" : "error");
    });
  };

  return (
    <screengui key="UtgGui" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={32} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
      <ModalShell
        title="UTG // ADMIN ABUSE"
        accent={RED}
        size={UDim2.fromOffset(650, 448)}
        scale={scale}
        scrim={true}
        rightSlot={
          <Badge
            text="STAFF ONLY"
            color={RED}
            anchor={new Vector2(1, 0.5)}
            position={new UDim2(1, -44, 0.5, 0)}
            size={UDim2.fromOffset(78, 20)}
          />
        }
        onClose={() => UtgController.close()}
      >
        <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
          {/* Left: Target selector */}
          <Panel size={new UDim2(0, 180, 1, -30)} accentTop={GOLD} padding={8}>
            <Label text="TARGET" size={new UDim2(1, 0, 0, 16)} textSize={10} color={GOLD} mono />
            <ScrollList position={UDim2.fromOffset(0, 22)} size={new UDim2(1, 0, 1, -22)}>
              <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
              {players.map((p, i) => {
                const selected = p.Name === targetName;
                return (
                  <Button
                    key={p.UserId}
                    order={i}
                    text={p === Players.LocalPlayer ? `${p.DisplayName} (me)` : p.DisplayName}
                    size={new UDim2(1, -4, 0, 28)}
                    color={selected ? BG_ELEVATED : BG_BASE}
                    borderColor={selected ? GOLD : BORDER}
                    textColor={selected ? WHITE : PUTTY}
                    textSize={11}
                    accentBar={selected ? GOLD : undefined}
                    onClick={() => setTargetName(p.Name)}
                  />
                );
              })}
            </ScrollList>
          </Panel>

          {/* Right: Morph & Fun Presets */}
          <frame Position={UDim2.fromOffset(192, 0)} Size={new UDim2(1, -192, 1, -30)} BackgroundTransparency={1}>
            <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />

            <Panel order={0} size={new UDim2(1, 0, 0, 118)} accentLeft={RED} padding={10}>
              <PreviewImage
                image={DEFAULT_PREVIEW_IMAGE}
                size={UDim2.fromOffset(92, 92)}
                accent={RED}
                overlayText="R15 MORPH"
              />
              <Label text="R15 Storm Trooper" position={UDim2.fromOffset(104, 2)} size={new UDim2(1, -108, 0, 22)} textSize={16} color={WHITE} />
              <Label
                text="Strips original outfit, applies all 8 catalog armor pieces, sets 350 HP / 24 SPD, and equips the E-11 Heavy Blaster."
                position={UDim2.fromOffset(104, 26)}
                size={new UDim2(1, -108, 0, 38)}
                textSize={11}
                color={PUTTY}
                body
              />
              <Button
                text={busy ? "..." : "EQUIP STORM TROOPER"}
                position={UDim2.fromOffset(104, 68)}
                size={new UDim2(1, -108, 0, 30)}
                color={RED}
                borderColor={RED}
                textColor={WHITE}
                textSize={11}
                mono
                onClick={() => runAction("stormtrooper")}
              />
            </Panel>

            <Panel order={1} size={new UDim2(1, 0, 0, 118)} accentLeft={GOLD} padding={10}>
              <PreviewImage
                image={DEFAULT_PREVIEW_IMAGE}
                size={UDim2.fromOffset(92, 92)}
                accent={GOLD}
                overlayText="R15 MORPH"
              />
              <Label text="NCR Ranger" position={UDim2.fromOffset(104, 2)} size={new UDim2(1, -108, 0, 22)} textSize={16} color={WHITE} />
              <Label
                text="Strips original outfit, equips all 8 Ranger armor/duster/Winchester pieces, sets 400 HP / 22 SPD, and equips Big Iron."
                position={UDim2.fromOffset(104, 26)}
                size={new UDim2(1, -108, 0, 38)}
                textSize={11}
                color={PUTTY}
                body
              />
              <Button
                text={busy ? "..." : "EQUIP NCR RANGER"}
                position={UDim2.fromOffset(104, 68)}
                size={new UDim2(1, -108, 0, 30)}
                color={GOLD}
                borderColor={GOLD}
                textColor={BG_BASE}
                textSize={11}
                mono
                onClick={() => runAction("ncr_ranger")}
              />
            </Panel>

            <Divider order={2} />

            <frame LayoutOrder={3} Size={new UDim2(1, 0, 0, 40)} BackgroundTransparency={1}>
              <uilistlayout FillDirection={Enum.FillDirection.Horizontal} Padding={new UDim(0, 6)} />
              <Button
                text="BLASTER"
                size={UDim2.fromOffset(94, 34)}
                color={BG_SURFACE}
                borderColor={BLUE}
                textColor={BLUE}
                textSize={10}
                mono
                onClick={() => runAction("give_blaster")}
              />
              <Button
                text="BIG IRON"
                size={UDim2.fromOffset(96, 34)}
                color={BG_SURFACE}
                borderColor={GOLD}
                textColor={GOLD}
                textSize={10}
                mono
                onClick={() => runAction("give_big_iron")}
              />
              <Button
                text="SPEED"
                size={UDim2.fromOffset(92, 34)}
                color={BG_SURFACE}
                borderColor={GOLD}
                textColor={GOLD}
                textSize={10}
                mono
                onClick={() => runAction("super_speed")}
              />
              <Button
                text="RESET"
                size={UDim2.fromOffset(92, 34)}
                color={BG_SURFACE}
                borderColor={BORDER}
                textColor={GREY}
                textSize={10}
                mono
                onClick={() => runAction("reset")}
              />
            </frame>

            <Label
              order={4}
              text="Blaster: 85 DMG / 0.14s CD  •  Big Iron: 140 DMG / 0.42s CD + heavy knockback. Click LMB while equipped."
              size={new UDim2(1, 0, 0, 32)}
              textSize={10}
              color={GREY}
              mono
            />
          </frame>

          {/* Status line */}
          <Label
            text={status}
            position={new UDim2(0, 0, 1, -20)}
            size={new UDim2(1, 0, 0, 18)}
            color={statusOk ? GREEN : RED}
            textSize={11}
            mono
          />
        </frame>
      </ModalShell>
    </screengui>
  );
}
