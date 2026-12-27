import { ReplicatedStorage, RunService } from "@rbxts/services";

/** ReplicatedStorage attribute: whether the combat system is currently running. */
export const COMBAT_ENABLED = "CombatEnabled";

function getFolder(): Folder {
	if (RunService.IsClient()) return ReplicatedStorage.WaitForChild("CombatRemotes") as Folder;
	let folder = ReplicatedStorage.FindFirstChild("CombatRemotes") as Folder | undefined;
	if (!folder) {
		folder = new Instance("Folder");
		folder.Name = "CombatRemotes";
		folder.Parent = ReplicatedStorage;
	}
	return folder;
}

export function getRemote(name: string): RemoteEvent {
	const folder = getFolder();
	if (RunService.IsClient()) return folder.WaitForChild(name) as RemoteEvent;
	let remote = folder.FindFirstChild(name) as RemoteEvent | undefined;
	if (!remote) {
		remote = new Instance("RemoteEvent");
		remote.Name = name;
		remote.Parent = folder;
	}
	return remote;
}

export interface HotbarEntry {
	id: string;
	name: string;
	button: number;
	equipped: boolean;
}

export type InputPayload =
	| {
			type: "UNPARSED";
			UserInputState: Enum.UserInputState;
			UserInputType: Enum.UserInputType;
			KeyCode: Enum.KeyCode;
	  }
	| { type: "PARSED"; Input: string; State: string };
