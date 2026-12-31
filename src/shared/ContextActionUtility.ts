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
  IsPressed: boolean;
  ActiveInput: InputObject | undefined;
}

const player = Players.LocalPlayer;
const playerGui = player.WaitForChild("PlayerGui") as PlayerGui;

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

// Shared JumpButton tracking (avoids unbounded WaitForChild warnings & duplicate threads)
let cachedJumpButton: ImageButton | undefined;
let watcherStarted = false;
let touchGuiChildConn: RBXScriptConnection | undefined;
let touchGuiDestroyConn: RBXScriptConnection | undefined;
let touchFrameChildConn: RBXScriptConnection | undefined;
let touchFrameDestroyConn: RBXScriptConnection | undefined;
let jumpButtonDestroyConn: RBXScriptConnection | undefined;

function isButtonPressInput(inputObject: InputObject): boolean {
  const inputType = inputObject.UserInputType;
  return inputType === Enum.UserInputType.Touch || inputType === Enum.UserInputType.MouseButton1;
}

function getTitleLabel(button: ImageButton): TextLabel | undefined {
  const child = button.FindFirstChild("title");
  return child && child.IsA("TextLabel") ? child : undefined;
}

function applyButtonVisualState(data: ButtonData): void {
  const color = data.IsPressed ? data.Button.BorderColor3 : data.Button.BackgroundColor3;
  data.Button.ImageColor3 = color;

  const title = getTitleLabel(data.Button);
  if (title) {
    title.TextColor3 = color;
  }
}

function ensureJumpButtonCorner(jumpButton: ImageButton): void {
  if (!jumpButton.FindFirstChildOfClass("UICorner")) {
    const uiCorner = new Instance("UICorner");
    uiCorner.CornerRadius = new UDim(0.5, 0);
    uiCorner.Parent = jumpButton;
  }
}

function parentToJumpButton(button: ImageButton): void {
  if (!cachedJumpButton || !cachedJumpButton.Parent) return;
  if (button.Parent === cachedJumpButton) return;
  ensureJumpButtonCorner(cachedJumpButton);
  button.Parent = cachedJumpButton;
}

function attachAllPendingButtons(): void {
  buttons.forEach((data) => {
    parentToJumpButton(data.Button);
  });
}

function bindJumpButton(jumpButton: ImageButton): void {
  if (cachedJumpButton === jumpButton) return;

  jumpButtonDestroyConn?.Disconnect();
  cachedJumpButton = jumpButton;

  jumpButtonDestroyConn = jumpButton.Destroying.Connect(() => {
    if (cachedJumpButton === jumpButton) {
      cachedJumpButton = undefined;
    }
  });

  attachAllPendingButtons();
}

function watchTouchControlFrame(touchControlFrame: Instance): void {
  touchFrameChildConn?.Disconnect();
  touchFrameDestroyConn?.Disconnect();

  const existing = touchControlFrame.FindFirstChild("JumpButton");
  if (existing && existing.IsA("ImageButton")) {
    bindJumpButton(existing);
  }

  touchFrameChildConn = touchControlFrame.ChildAdded.Connect((child) => {
    if (child.Name === "JumpButton" && child.IsA("ImageButton")) {
      bindJumpButton(child);
    }
  });

  touchFrameDestroyConn = touchControlFrame.Destroying.Connect(() => {
    touchFrameChildConn?.Disconnect();
    touchFrameChildConn = undefined;
    cachedJumpButton = undefined;
  });
}

function watchTouchGui(touchGui: Instance): void {
  touchGuiChildConn?.Disconnect();
  touchGuiDestroyConn?.Disconnect();

  const existing = touchGui.FindFirstChild("TouchControlFrame");
  if (existing) {
    watchTouchControlFrame(existing);
  }

  touchGuiChildConn = touchGui.ChildAdded.Connect((child) => {
    if (child.Name === "TouchControlFrame") {
      watchTouchControlFrame(child);
    }
  });

  touchGuiDestroyConn = touchGui.Destroying.Connect(() => {
    touchGuiChildConn?.Disconnect();
    touchFrameChildConn?.Disconnect();
    touchFrameDestroyConn?.Disconnect();
    touchGuiChildConn = undefined;
    touchFrameChildConn = undefined;
    touchFrameDestroyConn = undefined;
    cachedJumpButton = undefined;
  });
}

function ensureJumpButtonWatcher(): void {
  if (watcherStarted) return;
  watcherStarted = true;

  const existing = playerGui.FindFirstChild("TouchGui");
  if (existing) {
    watchTouchGui(existing);
  }

  playerGui.ChildAdded.Connect((child) => {
    if (child.Name === "TouchGui") {
      watchTouchGui(child);
    }
  });
}

// An action that returns nothing would sink the input, which blocks movement and jumping
// when it is bound to those inputs. Pass it on unless the callback says otherwise.
function passByDefault(functionToBind: ActionCallback): ActionCallback {
  return (actionName, inputState, inputObject) => {
    const result = functionToBind(actionName, inputState, inputObject) as Enum.ContextActionResult | undefined;
    return result ?? Enum.ContextActionResult.Pass;
  };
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
  data.IsPressed = false;
  data.ActiveInput = undefined;
}

function connectButton(actionName: string, functionToBind: ActionCallback): void {
  const data = buttons.get(actionName);
  if (!data) return;

  const button = data.Button;
  const connections: ButtonConnections = {};

  const releaseButton = (inputObject?: InputObject) => {
    if (!data.IsPressed) return;
    const resolvedInput = inputObject ?? data.ActiveInput ?? ({} as InputObject);
    data.IsPressed = false;
    data.ActiveInput = undefined;
    applyButtonVisualState(data);
    functionToBind(actionName, Enum.UserInputState.End, resolvedInput);
  };

  connections.Begin = button.InputBegan.Connect((inputObject) => {
    if (!isButtonPressInput(inputObject)) return;
    if (data.IsPressed) return;

    data.IsPressed = true;
    data.ActiveInput = inputObject;
    applyButtonVisualState(data);
    functionToBind(actionName, Enum.UserInputState.Begin, inputObject);
  });

  connections.Changed = button.InputChanged.Connect((inputObject) => {
    if (!data.IsPressed) return;
    if (data.ActiveInput && inputObject !== data.ActiveInput) return;

    functionToBind(actionName, Enum.UserInputState.Change, inputObject);
  });

  connections.End = button.InputEnded.Connect((inputObject) => {
    if (!isButtonPressInput(inputObject)) return;
    if (data.ActiveInput && inputObject !== data.ActiveInput) return;

    releaseButton(inputObject);
  });

  connections.MenuOpened = GuiService.MenuOpened.Connect(() => {
    releaseButton();
  });

  connections.MouseLeave = button.MouseLeave.Connect(() => {
    if (!data.IsPressed) {
      applyButtonVisualState(data);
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
  ensureJumpButtonWatcher();

  let button: ImageButton;
  let slot: number | undefined;

  const existing = buttons.get(actionName);
  if (existing) {
    disconnectButton(actionName);
    slot = existing.Slot ?? getNextSlot();
    button = existing.Button;
  } else {
    slot = getNextSlot();
    button = newDefaultButton(actionName, slot);
  }

  const data: ButtonData = {
    Name: actionName,
    Button: button,
    Slot: slot,
    Connections: {},
    IsPressed: false,
    ActiveInput: undefined,
  };

  buttons.set(actionName, data);
  applyButtonVisualState(data);
  connectButton(actionName, functionToBind);
  parentToJumpButton(button);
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
  applyButtonVisualState(data);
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
    if (createTouchButton && UserInputService.TouchEnabled) {
      bindButton(actionName, functionToBind);
    } else if (buttons.has(actionName)) {
      unbindButton(actionName);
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
    if (createTouchButton && UserInputService.TouchEnabled) {
      bindButton(actionName, functionToBind);
    } else if (buttons.has(actionName)) {
      unbindButton(actionName);
    }
  }

  export function UnbindAction(actionName: string): void {
    ContextActionService.UnbindAction(actionName);
    unbindButton(actionName);
  }

  export function DisableAction(actionName: string, _effectList?: unknown): void {
    ContextActionService.UnbindAction(actionName);
    disableButton(actionName);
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
      textLabel.TextXAlignment = Enum.TextXAlignment.Center;
      textLabel.TextYAlignment = Enum.TextYAlignment.Center;
    }

    textLabel.Visible = true;
    textLabel.Text = resolvedTitle;
    textLabel.TextColor3 = data.IsPressed ? button.BorderColor3 : button.BackgroundColor3;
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
    if (data.IsPressed) {
      applyButtonVisualState(data);
    }
  }

  export function SetReleasedColor(actionName: string, color: Color3): void {
    const data = buttons.get(actionName);
    if (!data) return;

    data.Button.BackgroundColor3 = color;
    if (!data.IsPressed) {
      applyButtonVisualState(data);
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