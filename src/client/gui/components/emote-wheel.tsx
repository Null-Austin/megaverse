import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";

import { emotes } from "shared/animations";
import { arrangeButtons } from "shared/lib/cgui";

import { playAnimation } from "shared/lib/animations";
import { SmallSelector } from "./small-selector";

function EmoteWheel() {
  const selectors = emotes.map((emote) => ({
    text: emote.text,
    callback: () => {
      playAnimation(emote.animationId, true);
    },
  }));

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
      new UDim2(0.90, 0, 0.50, 0),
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

export default EmoteWheel;