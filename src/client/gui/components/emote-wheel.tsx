import React from "@rbxts/react";
import { Players } from "@rbxts/services";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";
import { emotes } from "shared/animations";
import { playAnimation } from "shared/lib/animations";
import { FONT_DISPLAY, GREY, MUTED } from "../common/theme";
import { Stage } from "../common/stage";
import { Token } from "../common/token";
import { SmallSelector } from "./small-selector";

function EmoteWheel() {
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

    ContextActionService.SetTitle(actionName, "Emotes");

    let deathConnection: RBXScriptConnection | undefined;
    const watchCharacter = (character: Model) => {
      deathConnection?.Disconnect();
      const humanoid = character.WaitForChild("Humanoid") as Humanoid;
      deathConnection = humanoid.Died.Connect(() => setEnabled(false));
    };

    if (player.Character) watchCharacter(player.Character);
    const characterConnection = player.CharacterAdded.Connect(watchCharacter);

    return () => {
      ContextActionService.UnbindAction(actionName);
      deathConnection?.Disconnect();
      characterConnection.Disconnect();
    };
  }, []);

  return (
    <screengui key="EmoteWheel" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={10} Enabled={enabled}>
      <Stage>
        <frame AnchorPoint={new Vector2(0.5, 0.5)} Position={UDim2.fromScale(0.5, 0.5)} Size={UDim2.fromOffset(420, 420)}
          BackgroundTransparency={1}>
          <Token width={108} accent={MUTED} anchor={new Vector2(0.5, 0.5)} position={UDim2.fromScale(0.5, 0.5)}>
            <textlabel Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1} Font={FONT_DISPLAY} TextColor3={GREY} TextSize={16}
              Text={totalButtons === 0 ? "NO EMOTES" : "EMOTE"} />
          </Token>
          {selectors.map((selector, index) => {
            const angle = (math.pi * 2 * index) / math.max(1, totalButtons) - math.pi / 2;
            return (
              <SmallSelector key={index} text={selector.text} callback={selector.callback}
                position={new UDim2(0.5, math.cos(angle) * 156, 0.5, math.sin(angle) * 156)} />
            );
          })}
        </frame>
      </Stage>
    </screengui>
  );
}

export default EmoteWheel;