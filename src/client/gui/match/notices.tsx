// Sticky notes for announcements and Blot changes, and the card you get when you die.
import React, { useEffect, useState } from "@rbxts/react";
import { HttpService, Players } from "@rbxts/services";
import type { LedgerEntry } from "shared/economy/core";
import { getEffectRemote } from "shared/game/net";
import { playUiSound, FONT_HAND, FONT_TITLE, PAPER, PENCIL, RED, WHITE } from "../common/theme";
import { Stage } from "../common/stage";
import { Blot, LongHex } from "../common/token";

const player = Players.LocalPlayer;

interface Note {
  id: number;
  text: string;
  blot: boolean;
}

const LINES = ["You got erased.", "Scribbled out.", "Back to the drawing board.", "That's going in the margin."];

export function Notices() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [died, setDied] = useState<string>();

  useEffect(() => {
    let nextId = 0;
    const push = (text: string, blot: boolean) => {
      const id = ++nextId;
      playUiSound("tab");
      setNotes((old) => {
        const kept: Note[] = [];
        for (let i = math.max(0, old.size() - 3); i < old.size(); i++) kept.push(old[i]);
        kept.push({ id, text, blot });
        return kept;
      });
      task.delay(3.5, () => setNotes((old) => old.filter((n) => n.id !== id)));
    };

    const effects = getEffectRemote().OnClientEvent.Connect((kind: unknown, value: unknown) => {
      if (kind === "banner" && typeIs(value, "string")) push(value, false);
    });

    let seen = os.time();
    let balance = -1;
    const ledger = player.GetAttributeChangedSignal("Ledger").Connect(() => {
      const [ok, got] = pcall(() => HttpService.JSONDecode(player.GetAttribute("Ledger") as string) as LedgerEntry[]);
      if (!ok) return;
      const entries = got as LedgerEntry[];
      const newest = entries.size() > 0 ? entries[entries.size() - 1] : undefined;
      if (!newest || newest.t < seen || newest.balance === balance) return;
      seen = newest.t;
      balance = newest.balance;
      push(`${newest.amount > 0 ? "+" : ""}${newest.amount}  ${newest.why}`, true);
    });

    const hook = (character: Model) => {
      setDied(undefined);
      const humanoid = character.WaitForChild("Humanoid") as Humanoid;
      humanoid.Died.Once(() => setDied(LINES[math.random(0, LINES.size() - 1)]));
    };
    const spawned = player.CharacterAdded.Connect(hook);
    if (player.Character) task.spawn(hook, player.Character);

    return () => {
      effects.Disconnect();
      ledger.Disconnect();
      spawned.Disconnect();
    };
  }, []);

  return (
    <screengui key="Notices" ResetOnSpawn={false} IgnoreGuiInset={true} DisplayOrder={15}>
      <Stage>
        <frame BackgroundTransparency={1} AnchorPoint={new Vector2(1, 0)} Position={new UDim2(1, -16, 0.2, 0)} Size={UDim2.fromOffset(290, 320)}>
          <uilistlayout Padding={new UDim(0, 10)} HorizontalAlignment={Enum.HorizontalAlignment.Right} SortOrder={Enum.SortOrder.LayoutOrder} />
          {notes.map((note) => (
            <LongHex key={`${note.id}`} order={note.id} width={270} height={52} color={PAPER} tilt={note.id % 2 === 0 ? 2 : -1.6}>
              {note.blot && <Blot size={28} position={UDim2.fromOffset(8, 12)} />}
              <textlabel BackgroundTransparency={1} Position={UDim2.fromOffset(note.blot ? 42 : 10, 0)}
                Size={new UDim2(1, note.blot ? -50 : -20, 1, 0)} Font={FONT_HAND} Text={note.text} TextSize={19} TextWrapped={true}
                TextColor3={PENCIL} />
            </LongHex>
          ))}
        </frame>
        {died !== undefined && (
          <LongHex width={460} height={110} color={PENCIL} edge={RED} anchor={new Vector2(0.5, 0.5)} position={UDim2.fromScale(0.5, 0.36)} tilt={-2}>
            <textlabel BackgroundTransparency={1} Size={new UDim2(1, 0, 0, 66)} Position={UDim2.fromOffset(0, 8)} Font={FONT_TITLE} Text={died}
              TextSize={30} TextColor3={WHITE} TextWrapped={true} />
            <textlabel BackgroundTransparency={1} Size={new UDim2(1, 0, 0, 24)} Position={UDim2.fromOffset(0, 74)} Font={FONT_HAND}
              Text="redrawing you..." TextSize={20} TextColor3={PAPER} />
          </LongHex>
        )}
      </Stage>
    </screengui>
  );
}
