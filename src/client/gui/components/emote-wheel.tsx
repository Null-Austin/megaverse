import React from "@rbxts/react";
import { Players } from "@rbxts/services";
import { ContextActionUtility as ContextActionService } from "shared/ContextActionUtility";
import { emotes } from "shared/animations";
import { arrangeButtons } from "shared/lib/cgui";
import { playAnimation } from "shared/lib/animations";
import { BG_BASE, BORDER, FONT_MONO, GREY } from "../common/theme";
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
      <frame
        Position={UDim2.fromScale(0.5, 0.5)}
        AnchorPoint={new Vector2(0.5, 0.5)}
        Size={UDim2.fromScale(0.46, 0.46)}
        BorderSizePixel={0}
        BackgroundColor3={BG_BASE}
        BackgroundTransparency={0.22}
      >
        <uicorner CornerRadius={new UDim(1, 0)} />
        <uistroke Color={BORDER} Thickness={1} ApplyStrokeMode={Enum.ApplyStrokeMode.Border} />
        <uiaspectratioconstraint AspectRatio={1} DominantAxis={Enum.DominantAxis.Height} />
        <uisizeconstraint MinSize={new Vector2(220, 220)} MaxSize={new Vector2(460, 460)} />

        {totalButtons === 0 && (
          <textlabel
            Size={UDim2.fromScale(1, 1)}
            BackgroundTransparency={1}
            Text="NO EMOTES EQUIPPED"
            TextColor3={GREY}
            Font={FONT_MONO}
            TextSize={12}
          />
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