import { Dependency, onShutdown, track } from "server/combat/framework";
import { Service, OnStart, OnInit } from "server/combat/framework";
import { Events } from "server/combat/events";
import { ParseInput } from "shared/combat/input-parser";
import { HttpService, Players, CollectionService } from "@rbxts/services";
import { Hotbar } from "./hotbar";
import { Janitor } from "@rbxts/janitor";
import { DisableIncompatibleTools } from "server/combat/modules/IncompatibleTools";
import { Essential } from "server/combat/components/Essential";

@Service({})
export class RobloxTools implements OnInit {
	Incompatible = ["Sword", "RbxTool", "Bow", "Spear"];
	private hotbar = Dependency<Hotbar>(Hotbar);
	onInit() {
		track(Players.PlayerAdded.Connect((player) => this.InitPlayer(player)));
		for (const player of Players.GetPlayers()) this.InitPlayer(player);
	}

	/**
	 * @param player the player whose backpack will be checked for tool additions
	 */
	private InitPlayer(player: Player) {
		const Character = player.Character;
		if (Character) {
			this.InitCharacter(player, Character);
		}
		track(player.CharacterAdded.Connect((character) => this.InitCharacter(player, character as Model)));
	}

	private InitCharacter(player: Player, Character: Model) {
		const Backpack = player.WaitForChild("Backpack") as Backpack;

		for (const instance of Backpack.GetChildren()) {
			this.TryStoreRobloxTool(instance, player);
		}

		track(
			Backpack.ChildAdded.Connect((item) => {
				if (item.IsA("Tool")) this.TryStoreRobloxTool(item, player);
			}),
		);
	}

	private TryStoreRobloxTool(tool: Instance, player: Player) {
		if (!tool.IsA("Tool")) return;
		this.TryInitRobloxTool(tool);
		this.hotbar.add(player, tool);
	}

	public TryInitRobloxTool(tool: Tool) {
		const ToolJanitor = new Janitor();

		if (tool.GetAttribute("INITED") === true) {
			return;
		}

		const player = tool.Parent?.Parent;
		if (!player || !player.IsA("Player")) {
			error("player for tool not found");
		}

		const InputConnection = ToolJanitor.Add(
			Events.Input.connect((Player, input) => {
				if (Player !== player) {
					return;
				}

				const parsedInput = input.type === "UNPARSED" ? ParseInput(input) : input;

				if (parsedInput.State === "End" && parsedInput.Input === tool.GetAttribute("BUTTON_TOGGLE")) {
					if (tool.Parent?.IsA("Model")) {
						tool.Parent = player.FindFirstChild("Backpack");
					} else {
						const character = player.Character;
						if (!character) {
							return;
						}

						if (DisableIncompatibleTools(character, this.Incompatible, [tool], Essential.Tools)) {
							tool.Parent = character;
						}
					}
				}
			}),
		);

		ToolJanitor.Add(
			tool.AncestryChanged.Connect(() => {
				if (!tool.IsDescendantOf(game)) {
					ToolJanitor.Cleanup();
				} else if (tool.Parent?.IsA("Player") && tool.Parent !== player) {
					ToolJanitor.Cleanup();
				}
			}),
		);

		this.ManageStatusAttribute(tool, player, ToolJanitor);

		tool.SetAttribute("INITED", true);
		onShutdown(() => {
			ToolJanitor.Cleanup();
			tool.SetAttribute("INITED", undefined);
			CollectionService.RemoveTag(tool, "RbxTool");
			const backpack = player.FindFirstChild("Backpack");
			if (backpack && tool.Parent === player.Character) tool.Parent = backpack;
		});
		tool.SetAttribute("timeCreated", tick());
		tool.SetAttribute("id", HttpService.GenerateGUID());
		tool.SetAttribute("Status", "Disabled");
		CollectionService.AddTag(tool, "RbxTool");
	}

	private ManageStatusAttribute(tool: Tool, player: Player, janitor: Janitor) {
		janitor.Add(
			tool.GetAttributeChangedSignal("Status").Connect(() => {
				const attribute = tool.GetAttribute("Status");
				if (attribute === undefined || !typeIs(attribute, "string")) {
					error();
				}

				switch (attribute) {
					case "Disabled": {
						Events.ToolToggled.fire(player, this.GetAttribute(tool, "id", "string") as string, attribute);

						if (tool.Parent?.Parent === player) {
							return;
						}

						tool.Parent = player.FindFirstChild("Backpack");
						return;
					}
					case "Enabled": {
						const character = player.Character;
						if (!character) {
							return;
						}
						Events.ToolToggled.fire(player, this.GetAttribute(tool, "id", "string") as string, attribute);

						if (tool.Parent === character) {
							return;
						}
						if (DisableIncompatibleTools(character, this.Incompatible, [tool], Essential.Tools)) {
							tool.Parent = character;
						}
						return;
					}
				}
			}),
		);

		janitor.Add(
			tool.AncestryChanged.Connect(() => {
				if (tool.Parent?.Parent?.IsA("Player")) {
					tool.SetAttribute("Status", "Disabled");
				} else if (tool.Parent?.IsA("Model")) {
					tool.SetAttribute("Status", "Enabled");
				}
			}),
		);
	}

	public GetAttribute(tool: Tool, attributeName: string, kind: "number" | "string"): string | number {
		const attribute = tool.GetAttribute(attributeName);
		if (attribute === undefined) {
			error(`${attributeName} has not been set`);
		}

		if (kind === "number" && typeIs(attribute, "number")) {
			return attribute;
		} else if (kind === "string" && typeIs(attribute, "string")) {
			return attribute;
		} else {
			error("timeCreated is not a number");
		}
	}
}
