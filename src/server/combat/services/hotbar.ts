import { CollectionService, HttpService, Players } from "@rbxts/services";
import { ToolAdded, type ITool } from "../components/Tool";
import { Events } from "../events";
import { OnInit, Service, onShutdown, track } from "../framework";

type Item = ITool | Tool;

const ORDER: [string, number][] = [
	["Sword", 4],
	["Spear", 3],
	["Bow", 2],
	["Shield", 1],
];
const KEYS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

function instanceOf(item: Item): Instance {
	return typeIs(item, "Instance") ? item : item.instance;
}

function idOf(item: Item): string {
	return typeIs(item, "Instance") ? (item.GetAttribute("id") as string) : item.id;
}

function orderOf(item: Item) {
	for (const [tag, order] of ORDER) {
		if (CollectionService.HasTag(instanceOf(item), tag)) return order;
	}
	return 0;
}

/** Tracks what each player is carrying, assigns number keys and tells the client. */
@Service({})
export class Hotbar implements OnInit {
	private items = new Map<Player, Item[]>();

	onInit() {
		const connection = ToolAdded.Connect((tool) => this.addWeapon(tool));
		onShutdown(() => {
			connection.Disconnect();
			for (const player of Players.GetPlayers()) Events.Hotbar.fire(player, []);
		});
		track(Players.PlayerRemoving.Connect((player) => this.items.delete(player)));
	}

	private addWeapon(tool: ITool) {
		const player = Players.GetPlayerFromCharacter(tool.instance.Parent);
		if (player) this.add(player, tool);
	}

	add(player: Player, item: Item) {
		const list = this.items.get(player) ?? [];
		if (list.includes(item)) return;
		list.push(item);
		this.items.set(player, list);

		const object = instanceOf(item);
		if (object.GetAttribute("timeCreated") === undefined) {
			object.SetAttribute("timeCreated", tick() + math.random() / 1000);
		}
		if (object.GetAttribute("id") === undefined) object.SetAttribute("id", HttpService.GenerateGUID());

		const connection = track(
			object.AncestryChanged.Connect(() => {
				const parent = object.Parent;
				const kept =
					object.IsDescendantOf(game) &&
					(parent === player.Character || parent === player.FindFirstChild("Backpack"));
				if (kept) return;
				connection.Disconnect();
				this.remove(player, item);
			}),
		);
		this.publish(player);
	}

	private remove(player: Player, item: Item) {
		const list = this.items.get(player);
		if (!list) return;
		const index = list.indexOf(item);
		if (index === -1) return;
		list.remove(index);
		this.publish(player);
	}

	private publish(player: Player) {
		const list = this.items.get(player);
		if (!list || !player.IsDescendantOf(Players)) return;

		list.sort((a, b) => {
			if (orderOf(a) !== orderOf(b)) return orderOf(a) > orderOf(b);
			return (
				(instanceOf(a).GetAttribute("timeCreated") as number) <
				(instanceOf(b).GetAttribute("timeCreated") as number)
			);
		});

		Events.Hotbar.fire(
			player,
			list.map((item, index) => {
				// keys run 1-9; anything past that is click-only
				const object = instanceOf(item);
				object.SetAttribute("BUTTON_TOGGLE", KEYS[index] ?? `Slot${index + 1}`);
				return { id: idOf(item), name: object.Name, button: index + 1 };
			}),
		);
	}
}
