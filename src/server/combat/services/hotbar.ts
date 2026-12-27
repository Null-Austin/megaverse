import { CollectionService, HttpService, Players } from "@rbxts/services";
import { Events } from "../events";
import { OnInit, Service, onShutdown, track } from "../framework";

/** Hotbar order: these first, then every other Tool in the order it arrived. */
const WEAPON_TYPES = ["Sword", "Spear", "Bow", "Shield"];
const KEYS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

function typeOfWeapon(tool: Tool) {
	const kind = tool.GetAttribute("CombatType");
	return typeIs(kind, "string") && WEAPON_TYPES.includes(kind) ? kind : undefined;
}

function rank(tool: Tool) {
	const kind = typeOfWeapon(tool);
	return kind !== undefined ? WEAPON_TYPES.indexOf(kind) : WEAPON_TYPES.size();
}

/** Only a shield can be held together with something else (a sword or a spear). */
function canHoldTogether(a: Tool, b: Tool) {
	const one = typeOfWeapon(a);
	const two = typeOfWeapon(b);
	const melee = (kind?: string) => kind === "Sword" || kind === "Spear";
	return (one === "Shield" && melee(two)) || (two === "Shield" && melee(one));
}

/** Lists each player's Tools, equips them, and turns combat on for weapon Tools. */
@Service({})
export class Hotbar implements OnInit {
	private items = new Map<Player, Tool[]>();

	onInit() {
		track(Players.PlayerAdded.Connect((player) => this.initPlayer(player)));
		track(Players.PlayerRemoving.Connect((player) => this.items.delete(player)));
		for (const player of Players.GetPlayers()) this.initPlayer(player);

		Events.Input.connect((player, input) => {
			if (!typeIs(input, "table")) return;
			const state = input.type === "PARSED" ? input.State : input.UserInputState?.Name;
			const key = input.type === "PARSED" ? input.Input : input.KeyCode?.Name;
			if (state !== "End") return;
			const index = KEYS.indexOf(key);
			if (index !== -1) this.toggle(player, index);
			else if (typeIs(key, "string") && key.sub(1, 4) === "Slot") {
				this.toggle(player, (tonumber(key.sub(5)) ?? 0) - 1);
			}
		});

		onShutdown(() => {
			for (const player of Players.GetPlayers()) Events.Hotbar.fire(player, []);
		});
	}

	private initPlayer(player: Player) {
		track(player.CharacterAdded.Connect((character) => this.watch(player, character)));
		if (player.Character) this.watch(player, player.Character);
	}

	private watch(player: Player, character: Model) {
		const backpack = player.WaitForChild("Backpack") as Backpack;
		this.items.set(player, []);
		this.publish(player);

		for (const container of [backpack, character]) {
			track(container.ChildAdded.Connect((child) => this.add(player, child)));
			track(container.ChildRemoved.Connect((child) => task.defer(() => this.refresh(player, child))));
			for (const child of container.GetChildren()) this.add(player, child);
		}
	}

	private add(player: Player, tool: Instance) {
		if (!tool.IsA("Tool")) return;
		const list = this.items.get(player);
		if (!list) return;

		const kind = typeOfWeapon(tool);
		if (kind !== undefined) CollectionService.AddTag(tool, kind); // switches the combat component on
		if (tool.GetAttribute("id") === undefined) tool.SetAttribute("id", HttpService.GenerateGUID());

		if (!list.includes(tool)) {
			// keep weapons in front without reshuffling what is already there
			let at = list.size();
			while (at > 0 && rank(list[at - 1]) > rank(tool)) at--;
			list.insert(at, tool);
		}
		this.publish(player);
	}

	private refresh(player: Player, child: Instance) {
		const list = this.items.get(player);
		if (!list || !child.IsA("Tool")) return;
		const index = list.indexOf(child);
		if (index === -1) return;

		const parent = child.Parent;
		const carried =
			parent !== undefined &&
			(parent === player.Character || parent === player.FindFirstChild("Backpack"));
		if (!carried) list.remove(index);
		this.publish(player);
	}

	private toggle(player: Player, index: number) {
		const list = this.items.get(player);
		const tool = list?.[index];
		const character = player.Character;
		const backpack = player.FindFirstChild("Backpack");
		const humanoid = character?.FindFirstChildOfClass("Humanoid");
		if (!list || !tool || !character || !backpack || !humanoid || humanoid.Health <= 0) return;

		if (tool.Parent === character) {
			tool.Parent = backpack;
			return;
		}
		for (const other of list) {
			if (other.Parent === character && !canHoldTogether(tool, other)) other.Parent = backpack;
		}
		tool.Parent = character;
	}

	private publish(player: Player) {
		const list = this.items.get(player);
		if (!list || !player.IsDescendantOf(Players)) return;

		Events.Hotbar.fire(
			player,
			list.map((tool, index) => ({
				id: tool.GetAttribute("id") as string,
				name: tool.Name,
				button: index + 1,
				equipped: tool.Parent === player.Character,
			})),
		);
	}
}
