import { console } from "shared/console";
import { makeHello } from "shared/module";
import React from "@rbxts/react";
import { createPortal, createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";

print(makeHello("from megaverse"));

function App() {
	return (
		<screengui ResetOnSpawn={false}>
			<textlabel
				Text="Hello" 
				Size={new UDim2(0, 200, 0, 50)}
				Position={new UDim2(0.5, 0, 0.5, 0)} 
				AnchorPoint={new Vector2(0.5, 0.5)}
			/> 
		</screengui>
	); 
}

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
const root = createRoot(new Instance("Folder"));
root.render(createPortal(<App />, playerGui));