import React from "@rbxts/react";
import { createRoot } from "@rbxts/react-roblox";
import { Players } from "@rbxts/services";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";

import { emotes } from "shared/animations";
import { arrangeButtons } from "shared/lib/cgui";

import { playAnimation } from "shared/lib/animations";
import { SmallSelector } from "./small-selector";

function EmoteWheel() {
  // only the ones you put on the wheel in your inventory
  const readWheel = () => ((Players.LocalPlayer.GetAttribute("Wheel") as string | undefined) ?? "").split(",");
  const [wheel, setWheel] = React.useState(readWheel);
  React.useEffect(() => {
    const conn = Players.LocalPlayer.GetAttributeChangedSignal("Wheel").Connect(() => setWheel(readWheel()));
    setWheel(readWheel());
    return () => conn.Disconnect();
  }, []);

  const selectors = emotes.filter((emote) => wheel.includes(emote.id)).map((emote) => ({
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

    // Keyboard B, D-pad Up, and mobile. Gamepad B is slide.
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
      Enum.KeyCode.DPadUp,
    );

    // Customize the mobile context button.
    ContextActionService.SetTitle(actionName, "Emotes");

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

        {totalButtons === 0 && (
          <textlabel Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} Text="no emotes on your wheel" TextColor3={new Color3(1, 1, 1)}
            Font={Enum.Font.GothamBold} TextSize={16} />
        )}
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