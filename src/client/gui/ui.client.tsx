import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import EmoteWheel from "./components/emote-wheel";
import { VersionGui } from "./components/gui-version";
import { SprintMeter } from "./components/stamina-meter";
import { AdminGui } from "./components/admin-gui";

function App() {
  return (
    <>
      <EmoteWheel />
      <VersionGui />
      <SprintMeter />
      <AdminGui />
    </>
  );
}

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
const root = createRoot(playerGui);

root.render(<App />);