import React, { useEffect, useState } from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import EmoteWheel from "./components/emote-wheel";
import { VersionGui } from "./components/gui-version";
import { SprintMeter } from "./components/stamina-meter";
import { AdminController, AdminGui } from "./admin/admin-gui";
import EffectsGui from "./components/poison-effects";
import { CombatHud } from "../combat/combat-hud";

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
      <EffectsGui />
      <CombatHud />
    </>
  );

}

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
const root = createRoot(playerGui);

root.render(<App />);