import { getRemote, HotbarEntry, InputPayload } from "shared/combat/events";
import { Directions, MobileInput } from "shared/combat/types";
import { track } from "./framework";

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
		return track(this.remote.OnServerEvent.Connect(callback as unknown as (player: Player) => void));
	}
}

export const Events = {
	// client -> server
	Direction: new Remote<[Directions]>("Direction"),
	Input: new Remote<[InputPayload]>("Input"),
	MouseRay: new Remote<[Ray]>("MouseRay"),
	// server -> client
	Hotbar: new Remote<[HotbarEntry[]]>("Hotbar"),
	ToolToggled: new Remote<[string, "Enabled" | "Disabled"]>("ToolToggled"),
	SetMobileInput: new Remote<[string, MobileInput[]]>("SetMobileInput"),
	ToggleDirectionalArrows: new Remote<[boolean]>("ToggleDirectionalArrows"),
};
