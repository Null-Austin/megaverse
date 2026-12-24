
import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";

import { SmallSelector } from "shared/components/small-selector";
import { arrangeButtons } from "shared/lib/cgui";

import { playAnimation } from "shared/lib/animations";

function App() {
  const selectors = [
    {
      text: "Wackyyy",
      callback: () => {
        print("Wackyyy!");
        playAnimation("rbxassetid://131026370659346", true);
      },
    },
    {
      text: "Give me the spin",
      callback: () => {
        print("Wackyyy!");
        playAnimation("rbxassetid://87181199258565", true);
      },
    },
  ];

  const totalButtons = selectors.size();

  return (
    <screengui ResetOnSpawn={false} IgnoreGuiInset={true}>
      <frame
        Position={UDim2.fromScale(0.5, 0.5)}
        AnchorPoint={new Vector2(0.5, 0.5)}
        Size={UDim2.fromScale(0.5, 0.5)}
        BorderSizePixel={0}
        BackgroundColor3={new Color3(0, 0, 0)}
        BackgroundTransparency={0.44}
      >
        <uicorner CornerRadius={new UDim(50)} />

        <uiaspectratioconstraint
          AspectRatio={1}
          DominantAxis={Enum.DominantAxis.Height}
        />

        <uisizeconstraint
          MinSize={new Vector2(200, 200)}
          MaxSize={new Vector2(800, 800)}
        />

        {selectors.map((selector, index) => {
          const layout = arrangeButtons(index, totalButtons);

          return (
            <SmallSelector
              key={index}
              text={selector.text}
              callback={selector.callback}
              position={layout.position}
              size={layout.size}
            />
          );
        })}
      </frame>
    </screengui>
  );
}

const playerGui = Players.LocalPlayer.WaitForChild("PlayerGui") as PlayerGui;
const root = createRoot(playerGui);

root.render(<App />);
