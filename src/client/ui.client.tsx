import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
 
print("1 - Imports complete");

const player = Players.LocalPlayer;
print("2 - Got player");

const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;
print("3 - Got PlayerGui");

const root = createRoot(playerGui);
print("4 - Created root");

root.render(
	<screengui
		ResetOnSpawn={false}
	>
		<textlabel
			Text="HELLO WORLD"
			Size={UDim2.fromScale(1, 1)}
			BackgroundTransparency={1}
			TextColor3={Color3.fromRGB(255, 255, 255)}
			TextSize={32}
		/>
	</screengui>,
);

print("5 - Render called");