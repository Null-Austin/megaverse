import { Players, TextChatService, TextService, TweenService, Workspace } from "@rbxts/services";
import { BORDER, FONT_HAND, PAPER, PENCIL } from "../gui/common/theme";

// Our own bubble chat: paper notes that pop in, write themselves out and slide up as new ones arrive.

const MAX_BUBBLES = 3;
const MAX_WIDTH = 230;
const TEXT_SIZE = 21;
const GAP = 6;
// walls hide bubbles and they stop showing past this, so chatting doesn't give hiders away map-wide
const RANGE = 70;

const MOVE = new TweenInfo(0.3, Enum.EasingStyle.Quint, Enum.EasingDirection.Out);
const POP = new TweenInfo(0.34, Enum.EasingStyle.Back, Enum.EasingDirection.Out);
const FADE = new TweenInfo(0.25, Enum.EasingStyle.Quad, Enum.EasingDirection.In);

interface Bubble {
  id: string;
  frame: Frame;
  stroke: UIStroke;
  scale: UIScale;
  label: TextLabel;
  tail: Frame;
  tailStroke: UIStroke;
  patch: Frame;
  height: number;
  expiry?: thread;
}

interface Stack {
  gui: BillboardGui;
  // oldest first
  bubbles: Bubble[];
}

const me = Players.LocalPlayer;
const playerGui = me.WaitForChild("PlayerGui") as PlayerGui;
const stacks = new Map<Model, Stack>();

function tween(object: Instance, info: TweenInfo, goal: object) {
  TweenService.Create(object, info, goal as never).Play();
}

function make<T extends keyof CreatableInstances>(className: T, parent: Instance, props: object): CreatableInstances[T] {
  const object = new Instance(className);
  for (const [key, value] of pairs(props as unknown as Record<string, never>)) {
    (object as unknown as Record<string, unknown>)[key as string] = value;
  }
  object.Parent = parent;
  return object;
}

function uiScale() {
  const view = Workspace.CurrentCamera?.ViewportSize;
  return view && view.Y < 500 ? 0.8 : 1;
}

function getStack(character: Model, head: BasePart): Stack {
  let stack = stacks.get(character);
  if (stack) return stack;

  const gui = make("BillboardGui", playerGui, {
    Name: "ChatBubbles",
    Adornee: head,
    Size: UDim2.fromOffset(300, 300),
    // grow upward from a point above the nametag
    SizeOffset: new Vector2(0, 0.5),
    StudsOffsetWorldSpace: new Vector3(0, 3.1, 0),
    MaxDistance: RANGE,
    LightInfluence: 0,
    AlwaysOnTop: false,
    ResetOnSpawn: false,
    ZIndexBehavior: Enum.ZIndexBehavior.Sibling,
  });
  stack = { gui, bubbles: [] };
  stacks.set(character, stack);

  character.AncestryChanged.Connect(() => {
    if (character.IsDescendantOf(Workspace)) return;
    gui.Destroy();
    stacks.delete(character);
  });
  return stack;
}

// newest sits at the bottom with the tail, older ones glide up and shrink a little
function layout(stack: Stack) {
  const base = uiScale();
  let offset = 12;
  for (let i = stack.bubbles.size() - 1; i >= 0; i--) {
    const bubble = stack.bubbles[i];
    const newest = i === stack.bubbles.size() - 1;
    const scale = base * (newest ? 1 : 0.92);
    tween(bubble.frame, MOVE, { Position: new UDim2(0.5, 0, 1, -offset) });
    tween(bubble.scale, newest ? POP : MOVE, { Scale: scale });
    bubble.tail.Visible = newest;
    bubble.patch.Visible = newest;
    offset += bubble.height * scale + GAP;
  }
}

function remove(stack: Stack, bubble: Bubble) {
  const index = stack.bubbles.indexOf(bubble);
  if (index < 0) return;
  stack.bubbles.remove(index);

  for (const part of [bubble.frame, bubble.tail, bubble.patch]) tween(part, FADE, { BackgroundTransparency: 1 });
  for (const stroke of [bubble.stroke, bubble.tailStroke]) tween(stroke, FADE, { Transparency: 1 });
  tween(bubble.label, FADE, { TextTransparency: 1 });
  tween(bubble.scale, FADE, { Scale: bubble.scale.Scale * 0.7 });
  tween(bubble.frame, FADE, { Position: bubble.frame.Position.add(UDim2.fromOffset(0, -14)) });
  task.delay(FADE.Time, () => bubble.frame.Destroy());
  layout(stack);
}

// chat text can arrive with < and friends escaped
function plain(text: string) {
  const codes: [string, string][] = [["&lt;", "<"], ["&gt;", ">"], ["&quot;", '"'], ["&apos;", "'"], ["&amp;", "&"]];
  let out = text;
  for (const [code, char] of codes) out = out.gsub(code, char)[0];
  return out;
}

function sizeFor(text: string) {
  const bounds = TextService.GetTextSize(text, TEXT_SIZE, FONT_HAND, new Vector2(MAX_WIDTH, 1000));
  return new Vector2(math.ceil(bounds.X) + 30, math.ceil(bounds.Y) + 16);
}

function write(label: TextLabel, text: string) {
  const length = utf8.len(text)[0];
  if (length === false || length === undefined) return;
  label.MaxVisibleGraphemes = 0;
  const reveal = TweenService.Create(
    label,
    new TweenInfo(math.clamp((length as number) * 0.018, 0.1, 0.7), Enum.EasingStyle.Linear),
    { MaxVisibleGraphemes: length as number },
  );
  reveal.Completed.Connect(() => (label.MaxVisibleGraphemes = -1));
  reveal.Play();
}

function show(stack: Stack, id: string, text: string) {
  const size = sizeFor(text);
  const lifetime = math.clamp(5 + text.size() * 0.06, 6, 13);

  let bubble = stack.bubbles.find((b) => b.id === id);
  if (bubble) {
    // the filtered version of a message we already showed
    if (bubble.label.Text !== text) {
      bubble.label.Text = text;
      bubble.label.MaxVisibleGraphemes = -1;
      bubble.height = size.Y;
      tween(bubble.frame, MOVE, { Size: UDim2.fromOffset(size.X, size.Y) });
      layout(stack);
    }
    return;
  }

  const frame = make("Frame", stack.gui, {
    AnchorPoint: new Vector2(0.5, 1),
    Position: new UDim2(0.5, 0, 1, 6),
    Size: UDim2.fromOffset(size.X, size.Y),
    BackgroundColor3: PAPER,
    BackgroundTransparency: 1,
    BorderSizePixel: 0,
  });
  make("UICorner", frame, { CornerRadius: new UDim(0, 12) });
  const stroke = make("UIStroke", frame, { Color: BORDER, Thickness: 2.5, Transparency: 1 });
  const scale = make("UIScale", frame, { Scale: 0.3 });

  const tail = make("Frame", frame, {
    AnchorPoint: new Vector2(0.5, 0.5),
    Position: UDim2.fromScale(0.5, 1),
    Size: UDim2.fromOffset(11, 11),
    Rotation: 45,
    BackgroundColor3: PAPER,
    BackgroundTransparency: 1,
    BorderSizePixel: 0,
    ZIndex: 2,
  });
  const tailStroke = make("UIStroke", tail, { Color: BORDER, Thickness: 2.5, Transparency: 1 });
  // hides the outline where the tail joins the note
  const patch = make("Frame", frame, {
    AnchorPoint: new Vector2(0.5, 1),
    Position: new UDim2(0.5, 0, 1, 3),
    Size: UDim2.fromOffset(11, 8),
    BackgroundColor3: PAPER,
    BackgroundTransparency: 1,
    BorderSizePixel: 0,
    ZIndex: 3,
  });
  const label = make("TextLabel", frame, {
    AnchorPoint: new Vector2(0.5, 0.5),
    Position: UDim2.fromScale(0.5, 0.5),
    Size: new UDim2(1, -26, 1, -12),
    BackgroundTransparency: 1,
    Font: FONT_HAND,
    TextSize: TEXT_SIZE,
    TextColor3: PENCIL,
    TextWrapped: true,
    Text: text,
    ZIndex: 4,
  });

  bubble = { id, frame, stroke, scale, label, tail, tailStroke, patch, height: size.Y };
  stack.bubbles.push(bubble);

  for (const part of [frame, tail, patch]) tween(part, MOVE, { BackgroundTransparency: 0 });
  for (const outline of [stroke, tailStroke]) tween(outline, MOVE, { Transparency: 0 });
  write(label, text);

  const added = bubble;
  added.expiry = task.delay(lifetime, () => remove(stack, added));

  while (stack.bubbles.size() > MAX_BUBBLES) remove(stack, stack.bubbles[0]);
  layout(stack);
}

TextChatService.MessageReceived.Connect((message) => {
  const source = message.TextSource;
  if (!source) return;
  const character = Players.GetPlayerByUserId(source.UserId)?.Character;
  const head = character?.FindFirstChild("Head") as BasePart | undefined;
  if (!character || !head) return;

  const status = message.Status;
  if (status !== Enum.TextChatMessageStatus.Success && status !== Enum.TextChatMessageStatus.Sending) {
    // blocked or failed: take back the one we showed early
    const stack = stacks.get(character);
    const shown = stack?.bubbles.find((b) => b.id === message.MessageId);
    if (stack && shown) remove(stack, shown);
    return;
  }

  const text = plain(message.Text);
  // commands aren't speech
  if (text.size() === 0 || text.sub(1, 1) === "/") return;
  show(getStack(character, head), message.MessageId, text);
});

// turn roblox's own bubbles off so there aren't two
task.spawn(() => {
  const config = TextChatService.WaitForChild("BubbleChatConfiguration", 30) as BubbleChatConfiguration | undefined;
  if (config) config.Enabled = false;
  else warn("No BubbleChatConfiguration, turn bubble chat off in TextChatService");
});
