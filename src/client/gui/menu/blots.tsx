// The Blot side of the shop: buying ink with Robux, mischief, and the book of where it all went.
// Nothing here grants anything. Buttons only ask; the server decides.
import React, { useState } from "@rbxts/react";
import { HttpService, MarketplaceService, Players, ReplicatedStorage } from "@rbxts/services";
import type { LedgerEntry } from "shared/economy/core";
import { BLOT_PACKS, PASSES } from "shared/game/store";
import { PRANKS, type Prank } from "shared/game/pranks";
import { BG_ELEVATED, BLOT, GOLD, GRAPE, GREEN, GREY, playUiSound, PUTTY, RED, WHITE } from "../common/theme";
import { Blot } from "../common/token";
import { Button, Label, Panel, ScrollList } from "../common/widgets";

const player = Players.LocalPlayer;
const list = UDim2.fromOffset(0, 42);
const listSize = new UDim2(1, 0, 1, -42);

function Row(props: { order: number; title: string; info: string; button: string; color: Color3; onClick: () => void; children?: React.ReactNode }) {
  return (
    <Panel order={props.order} size={new UDim2(1, -10, 0, 58)}>
      <Label text={props.title} size={new UDim2(1, -190, 0, 24)} position={UDim2.fromOffset(52, 6)} textSize={18} />
      <Label text={props.info} size={new UDim2(1, -190, 0, 20)} position={UDim2.fromOffset(52, 31)} textSize={12} color={PUTTY} body />
      <Blot size={32} position={UDim2.fromOffset(10, 13)} />
      {props.children}
      <Button text={props.button} color={props.color} size={UDim2.fromOffset(118, 34)} anchor={new Vector2(1, 0.5)}
        position={new UDim2(1, -12, 0.5, 0)} onClick={props.onClick} />
    </Panel>
  );
}

export function BlotPacks() {
  return (
    <ScrollList position={list} size={listSize}>
      <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {BLOT_PACKS.map((pack, i) => (
        <Row key={pack.key} order={i} title={`${pack.name}  -  ${pack.blots} Blots`} info={pack.info}
          button={pack.productId > 0 ? "Buy (Robux)" : "Not on sale yet"} color={pack.productId > 0 ? GREEN : BG_ELEVATED}
          onClick={() => {
            if (pack.productId > 0) MarketplaceService.PromptProductPurchase(player, pack.productId);
          }} />
      ))}
      {PASSES.map((pass, i) => {
        const owned = player.GetAttribute(`Pass_${pass.key}`) === true;
        return (
          <Row key={pass.key} order={10 + i} title={pass.name} info={pass.info}
            button={owned ? "Yours" : pass.passId > 0 ? "Get pass" : "Not on sale yet"}
            color={!owned && pass.passId > 0 ? GRAPE : BG_ELEVATED}
            onClick={() => {
              if (!owned && pass.passId > 0) MarketplaceService.PromptGamePassPurchase(player, pass.passId);
            }} />
        );
      })}
    </ScrollList>
  );
}

export function Mischief() {
  const [target, setTarget] = useState(0);
  const [armed, setArmed] = useState<string>();
  const [note, setNote] = useState("Lobby only. Pick a victim, then a trick.");
  const others = Players.GetPlayers().filter((p) => p !== player);
  const victim = others.size() > 0 ? others[target % others.size()] : undefined;

  const go = (prank: Prank) => {
    if (!prank.self && !victim) return setNote("Nobody else is here to bother.");
    // second click confirms, so a stray tap never spends anything
    if (armed !== prank.id) return setArmed(prank.id);
    setArmed(undefined);
    task.spawn(() => {
      const remote = ReplicatedStorage.WaitForChild("Prank") as RemoteFunction;
      const [ok, reply] = pcall(() => remote.InvokeServer(prank.id, victim?.Name ?? player.Name) as string);
      setNote(ok ? reply : "That didn't go through.");
    });
  };

  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)}>
      <Button text={victim ? `Victim: ${victim.DisplayName}  >` : "No victims yet"} size={UDim2.fromOffset(240, 30)}
        position={UDim2.fromOffset(0, 40)} color={RED} onClick={() => setTarget(target + 1)} />
      <Label text={note} size={new UDim2(1, -252, 0, 30)} position={UDim2.fromOffset(252, 40)} textSize={14} color={GOLD} />
      <ScrollList position={UDim2.fromOffset(0, 78)} size={new UDim2(1, 0, 1, -78)}>
        <uilistlayout Padding={new UDim(0, 8)} SortOrder={Enum.SortOrder.LayoutOrder} />
        {PRANKS.map((prank, i) => (
          <Row key={prank.id} order={i} title={prank.name} info={prank.info}
            button={armed === prank.id ? "Sure?" : `${prank.cost} Blots`} color={armed === prank.id ? RED : BLOT}
            onClick={() => { playUiSound("click"); go(prank); }} />
        ))}
      </ScrollList>
    </frame>
  );
}

export function BlotBook() {
  const [ok, decoded] = pcall(() => HttpService.JSONDecode((player.GetAttribute("Ledger") as string | undefined) ?? "[]") as LedgerEntry[]);
  const entries = ok ? (decoded as LedgerEntry[]) : [];
  const newest: LedgerEntry[] = [];
  for (let i = entries.size() - 1; i >= 0; i--) newest.push(entries[i]);

  return (
    <ScrollList position={list} size={listSize}>
      <uilistlayout Padding={new UDim(0, 4)} SortOrder={Enum.SortOrder.LayoutOrder} />
      {newest.size() === 0 && <Label text="Nothing written down yet. Play a round or catch a splat." size={new UDim2(1, -10, 0, 30)} color={GREY} textSize={16} />}
      {newest.map((e, i) => (
        <Panel key={`e${i}`} order={i} size={new UDim2(1, -10, 0, 30)}>
          <Label text={os.date("!%d %b %H:%M", e.t) as unknown as string} size={UDim2.fromOffset(100, 30)} position={UDim2.fromOffset(10, 0)} color={GREY} textSize={12} body />
          <Label text={e.why} size={new UDim2(1, -270, 1, 0)} position={UDim2.fromOffset(112, 0)} textSize={15} />
          <Label text={`${e.amount > 0 ? "+" : ""}${e.amount}`} size={UDim2.fromOffset(70, 30)} position={new UDim2(1, -150, 0, 0)} textSize={17} color={e.amount > 0 ? GREEN : RED} right />
          <Label text={`${e.balance}`} size={UDim2.fromOffset(60, 30)} position={new UDim2(1, -70, 0, 0)} textSize={15} color={WHITE} right />
        </Panel>
      ))}
    </ScrollList>
  );
}
