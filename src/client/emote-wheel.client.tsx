import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players, ContextActionService } from "@rbxts/services";

import { SmallSelector } from "shared/components/small-selector";
import { arrangeButtons } from "shared/lib/cgui";

import { playAnimation } from "shared/lib/animations";

function App() {
  const selectors = [
    {
      text: "Wackyyy",
      callback: () => {
        playAnimation("rbxassetid://131026370659346", true);
      },
    },
    {
      text: "Give me the spin",
      callback: () => {
        playAnimation("rbxassetid://87181199258565", true);
      },
    },
    {
      text: "🔥Jump",
      callback: () => {
        playAnimation("rbxassetid://108703655499958", true);
      },
    },
    {
      text: "Mesmerizer",
      callback: () => {
        playAnimation("rbxassetid://88061279235432", true);
      },
    },
    {
      text: "Gangnam Style",
      callback: () => {
        playAnimation("rbxassetid://103183456307810", true);
      },
    },
  ];

  const totalButtons = selectors.size();

  const [enabled, setEnabled] = React.useState(false);

  React.useEffect(() => {
    const player = Players.LocalPlayer;
    const actionName = "ToggleEmoteWheel";

    // Keyboard B, gamepad B, D-pad Up, and mobile.
    ContextActionService.BindAction(
      actionName,
      (_, inputState) => {
        if (inputState === Enum.UserInputState.Begin) {
          setEnabled((current) => !current);
        }

        return Enum.ContextActionResult.Sink;
      },
      true,
      Enum.KeyCode.B,
      Enum.KeyCode.ButtonB,
      Enum.KeyCode.DPadUp,
    );

    // Customize the mobile context button.
    ContextActionService.SetTitle(actionName, "Emotes");
    ContextActionService.SetPosition(
      actionName,
      UDim2.fromScale(0.8, 0.65),
    );

    // Force the wheel closed when the character dies.
    let deathConnection: RBXScriptConnection | undefined;

    const watchCharacter = (character: Model) => {
      deathConnection?.Disconnect();

      const humanoid = character.WaitForChild("Humanoid") as Humanoid;

      deathConnection = humanoid.Died.Connect(() => {
        setEnabled(false);
      });
    };

    if (player.Character) {
      watchCharacter(player.Character);
    }

    const characterConnection = player.CharacterAdded.Connect(watchCharacter);

    // Cleanup when React unmounts the component.
    return () => {
      ContextActionService.UnbindAction(actionName);

      deathConnection?.Disconnect();
      characterConnection.Disconnect();
    };
  }, []);

  return (
    <screengui
      ResetOnSpawn={false}
      IgnoreGuiInset={true}
      Enabled={enabled}
    >
      <frame
        Position={UDim2.fromScale(0.5, 0.5)}
        AnchorPoint={new Vector2(0.5, 0.5)}
        Size={UDim2.fromScale(0.5, 0.5)}
        BorderSizePixel={0}
        BackgroundColor3={new Color3(0, 0, 0)}
        BackgroundTransparency={0.44}
      >
        <uicorner CornerRadius={new UDim(50, 0)} />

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