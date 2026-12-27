import { getRemote, HotbarEntry, InputPayload } from "shared/combat/events";
import { Directions, MobileInput } from "shared/combat/types";
import { track } from "./framework";
import { Players } from "@rbxts/services";

class Remote<A extends unknown[]> {
	private remote: RemoteEvent;

	constructor(name: string) {
		this.remote = getRemote(name);
	}

	fire(to: Player, ...args: A) {
		this.remote.FireClient(to, ...(args as unknown[]));
	}

	/** Connections are dropped automatically when the combat system stops. */
	connect(callback: (player: Player, ...args: A) => void) {
		return track(
			this.remote.OnServerEvent.Connect(
				callback as unknown as (player: Player, ...args: unknown[]) => void,
			),
		);
	}
}

export const Events = {
	// client -> server
	Direction: new Remote<[Directions]>("Direction"),
	Input: new Remote<[InputPayload]>("Input"),
	MouseRay: new Remote<[Ray]>("MouseRay"),
	// server -> client
	Hotbar: new Remote<[HotbarEntry[]]>("Hotbar"),
	SetMobileInput: new Remote<[string, MobileInput[]]>("SetMobileInput"),
	ToggleDirectionalArrows: new Remote<[boolean]>("ToggleDirectionalArrows"),
};

// MouseRay is sent by the HUD whenever a weapon is armed, not only while a
// ranged weapon is equipped. Keep a server-lifetime listener so the RemoteEvent
// queue is always drained, including while combat is stopped or no bow is equipped.
const lastMouseRayAt = new Map<Player, number>();
const latestMouseRays = new Map<Player, Ray>();

export function getLatestMouseRay(player: Player): Ray | undefined {
	return latestMouseRays.get(player);
}

getRemote("MouseRay").OnServerEvent.Connect((player: Player, ...args: unknown[]) => {
	const ray = args[0] as Ray;
	if (ray === undefined) return;

	const now = os.clock();
	// Ignore abusive/high-frequency updates while still allowing the HUD's 10 Hz aim updates.
	if (now - (lastMouseRayAt.get(player) ?? 0) < 1 / 20) return;
	lastMouseRayAt.set(player, now);

	const character = player.Character;
	const head = character?.FindFirstChild("Head");
	if (!head?.IsA("BasePart")) return;

	// Treat all client-provided ray data as untrusted. A malformed payload must
	// never throw out of the RemoteEvent callback or break the permanent listener.
	const [ok, accepted] = pcall(() => {
		const origin = ray.Origin;
		const direction = ray.Direction;
		const directionMagnitude = direction.Magnitude;
		const originDistance = origin.sub(head.Position).Magnitude;
		if (directionMagnitude !== directionMagnitude || directionMagnitude < 0.5 || directionMagnitude > 1.5) {
			return false;
		}
		if (originDistance !== originDistance || originDistance > 256) return false;
		return true;
	});
	if (ok && accepted) latestMouseRays.set(player, ray);
});

Players.PlayerRemoving.Connect((player) => {
	lastMouseRayAt.delete(player);
	latestMouseRays.delete(player);
});
