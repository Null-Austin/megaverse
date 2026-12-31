import React, { useState } from "@rbxts/react";
import { ReplicatedStorage } from "@rbxts/services";
import { emotes } from "shared/animations";
import { charactersFor } from "shared/game/characters";
import { OPTIONS } from "shared/game/options";
import { SKINS } from "shared/game/skins";
import { BLUE, CARD, DARK, GOLD, GREY, RED } from "../common/theme";
import { Button, Label } from "../common/widgets";

interface Data {
  points: number;
  malice: number;
  owned: string[];
  survivor: string;
  killer: string;
  skins: string[];
  wearing: { [character: string]: string };
  emotes: string[];
  wheel: string[];
  settings: { [id: string]: number };
}

interface Reply {
  ok: boolean;
  message: string;
  userId?: number;
  name?: string;
  profile?: Data;
}

interface Loaded {
  userId: number;
  name: string;
}

function Box({ text, position, size, onText, hint }: { text: string; position?: UDim2; size: UDim2; onText: (t: string) => void; hint?: string }) {
  return (
    <textbox Position={position} Size={size} BackgroundColor3={CARD} BorderSizePixel={0} ClearTextOnFocus={false} Text={text}
      PlaceholderText={hint} PlaceholderColor3={GREY} TextColor3={new Color3(1, 1, 1)} TextSize={14} Font={Enum.Font.Gotham}
      Change={{ Text: (box) => box.Text !== text && onText(box.Text) }}>
      <uicorner CornerRadius={new UDim(0, 6)} />
    </textbox>
  );
}

function Chips({ order, title, all, has, toggle }: { order: number; title: string; all: [string, string][]; has: string[]; toggle: (id: string) => void }) {
  return (
    <frame LayoutOrder={order} Size={new UDim2(1, -8, 0, 0)} AutomaticSize={Enum.AutomaticSize.Y} BackgroundTransparency={1}>
      <uilistlayout SortOrder={Enum.SortOrder.LayoutOrder} Padding={new UDim(0, 4)} />
      <Label order={0} text={title} size={new UDim2(1, 0, 0, 18)} color={GOLD} textSize={13} />
      <frame LayoutOrder={1} Size={new UDim2(1, 0, 0, 0)} AutomaticSize={Enum.AutomaticSize.Y} BackgroundTransparency={1}>
        <uigridlayout CellSize={UDim2.fromOffset(160, 28)} CellPadding={UDim2.fromOffset(6, 6)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {all.map(([id, name], i) => (
          <Button key={id} order={i} size={new UDim2()} text={name} textSize={12} color={has.includes(id) ? BLUE : DARK} onClick={() => toggle(id)} />
        ))}
      </frame>
    </frame>
  );
}

const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

export function DataEditor({ initial }: { initial?: number }) {
  const [query, setQuery] = useState("");
  const [who, setWho] = useState<Loaded>();
  const [data, setData] = useState<Data>();
  const [points, setPoints] = useState("");
  const [malice, setMalice] = useState("");
  const [status, setStatus] = useState("look someone up by name or user id");
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const call = (action: string, target: unknown, payload?: unknown) => {
    if (busy) return;
    setBusy(true);
    setArmed(false);
    setStatus("...");
    task.spawn(() => {
      const remote = ReplicatedStorage.WaitForChild("DataEditor") as RemoteFunction;
      const [ok, result] = pcall(() => remote.InvokeServer(action, target, payload) as Reply);
      setBusy(false);
      if (!ok) return setStatus("server didn't answer");
      setStatus(result.message);
      if (result.profile) {
        setData(result.profile);
        setPoints(tostring(result.profile.points));
        setMalice(tostring(result.profile.malice));
      }
      if (result.userId !== undefined) setWho({ userId: result.userId, name: result.name ?? "?" });
      else if (action === "load") {
        setWho(undefined);
        setData(undefined);
      }
    });
  };

  React.useEffect(() => {
    if (initial !== undefined) call("load", initial);
  }, [initial]);

  const change = (patch: Partial<Data>) => data && setData({ ...data, ...patch });
  const save = () => {
    if (!who || !data) return;
    call("save", who.userId, { ...data, points: tonumber(points) ?? data.points, malice: tonumber(malice) ?? data.malice });
  };

  return (
    <frame Size={UDim2.fromScale(1, 1)} BackgroundTransparency={1}>
      <Box size={new UDim2(1, -110, 0, 34)} text={query} onText={setQuery} hint="username or user id" />
      <Button text="Load" size={UDim2.fromOffset(100, 34)} position={new UDim2(1, -100, 0, 0)} color={BLUE} onClick={() => call("load", query)} />
      <Label text={who ? `${who.name} (${who.userId}) - ${status}` : status} size={new UDim2(1, 0, 0, 22)} position={UDim2.fromOffset(0, 40)}
        color={GREY} textSize={13} />

      {data && who && (
        <>
          <scrollingframe Position={UDim2.fromOffset(0, 66)} Size={new UDim2(1, 0, 1, -110)} BackgroundTransparency={1} BorderSizePixel={0}
            ScrollBarThickness={4} CanvasSize={new UDim2()} AutomaticCanvasSize={Enum.AutomaticSize.Y}>
            <uilistlayout Padding={new UDim(0, 10)} SortOrder={Enum.SortOrder.LayoutOrder} />
            <frame LayoutOrder={1} Size={new UDim2(1, -8, 0, 30)} BackgroundTransparency={1}>
              <Label text="Blots" size={UDim2.fromOffset(60, 30)} />
              <Box position={UDim2.fromOffset(62, 0)} size={UDim2.fromOffset(120, 30)} text={points} onText={setPoints} />
              <Label text="malice" size={UDim2.fromOffset(60, 30)} position={UDim2.fromOffset(204, 0)} />
              <Box position={UDim2.fromOffset(266, 0)} size={UDim2.fromOffset(120, 30)} text={malice} onText={setMalice} />
            </frame>
            <Chips order={2} title="survivor equipped" all={charactersFor("survivor").map((c) => [c.id, c.name])} has={[data.survivor]}
              toggle={(id) => change({ survivor: id })} />
            <Chips order={3} title="killer equipped" all={charactersFor("killer").map((c) => [c.id, c.name])} has={[data.killer]}
              toggle={(id) => change({ killer: id })} />
            <Chips order={4} title="skins owned" all={SKINS.map((s) => [s.id, `${s.name} (${s.character})`])} has={data.skins}
              toggle={(id) => change({ skins: flip(data.skins, id) })} />
            <Chips order={5} title="paid emotes owned" all={emotes.filter((e) => e.price > 0).map((e) => [e.id, e.text])} has={data.emotes}
              toggle={(id) => change({ emotes: flip(data.emotes, id) })} />
            <Label order={6} size={new UDim2(1, -8, 0, 18)} textSize={12} color={GREY}
              text={`settings: ${OPTIONS.map((o) => `${o.id}=${data.settings[o.id] ?? o.def}`).join("  ")}`} />
            <Button order={7} text="Reset their settings" size={UDim2.fromOffset(180, 28)} color={DARK} onClick={() => change({ settings: {} })} />
          </scrollingframe>

          <Button text="Ban" size={UDim2.fromOffset(80, 34)} position={new UDim2(1, -340, 1, -34)} color={RED} onClick={() => call("ban", who.userId, { reason: "DataEditor ban" })} />
          <Button text="Unban" size={UDim2.fromOffset(80, 34)} position={new UDim2(1, -252, 1, -34)} color={CARD} onClick={() => call("unban", who.userId)} />
          <Button text="Save" size={UDim2.fromOffset(160, 34)} position={new UDim2(1, -160, 1, -34)} color={BLUE} onClick={save} />
          <Button text={armed ? "click again to wipe" : "Wipe data"} size={UDim2.fromOffset(180, 34)} position={new UDim2(0, 0, 1, -34)}
            color={armed ? RED : CARD} onClick={() => (armed ? call("wipe", who.userId) : setArmed(true))} />
        </>
      )}
    </frame>
  );
}
