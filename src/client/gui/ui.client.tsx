import React, { useEffect, useState } from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import EmoteWheel from "./components/emote-wheel";
import { VersionGui } from "./components/gui-version";
import { SprintMeter } from "./components/stamina-meter";
import { AdminController, AdminGui } from "./admin/admin-gui";
import { CommandConsole, CommandConsoleController } from "./admin/command-console";
import { UtgGui } from "./admin/utg-gui";
import { DevRoleBar } from "./admin/dev-role-bar";
import { ModerationPanel } from "./admin/moderation-panel";
import { StaffMode } from "./admin/staff-mode";
import { Notices } from "./match/notices";
import EffectsGui from "shared/poisonEffects";
import { MatchHud } from "./match/hud";
import { Menu } from "./menu/menu";
import { Results } from "./match/results";
import { TokenGame } from "./match/token-game";
import { useScale, useStage } from "./components/use-scale";
import { BG_BASE, BG_ELEVATED, BLUE, BORDER, GOLD, WHITE } from "./common/theme";
import { Button } from "./common/widgets";

const localPlayer = Players.LocalPlayer;

// Compact top-right staff buttons (phones have no F3)
// the effects tray lives in shared, so hand it the screen scale from here
function Effects() {
  return <EffectsGui scale={useStage().scale} />;
}

function StaffButtons({ modOpen, toggleMod }: { modOpen: boolean; toggleMod: () => void }) {
  const scale = useScale(1100, 620, 0.7);
  return (
    <screengui key="AdminButton" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={12}>
      <frame
        AnchorPoint={new Vector2(1, 0)}
        Position={new UDim2(1, -12, 0, 12)}
        Size={UDim2.fromOffset(214, 28)}
        BackgroundTransparency={1}
      >
        <uiscale Scale={scale} />
        <uilistlayout
          FillDirection={Enum.FillDirection.Horizontal}
          HorizontalAlignment={Enum.HorizontalAlignment.Right}
          Padding={new UDim(0, 5)}
        />
        <Button
          text=";"
          size={UDim2.fromOffset(32, 28)}
          color={BG_BASE}
          borderColor={BLUE}
          textColor={BLUE}
          textSize={14}
          mono
          onClick={() => CommandConsoleController.toggleBar()}
        />
        <Button
          text={modOpen ? "Close Desk" : "Staff Desk"}
          size={UDim2.fromOffset(88, 28)}
          color={modOpen ? BG_ELEVATED : BG_BASE}
          borderColor={modOpen ? GOLD : BORDER}
          textColor={GOLD}
          textSize={11}
          mono
          onClick={toggleMod}
        />
        <Button
          text="Admin"
          size={UDim2.fromOffset(74, 28)}
          color={BG_BASE}
          borderColor={BORDER}
          textColor={WHITE}
          textSize={11}
          mono
          onClick={() => AdminController.toggle()}
        />
      </frame>
    </screengui>
  );
}

function App() {
  const [adminState, setAdminState] = useState(() => AdminController.getSnapshot());
  const [modOpen, setModOpen] = useState(false);
  const [isBaseDev, setIsBaseDev] = useState(() => localPlayer.GetAttribute("IsBaseDev") === true);
  const [currentRole, setCurrentRole] = useState(() => (localPlayer.GetAttribute("CurrentRole") as string | undefined) ?? "user");

  useEffect(() => {
    setAdminState(AdminController.getSnapshot());
    const unsub = AdminController.subscribeState(() => {
      setAdminState(AdminController.getSnapshot());
    });
    const c1 = localPlayer.GetAttributeChangedSignal("IsBaseDev").Connect(() => {
      setIsBaseDev(localPlayer.GetAttribute("IsBaseDev") === true);
    });
    const c2 = localPlayer.GetAttributeChangedSignal("CurrentRole").Connect(() => {
      setCurrentRole((localPlayer.GetAttribute("CurrentRole") as string | undefined) ?? "user");
    });
    return () => {
      unsub();
      c1.Disconnect();
      c2.Disconnect();
    };
  }, []);

  const hasCommands = adminState.commands.size() > 0;
  const showAdmin = adminState.visible && hasCommands && adminState.userPermission.lower() !== "user";

  return (
    <>
      <EmoteWheel />
      <VersionGui />
      <SprintMeter />
      <CommandConsole />
      <UtgGui />
      {showAdmin && <AdminGui title="Admin Console" />}
      {modOpen && hasCommands && <ModerationPanel onClose={() => setModOpen(false)} />}
      {hasCommands && <StaffButtons modOpen={modOpen} toggleMod={() => setModOpen((v) => !v)} />}
      {(currentRole === "moderator" || currentRole === "admin" || currentRole === "buddy" || currentRole === "developer") && <StaffMode />}
      {isBaseDev && <DevRoleBar currentRole={currentRole} />}
      <Effects />
      <MatchHud />
      <Menu />
      <TokenGame />
      <Results />
      <Notices />
    </>
  );
}

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
const root = createRoot(playerGui);
root.render(<App />);
