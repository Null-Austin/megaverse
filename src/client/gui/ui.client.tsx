import React, { useEffect, useState } from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import EmoteWheel from "./components/emote-wheel";
import { VersionGui } from "./components/gui-version";
import { SprintMeter } from "./components/stamina-meter";
import { AdminController, AdminGui } from "./admin/admin-gui";
import EffectsGui from "shared/poisonEffects";
import { MatchHud } from "./match/hud";
import { Menu } from "./menu/menu";
import { Results } from "./match/results";
import { TokenGame } from "./match/token-game";
import { useScale } from "./components/use-scale";

// phones have no F3
function AdminButton() {
  const scale = useScale(1100, 620, 0.7);
  return (
    <screengui key="AdminButton" ResetOnSpawn={false}>
      <textbutton
        AnchorPoint={new Vector2(1, 0)}
        Position={new UDim2(1, -12, 0, 8)}
        Size={UDim2.fromOffset(78, 34)}
        BackgroundColor3={Color3.fromRGB(22, 27, 36)}
        BorderSizePixel={0}
        Text="admin"
        TextColor3={Color3.fromRGB(236, 241, 248)}
        TextSize={15}
        Font={Enum.Font.GothamBold}
        Event={{ Activated: () => AdminController.toggle() }}
      >
        <uiscale Scale={scale} />
        <uicorner CornerRadius={new UDim(0, 8)} />
      </textbutton>
    </screengui>
  );
}

function App() {
  const [adminState, setAdminState] = useState(() => AdminController.getSnapshot());

  useEffect(() => {
    // Sync immediately in case admin.client.ts already populated commands/role
    setAdminState(AdminController.getSnapshot());

    return AdminController.subscribeState(() => {
      setAdminState(AdminController.getSnapshot());
    });
  }, []);

  const hasCommands = adminState.commands.size() > 0;

  const snap = adminState;
  const showAdmin =
    snap.visible &&
    snap.commands.size() > 0 &&
    snap.userPermission.lower() !== "user";

  return (
    <>
      <EmoteWheel />
      <VersionGui />
      <SprintMeter />
      {showAdmin && <AdminGui title="Admin Console" />}
      {hasCommands && <AdminButton />}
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