import React, { useEffect, useState } from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import EmoteWheel from "./components/emote-wheel";
import { VersionGui } from "./components/gui-version";
import { SprintMeter } from "./components/stamina-meter";
import { AdminController, AdminGui } from "./admin/admin-gui";
import { DevRoleBar } from "./admin/dev-role-bar";
import { ModerationPanel } from "./admin/moderation-panel";
import EffectsGui from "shared/poisonEffects";
import { MatchHud } from "./match/hud";
import { Menu } from "./menu/menu";
import { Results } from "./match/results";
import { TokenGame } from "./match/token-game";
import { useScale } from "./components/use-scale";
import { BORDER, CORNER_CTRL, DARK, GOLD, WHITE } from "./common/theme";

const localPlayer = Players.LocalPlayer;

// Compact top-right staff buttons (phones have no F3)
function StaffButtons({ modOpen, toggleMod }: { modOpen: boolean; toggleMod: () => void }) {
  const scale = useScale(1100, 620, 0.7);
  return (
    <screengui key="AdminButton" ResetOnSpawn={false}>
      <frame AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -12, 0, 8)} Size={UDim2.fromOffset(170, 30)} BackgroundTransparency={1}>
        <uiscale Scale={scale} />
        <uilistlayout FillDirection={Enum.FillDirection.Horizontal} HorizontalAlignment={Enum.HorizontalAlignment.Right} Padding={new UDim(0, 5)} />
        <textbutton
          Size={UDim2.fromOffset(82, 28)}
          BackgroundColor3={DARK}
          BorderSizePixel={0}
          Text={modOpen ? "Close Desk" : "Staff Desk"}
          TextColor3={GOLD}
          TextSize={11}
          Font={Enum.Font.RobotoMono}
          Event={{ Activated: toggleMod }}
        >
          <uicorner CornerRadius={CORNER_CTRL} />
          <uistroke Color={modOpen ? GOLD : BORDER} Thickness={1} />
        </textbutton>
        <textbutton
          Size={UDim2.fromOffset(72, 28)}
          BackgroundColor3={DARK}
          BorderSizePixel={0}
          Text="Admin"
          TextColor3={WHITE}
          TextSize={11}
          Font={Enum.Font.RobotoMono}
          Event={{ Activated: () => AdminController.toggle() }}
        >
          <uicorner CornerRadius={CORNER_CTRL} />
          <uistroke Color={BORDER} Thickness={1} />
        </textbutton>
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
      {showAdmin && <AdminGui title="Admin Console" />}
      {modOpen && hasCommands && <ModerationPanel onClose={() => setModOpen(false)} />}
      {hasCommands && <StaffButtons modOpen={modOpen} toggleMod={() => setModOpen((v) => !v)} />}
      {isBaseDev && <DevRoleBar currentRole={currentRole} />}
      <EffectsGui />
      <MatchHud />
      <Menu />
      <TokenGame />
      <Results />
    </>
  );
}

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
const root = createRoot(playerGui);
root.render(<App />);
