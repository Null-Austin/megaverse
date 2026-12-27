import React, { useEffect, useState } from "@rbxts/react";
import {
	ContextActionService,
	HttpService,
	Players,
	ReplicatedStorage,
	RunService,
	StarterGui,
	UserInputService,
	Workspace,
} from "@rbxts/services";
import { COMBAT_ENABLED, getRemote, HotbarEntry, InputPayload } from "shared/combat/events";
import { ParseInput } from "shared/combat/input-parser";
import { Directions, MobileInput } from "shared/combat/types";

const ARROW_IMAGE = "rbxassetid://8082484832";

const HOTBAR_KEYS = new Set<Enum.KeyCode | Enum.UserInputType>([
	Enum.KeyCode.One,
	Enum.KeyCode.Two,
	Enum.KeyCode.Three,
	Enum.KeyCode.Four,
	Enum.KeyCode.Five,
	Enum.KeyCode.Six,
	Enum.KeyCode.Seven,
	Enum.KeyCode.Eight,
	Enum.KeyCode.Nine,
]);

const COMBAT_KEYS = new Set<Enum.KeyCode | Enum.UserInputType>([
	Enum.KeyCode.E,
	Enum.KeyCode.Q,
	Enum.UserInputType.MouseButton1,
	Enum.UserInputType.MouseButton2,
]);

const KEYS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

const ARROWS: { direction: Directions; position: UDim2; rotation: number }[] = [
	{ direction: "LEFT", position: UDim2.fromScale(0.05, 0.5), rotation: 0 },
	{ direction: "RIGHT", position: UDim2.fromScale(0.95, 0.5), rotation: 180 },
	{ direction: "UP", position: UDim2.fromScale(0.5, 0.05), rotation: 90 },
	{ direction: "DOWN", position: UDim2.fromScale(0.5, 0.85), rotation: 270 },
];

function sendInput(payload: InputPayload) {
	getRemote("Input").FireServer(payload);
}

function useKeys(keys: Set<Enum.KeyCode | Enum.UserInputType>) {
	useEffect(() => {
		const forward = (input: InputObject, processed: boolean) => {
			if (processed) return;
			if (!keys.has(input.KeyCode) && !keys.has(input.UserInputType)) return;
			sendInput({
				type: "UNPARSED",
				UserInputState: input.UserInputState,
				UserInputType: input.UserInputType,
				KeyCode: input.KeyCode,
			});
		};
		const began = UserInputService.InputBegan.Connect(forward);
		const ended = UserInputService.InputEnded.Connect(forward);
		return () => {
			began.Disconnect();
			ended.Disconnect();
		};
	}, []);
}

/** Is the local character holding a Tool with a CombatType? */
function useArmed() {
	const [armed, setArmed] = useState(false);

	useEffect(() => {
		let inside: RBXScriptConnection[] = [];
		const player = Players.LocalPlayer;

		const watch = (character: Model) => {
			inside.forEach((connection) => connection.Disconnect());
			const check = () =>
				setArmed(
					character
						.GetChildren()
						.some((child) => child.IsA("Tool") && child.GetAttribute("CombatType") !== undefined),
				);
			inside = [character.ChildAdded.Connect(check), character.ChildRemoved.Connect(check)];
			check();
		};

		const added = player.CharacterAdded.Connect(watch);
		if (player.Character) watch(player.Character);
		return () => {
			added.Disconnect();
			inside.forEach((connection) => connection.Disconnect());
		};
	}, []);

	return armed;
}

/** Swing direction, aim and attack keys. Mounted only while a weapon is held. */
function CombatControls({ setDirection }: { setDirection: (direction: Directions) => void }) {
	useKeys(COMBAT_KEYS);

	useEffect(() => {
		const connections: RBXScriptConnection[] = [];
		const directionRemote = getRemote("Direction");
		const rayRemote = getRemote("MouseRay");

		let current: Directions = "RIGHT";
		const face = (direction: Directions) => {
			if (direction === current) return;
			current = direction;
			setDirection(direction);
			directionRemote.FireServer(direction);
		};

		let previous = UserInputService.GetMouseLocation();
		let sinceRay = 0;
		connections.push(
			RunService.RenderStepped.Connect((dt) => {
				let delta = UserInputService.GetMouseDelta();
				const location = UserInputService.GetMouseLocation();
				if (delta.Magnitude === 0) delta = location.sub(previous);
				previous = location;

				if (math.max(math.abs(delta.X), math.abs(delta.Y)) >= 6) {
					if (math.abs(delta.X) > math.abs(delta.Y)) face(delta.X < 0 ? "LEFT" : "RIGHT");
					else face(delta.Y < 0 ? "UP" : "DOWN");
				}

				sinceRay += dt;
				const camera = Workspace.CurrentCamera;
				if (sinceRay < 0.1 || !camera) return;
				sinceRay = 0;
				const aim = UserInputService.MouseEnabled ? location : camera.ViewportSize.div(2);
				rayRemote.FireServer(camera.ViewportPointToRay(aim.X, aim.Y));
			}),
		);

		connections.push(
			UserInputService.TouchSwipe.Connect((swipe) => {
				if (swipe === Enum.SwipeDirection.Left) face("LEFT");
				else if (swipe === Enum.SwipeDirection.Right) face("RIGHT");
				else if (swipe === Enum.SwipeDirection.Up) face("UP");
				else if (swipe === Enum.SwipeDirection.Down) face("DOWN");
			}),
		);

		return () => {
			for (const connection of connections) connection.Disconnect();
		};
	}, []);

	return undefined;
}

function useTouchButtons() {
	useEffect(() => {
		const connections: RBXScriptConnection[] = [];

		// on-screen buttons for touch devices
		const bound = new Map<string, string[]>();
		const unbind = (id: string) => {
			for (const action of bound.get(id) ?? []) ContextActionService.UnbindAction(action);
			bound.delete(id);
		};
		const unbindAll = () => {
			const ids: string[] = [];
			for (const [id] of bound) ids.push(id);
			ids.forEach(unbind);
		};
		connections.push(
			getRemote("SetMobileInput").OnClientEvent.Connect((id: unknown, inputs: unknown) => {
				unbind(id as string);
				const names = (inputs as MobileInput[]).map((input) => {
					const name = HttpService.GenerateGUID();
					ContextActionService.BindAction(
						name,
						(_, state) => {
							if (ParseInput(state) === input.State) {
								sendInput({ type: "PARSED", Input: input.Input, State: input.State });
							}
						},
						true,
						Enum.KeyCode.Unknown,
					);
					ContextActionService.SetPosition(name, input.Position);
					ContextActionService.SetTitle(name, input.Name);
					return name;
				});
				bound.set(id as string, names);
			}),
		);
		connections.push(Players.LocalPlayer.CharacterRemoving.Connect(unbindAll));

		return () => {
			for (const connection of connections) connection.Disconnect();
			unbindAll();
		};
	}, []);
}

function ActiveCombat() {
	const [items, setItems] = useState<HotbarEntry[]>([]);
	const [arrows, setArrows] = useState(false);
	const [direction, setDirection] = useState<Directions>("RIGHT");

	const armed = useArmed();
	useKeys(HOTBAR_KEYS);
	useTouchButtons();

	useEffect(() => {
		StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false);
		const connections = [
			getRemote("Hotbar").OnClientEvent.Connect((list: unknown) => setItems(list as HotbarEntry[])),
			getRemote("ToggleDirectionalArrows").OnClientEvent.Connect((shown: unknown) =>
				setArrows(shown as boolean),
			),
			Players.LocalPlayer.CharacterRemoving.Connect(() => {
				setArrows(false);
			}),
		];

		return () => {
			for (const connection of connections) connection.Disconnect();
			StarterGui.SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, true);
		};
	}, []);

	return (
		<screengui ResetOnSpawn={false} IgnoreGuiInset={true} ZIndexBehavior={Enum.ZIndexBehavior.Sibling}>
			{armed && <CombatControls key="Controls" setDirection={setDirection} />}
			{armed && arrows && (
				<frame
					key="Arrows"
					AnchorPoint={new Vector2(0.5, 0.5)}
					Position={UDim2.fromScale(0.5, 0.5)}
					Size={UDim2.fromScale(1, 1)}
					BackgroundTransparency={1}
				>
					<uiaspectratioconstraint AspectRatio={1} />
					{ARROWS.map((arrow) => (
						<imagelabel
							key={arrow.direction}
							AnchorPoint={new Vector2(0.5, 0.5)}
							Position={arrow.position}
							Size={UDim2.fromScale(0.1, 0.1)}
							Rotation={arrow.rotation}
							BackgroundTransparency={1}
							Image={ARROW_IMAGE}
							ImageTransparency={arrow.direction === direction ? 0.5 : 1}
						/>
					))}
				</frame>
			)}
			<frame
				key="Hotbar"
				AnchorPoint={new Vector2(0.5, 1)}
				Position={new UDim2(0.5, 0, 1, -12)}
				Size={new UDim2(1, 0, 0, 60)}
				BackgroundTransparency={1}
			>
				<uilistlayout
					FillDirection={Enum.FillDirection.Horizontal}
					HorizontalAlignment={Enum.HorizontalAlignment.Center}
					SortOrder={Enum.SortOrder.LayoutOrder}
					Padding={new UDim(0, 8)}
				/>
				{items.map((item) => (
					<textbutton
						key={item.id}
						LayoutOrder={item.button}
						Size={UDim2.fromOffset(60, 60)}
						BackgroundColor3={new Color3(0, 0, 0)}
						BackgroundTransparency={item.equipped ? 0.25 : 0.7}
						Font={Enum.Font.Fantasy}
						Text={item.name}
						TextColor3={new Color3(1, 1, 1)}
						TextSize={14}
						TextWrapped={true}
						Event={{
							Activated: () =>
								sendInput({
									type: "PARSED",
									State: "End",
									Input: KEYS[item.button - 1] ?? `Slot${item.button}`,
								}),
						}}
					>
						<uicorner CornerRadius={new UDim(1, 0)} />
						<textlabel
							Position={UDim2.fromOffset(2, -2)}
							Size={UDim2.fromOffset(14, 14)}
							BackgroundTransparency={1}
							Font={Enum.Font.Fantasy}
							Text={tostring(item.button)}
							TextColor3={new Color3(1, 1, 1)}
							TextStrokeTransparency={0}
							TextSize={12}
						/>
					</textbutton>
				))}
			</frame>
		</screengui>
	);
}

/** Mounts and unmounts the whole client half as the server toggles combat. */
export function CombatHud() {
	const read = () => ReplicatedStorage.GetAttribute(COMBAT_ENABLED) === true;
	const [enabled, setEnabled] = useState(read);

	useEffect(() => {
		const connection = ReplicatedStorage.GetAttributeChangedSignal(COMBAT_ENABLED).Connect(() =>
			setEnabled(read()),
		);
		setEnabled(read());
		return () => connection.Disconnect();
	}, []);

	return enabled ? <ActiveCombat /> : undefined;
}
