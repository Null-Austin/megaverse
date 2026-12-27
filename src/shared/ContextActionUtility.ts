/*
 * ContextActionUtility (roblox-ts port)
 * Original Luau module by PseudoPerson (CC BY 4.0)
 * https://devforum.roblox.com/t/easy-mobile-buttons-contextactionutility/804219
 */

import { ContextActionService, GuiService, Players, UserInputService } from "@rbxts/services";

export type ActionCallback = (
  actionName: string,
  inputState: Enum.UserInputState,
  inputObject: InputObject,
) => Enum.ContextActionResult | void;

export type InputBinding = Enum.KeyCode | Enum.UserInputType;

export interface ButtonConnections {
  Begin?: RBXScriptConnection;
  Changed?: RBXScriptConnection;
  MenuOpened?: RBXScriptConnection;
  End?: RBXScriptConnection;
  MouseLeave?: RBXScriptConnection;
}

export interface ButtonData {
  Name: string;
  Button: ImageButton;
  Slot: number | undefined;
  Connections: ButtonConnections;
}

const player = Players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;

const isMobile = UserInputService.TouchEnabled;

// 1.1x fill priority slots (1 = highest)
const BUTTON_POSITIONS: ReadonlyArray<UDim2> = [
  new UDim2(-0.4169, 0, 0.715, 0),
  new UDim2(-0.165, 0, -0.165, 0),
  new UDim2(0.715, 0, -0.4169, 0),
  new UDim2(-1.1077, 0, -0.0396, 0),
  new UDim2(-0.858, 0, -0.858, 0),
  new UDim2(-0.0396, 0, -1.1077, 0),
];

const buttons = new Map<string, ButtonData>();

// An action that returns nothing would sink the input, which blocks movement and jumping
// when it is bound to those inputs. Pass it on unless the callback says otherwise.
function passByDefault(functionToBind: ActionCallback): ActionCallback {
  return (actionName, inputState, inputObject) => {
    const result = functionToBind(actionName, inputState, inputObject) as Enum.ContextActionResult | undefined;
    return result ?? Enum.ContextActionResult.Pass;
  };
}

// Waits for the jump button in its own thread, so nothing else is held up
// if TouchGui is late or never appears (e.g. a PC with a touchscreen).
function attachToJumpButton(actionName: string, button: ImageButton): void {
  task.spawn(() => {
    const touchGui = playerGui.WaitForChild("TouchGui");
    const touchControlFrame = touchGui.WaitForChild("TouchControlFrame");
    const jumpButton = touchControlFrame.WaitForChild("JumpButton") as ImageButton;

    // The action may have been unbound while we were waiting
    if (buttons.get(actionName)?.Button !== button) return;

    // Fix default jump button hitbox locking
    if (!jumpButton.FindFirstChildOfClass("UICorner")) {
      const uiCorner = new Instance("UICorner");
      uiCorner.CornerRadius = new UDim(0.5, 0);
      uiCorner.Parent = jumpButton;
    }

    button.Parent = jumpButton;
  });
}

function getTitleLabel(button: ImageButton): TextLabel | undefined {
  const child = button.FindFirstChild("title");
  return child && child.IsA("TextLabel") ? child : undefined;
}

function getNextSlot(): number | undefined {
  const takenSlots = new Set<number>();

  buttons.forEach((buttonData) => {
    if (buttonData.Slot !== undefined) {
      takenSlots.add(buttonData.Slot);
    }
  });

  for (let i = 0; i < BUTTON_POSITIONS.size(); i++) {
    const slotNumber = i + 1;
    if (!takenSlots.has(slotNumber)) {
      return slotNumber;
    }
  }

  return undefined;
}

function disconnectButton(actionName: string): void {
  const data = buttons.get(actionName);
  if (!data) return;

  const conns = data.Connections;
  conns.Begin?.Disconnect();
  conns.Changed?.Disconnect();
  conns.MenuOpened?.Disconnect();
  conns.End?.Disconnect();
  conns.MouseLeave?.Disconnect();

  data.Connections = {};
}

function connectButton(actionName: string, functionToBind: ActionCallback): void {
  const data = buttons.get(actionName);
  if (!data) return;

  const button = data.Button;
  const connections: ButtonConnections = {};

  connections.Begin = button.InputBegan.Connect((inputObject) => {
    functionToBind(actionName, Enum.UserInputState.Begin, inputObject);
    button.ImageColor3 = button.BorderColor3;

    const title = getTitleLabel(button);
    if (title) {
      title.TextColor3 = button.BorderColor3;
    }
  });

  connections.Changed = button.InputChanged.Connect((inputObject) => {
    functionToBind(actionName, Enum.UserInputState.Change, inputObject);
  });

  const inputEndedHandler = (inputObject?: InputObject) => {
    functionToBind(
      actionName,
      Enum.UserInputState.End,
      inputObject ?? ({} as InputObject),
    );
    button.ImageColor3 = button.BackgroundColor3;

    const title = getTitleLabel(button);
    if (title) {
      title.TextColor3 = button.BackgroundColor3;
    }
  };

  connections.MenuOpened = GuiService.MenuOpened.Connect(() => inputEndedHandler());
  connections.End = button.InputEnded.Connect(inputEndedHandler);

  connections.MouseLeave = button.MouseLeave.Connect(() => {
    button.ImageColor3 = button.BackgroundColor3;

    const title = getTitleLabel(button);
    if (title) {
      title.TextColor3 = button.BackgroundColor3;
    }
  });

  data.Connections = connections;
}

function newDefaultButton(actionName: string, slot: number | undefined): ImageButton {
  const newButton = new Instance("ImageButton");
  newButton.Name = `${actionName}Button`;
  newButton.BackgroundTransparency = 1;
  newButton.Size = new UDim2(0.8, 0, 0.8, 0);
  newButton.Image = "rbxassetid://5713982324";
  newButton.ImageTransparency = 0.5;
  newButton.AnchorPoint = new Vector2(0.5, 0.5);

  // Unactivated / released color
  newButton.BackgroundColor3 = Color3.fromRGB(255, 255, 255);
  // Activated / pressed color
  newButton.BorderColor3 = Color3.fromRGB(125, 125, 125);

  const corner = new Instance("UICorner");
  corner.CornerRadius = new UDim(0.5, 0);
  corner.Parent = newButton;

  if (slot !== undefined && slot >= 1 && slot <= BUTTON_POSITIONS.size()) {
    newButton.Position = BUTTON_POSITIONS[slot - 1];
  }

  return newButton;
}

function bindButton(actionName: string, functionToBind: ActionCallback): void {
  let button: ImageButton;
  let slot: number | undefined;

  const existing = buttons.get(actionName);
  if (existing) {
    disconnectButton(actionName);
    slot = existing.Slot ?? getNextSlot();

    if (existing.Button) {
      button = existing.Button;
      button.ImageColor3 = button.BackgroundColor3;
      const title = getTitleLabel(button);
      if (title) {
        title.TextColor3 = button.BackgroundColor3;
      }
    } else {
      button = newDefaultButton(actionName, slot);
    }
  } else {
    slot = getNextSlot();
    button = newDefaultButton(actionName, slot);
  }

  buttons.set(actionName, {
    Name: actionName,
    Button: button,
    Slot: slot,
    Connections: {},
  });

  connectButton(actionName, functionToBind);
  attachToJumpButton(actionName, button);
}

function unbindButton(actionName: string): void {
  const data = buttons.get(actionName);
  if (!data) return;

  disconnectButton(actionName);
  data.Button.Destroy();
  buttons.delete(actionName);
}

function disableButton(actionName: string): void {
  const data = buttons.get(actionName);
  if (!data) return;

  disconnectButton(actionName);

  const button = data.Button;
  button.ImageColor3 = button.BackgroundColor3;

  const title = getTitleLabel(button);
  if (title) {
    title.TextColor3 = button.BackgroundColor3;
  }
}

export namespace ContextActionUtility {
  export const Archivable = ContextActionService.Archivable;
  export const ClassName = ContextActionService.ClassName;
  export const Name = ContextActionService.Name;
  export const Parent = ContextActionService.Parent;

  export const LocalToolEquipped = ContextActionService.LocalToolEquipped;
  export const LocalToolUnequipped = ContextActionService.LocalToolUnequipped;

  export function BindAction(
    actionName: string,
    functionToBind: ActionCallback,
    createTouchButton: boolean,
    ...inputTypes: InputBinding[]
  ): void {
    ContextActionService.BindAction(actionName, passByDefault(functionToBind), false, ...inputTypes);
    if (createTouchButton && isMobile) {
      bindButton(actionName, functionToBind);
    }
  }

  export function BindActionAtPriority(
    actionName: string,
    functionToBind: ActionCallback,
    createTouchButton: boolean,
    priorityLevel: number,
    ...inputTypes: InputBinding[]
  ): void {
    ContextActionService.BindActionAtPriority(
      actionName,
      passByDefault(functionToBind),
      false,
      priorityLevel,
      ...inputTypes,
    );
    if (createTouchButton && isMobile) {
      bindButton(actionName, functionToBind);
    }
  }

  export function UnbindAction(actionName: string): void {
    ContextActionService.UnbindAction(actionName);
    if (isMobile) {
      unbindButton(actionName);
    }
  }

  export function DisableAction(actionName: string, _effectList?: unknown): void {
    ContextActionService.UnbindAction(actionName);
    if (isMobile) {
      disableButton(actionName);
    }
  }

  export function SetTitle(actionName: string, title?: string): void {
    const data = buttons.get(actionName);
    if (!data) return;

    const button = data.Button;
    const resolvedTitle = title ?? actionName;

    let textLabel = getTitleLabel(button);
    if (!textLabel) {
      textLabel = new Instance("TextLabel");
      textLabel.Name = "title";
      textLabel.AnchorPoint = new Vector2(0.5, 0.5);
      textLabel.Position = new UDim2(0.5, 0, 0.5, 0);
      textLabel.BackgroundTransparency = 1;
      textLabel.Size = new UDim2(0.75, 0, 0.45, 0);
      textLabel.Font = Enum.Font.SourceSansBold;
      textLabel.TextScaled = true;
      textLabel.TextTransparency = 0.5;
      textLabel.TextColor3 = Color3.fromRGB(255, 255, 255);
      textLabel.TextXAlignment = Enum.TextXAlignment.Center;
      textLabel.TextYAlignment = Enum.TextYAlignment.Center;
    }

    textLabel.Visible = true;
    textLabel.Text = resolvedTitle;
    textLabel.Parent = button;
  }

  export function SetPosition(actionName: string, position: UDim2): void {
    const button = buttons.get(actionName)?.Button;
    if (!button) return;
    button.Position = position;
  }

  export function SetImage(actionName: string, image: string): void {
    const data = buttons.get(actionName);
    if (!data) return;
    data.Button.Image = image;
  }

  export function SetPressedColor(actionName: string, color: Color3): void {
    const data = buttons.get(actionName);
    if (!data) return;
    data.Button.BorderColor3 = color;
  }

  export function SetReleasedColor(actionName: string, color: Color3): void {
    const data = buttons.get(actionName);
    if (!data) return;

    const button = data.Button;
    button.ImageColor3 = color;
    button.BackgroundColor3 = color;

    const title = getTitleLabel(button);
    if (title) {
      title.TextColor3 = color;
    }
  }

  export function MakeButtonSquare(actionName: string): void {
    const data = buttons.get(actionName);
    if (!data) return;

    const corner = data.Button.FindFirstChildOfClass("UICorner");
    if (corner) {
      corner.CornerRadius = new UDim(0, 0);
    }
  }

  export function MakeButtonRound(actionName: string, amount = 0.5): void {
    const data = buttons.get(actionName);
    if (!data) return;

    const button = data.Button;
    let corner = button.FindFirstChildOfClass("UICorner");
    if (!corner) {
      corner = new Instance("UICorner");
      corner.Parent = button;
    }

    corner.CornerRadius = new UDim(amount, 0);
  }

  export function GetButton(actionName: string): ImageButton | undefined {
    return buttons.get(actionName)?.Button;
  }
}