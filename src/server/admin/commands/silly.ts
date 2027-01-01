import { allowTeleport } from "../../anticheat/engine";
import { Debris, Lighting, ReplicatedStorage, TextService, Workspace } from "@rbxts/services";
import { getEffectRemote } from "shared/game/net";
import { CHEESE, cheeseChunk, confetti, honk } from "../../game/silly";
import { effects } from "../../game/state";
import { num, rootOf, whoOption } from "./util";
import { resolveTargetPlayers, type AdminCommandModule, type CommandOptionSpec, type RoleName } from "./types";

const NORMAL_GRAVITY = Workspace.Gravity;
let moonToken = 0;
let discoRunning = false;
let rainReady = 0;

function onPlayers(
  id: string,
  name: string,
  description: string,
  extra: Record<string, CommandOptionSpec>,
  run: (target: Player, character: Model, args: Record<string, unknown>) => void,
  permission: RoleName = "buddy",
): AdminCommandModule {
  return {
    spec: { id, name, description, permission, category: "silly", options: { who: whoOption, ...extra } },
    execute: ({ executor, args, log }) => {
      const targets = resolveTargetPlayers(args.who, executor);
      let hit = 0;
      for (const target of targets) {
        if (!target.Character) continue;
        run(target, target.Character, args);
        hit++;
      }
      log(hit > 0 ? `${name} x${hit}` : "Pick someone first.", hit > 0 ? "success" : "warn");
    },
  };
}

function global(
  id: string,
  name: string,
  description: string,
  options: Record<string, CommandOptionSpec>,
  run: (args: Record<string, unknown>) => void,
): AdminCommandModule {
  return {
    spec: { id, name, description, permission: "buddy", category: "silly", options },
    execute: ({ args, log }) => {
      run(args);
      log(name, "success");
    },
  };
}

export const sillyCommands: AdminCommandModule[] = [
  global("cheeserain", "Cheese Rain", "It's raining cheese. Hallelujah.", {}, () => {
    if (os.clock() < rainReady) return;
    rainReady = os.clock() + 8;
    for (let i = 0; i < 120; i++) {
      task.delay(i * 0.04, () => {
        const chunk = cheeseChunk(math.random(10, 30) / 10);
        chunk.CanTouch = false;
        chunk.CFrame = new CFrame(math.random(-50, 50), 60, math.random(-50, 50));
        chunk.Parent = Workspace;
        Debris.AddItem(chunk, 7);
      });
    }
  }),
  onPlayers("confetti", "Confetti", "yippee", {}, (target) => {
    const root = rootOf(target);
    if (root) confetti(root.Position);
    effects.FireClient(target, "party");
  }),
  onPlayers("cheesehat", "Cheese Hat", "The highest honour.", {}, (_target, character) => {
    const head = character.FindFirstChild("Head") as BasePart | undefined;
    if (!head || character.FindFirstChild("CheeseHat")) return;
    const hat = cheeseChunk(1.8);
    hat.Name = "CheeseHat";
    hat.Color = CHEESE;
    hat.CanCollide = false;
    hat.Massless = true;
    hat.CFrame = head.CFrame.add(new Vector3(0, head.Size.Y / 2 + 0.9, 0));
    const weld = new Instance("WeldConstraint");
    weld.Part0 = head;
    weld.Part1 = hat;
    weld.Parent = hat;
    hat.Parent = character;
  }),
  onPlayers("bighead", "Big Head", "2000s cheat code.",
    { size: { type: "number", label: "Head size", defaultValue: 2.5 } },
    (_target, character, args) => {
      const scale = character.FindFirstChildOfClass("Humanoid")?.FindFirstChild("HeadScale") as NumberValue | undefined;
      if (scale) scale.Value = num(args.size, 2.5, 0.01, 100);
    }),
  onPlayers("size", "Size", "Tiny or huge. 1 is normal.",
    { size: { type: "number", label: "Size", defaultValue: 2 } },
    (_target, character, args) => character.ScaleTo(num(args.size, 1, 0.01, 100)), "buddy"),
  onPlayers("spin", "Spin", "You spin me right round.", {}, (target) => {
    const root = rootOf(target);
    if (!root) return;
    const spin = new Instance("BodyAngularVelocity");
    spin.MaxTorque = new Vector3(0, 1e6, 0);
    spin.AngularVelocity = new Vector3(0, 30, 0);
    spin.Parent = root;
    Debris.AddItem(spin, 4);
  }),
  onPlayers("fling", "Fling", "Bye bye.", {}, (target) => {
    allowTeleport(target, 4);
    getEffectRemote().FireClient(target, "push", new Vector3(math.random(-90, 90), 160, math.random(-90, 90)));
  }, "buddy"),
  global("disco", "Disco", "Party lights for 15 seconds.", {}, () => {
    if (discoRunning) return;
    discoRunning = true;
    const tint = new Instance("ColorCorrectionEffect");
    tint.Parent = Lighting;
    task.spawn(() => {
      for (let i = 0; i < 40; i++) {
        tint.TintColor = Color3.fromHSV((i * 0.17) % 1, 0.45, 1);
        if (i % 4 === 0) honk(1 + (i % 12) * 0.1);
        task.wait(0.375);
      }
      tint.Destroy();
      discoRunning = false;
    });
  }),
  global("moon", "Moon Gravity", "Floaty for 30 seconds.", {}, () => {
    const token = ++moonToken;
    Workspace.Gravity = 40;
    task.delay(30, () => {
      if (token === moonToken) Workspace.Gravity = NORMAL_GRAVITY;
    });
  }),
  global("honk", "Honk", "Honk.", {}, () => honk()),
  {
    spec: {
      id: "announce",
      name: "Announce",
      description: "Big text on everyone's screen.",
      permission: "buddy",
      category: "silly",
      options: { message: { type: "string", label: "Message" } },
    },
    execute: ({ executor, args, log }) => {
      if (!typeIs(args.message, "string") || args.message.size() === 0) {
        log("Type something first.", "warn");
        return;
      }
      // roblox requires player typed text to be filtered before showing it to others
      const [ok, clean] = pcall(() =>
        TextService.FilterStringAsync(args.message as string, executor.UserId).GetNonChatStringForBroadcastAsync(),
      );
      if (!ok) {
        log("Couldn't filter that, not sending it.", "error");
        return;
      }
      (ReplicatedStorage.FindFirstChild("Match")?.FindFirstChild("Effect") as RemoteEvent | undefined)?.FireAllClients(
        "banner",
        (clean as string).sub(1, 80),
      );
      log("Sent.", "success");
    },
  },
];
