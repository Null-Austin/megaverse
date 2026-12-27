import { Component } from "server/combat/framework";
import { Tool, ToolAttributes, ToolInstance, InputInfo, Actions, ITool } from "./Tool";
import { Action } from "server/combat/modules/Action";
import { CharacterLimb } from "shared/combat/types";
import { playAnim } from "server/combat/modules/AnimPlayer";
import { CollectionService } from "@rbxts/services";
import { Dependency, OnStart } from "server/combat/framework";
import { BaseComponent } from "server/combat/framework";
import Object from "@rbxts/object-utils";
import Signal from "@rbxts/signal";

const R6_LIMBS: { [limb: string]: string | undefined } = {
	UpperTorso: "Torso",
	LowerTorso: "Torso",
	RightHand: "Right Arm",
	LeftHand: "Left Arm",
	LeftUpperArm: "Left Arm",
};

/**
 * The base class for both the shield and sword.
 *
 * @states - "Enabled", "Disabled"
 */
@Component()
export abstract class Essential<A extends ToolAttributes = ToolAttributes, I extends ToolInstance = ToolInstance>
	extends Tool<A, I>
	implements OnStart
{
	public static Tools = new Map<ToolInstance, Essential>();
	public abstract EnableAnimation: number;
	public abstract DisableAnimation: number;
	protected abstract AttachName: string;
	protected abstract EnabledLimb: CharacterLimb;
	protected abstract DisabledLimb: CharacterLimb;
	protected abstract playerInit(Player: Player): void;

	public EssentialAnimation?: AnimationTrack;
	protected Motor6D?: Motor6D;
	// workaround
	public BodyAttach: BasePart = new Instance("Part");
	public WasEnabled = new Signal();
	public WasDisabled = new Signal();

	// equipping is Roblox's job (hotbar), so there are no toggle keys here
	InputInfo = {
		Disabled: {},
		Enabled: {},
	} as InputInfo;

	constructor() {
		super();

		task.defer(() => {
			const BodyAttach = this.instance.FindFirstChild(this.AttachName);
			if (!BodyAttach || !BodyAttach.IsA("BasePart")) {
				error(`AttachName is not ${this.AttachName}, got ${BodyAttach}`);
			}

			this.BodyAttach = BodyAttach;
		});
		Essential.Tools.set(this.instance, this);

		this.maid.GiveTask(() => {
			Essential.Tools.delete(this.instance);
		});
	}

	protected PlayerInit(player: Player) {
		this.playerInit(player);
		this.Actions.Enable.Start();
		const Character = player.Character;
		const Humanoid = Character?.FindFirstChildWhichIsA("Humanoid");
		if (!Humanoid) {
			error("");
		}
		this.janitor.Add(
			Humanoid.Died.Connect(() => {
				for (const action of Object.values(this.Actions)) {
					if (action.Status === "STARTED") {
						action.End();
					}
				}
			}),
		);
	}

	protected GetLimb(limbName: CharacterLimb): BasePart {
		const [Player, Character] = this.GetCharPlayer();

		const Limb = Character.FindFirstChild(limbName) ?? Character.FindFirstChild(R6_LIMBS[limbName] ?? limbName);
		if (!Limb) {
			error("Most likely got incorrect value");
		}
		if (!Limb.IsA("BasePart")) {
			error("expected basepart");
		}
		return Limb;
	}

	protected SetMotor6D(limb: BasePart) {
		if (!this.Motor6D) {
			error("Motor6D required");
		}

		this.Motor6D.Parent = this.BodyAttach;
		this.Motor6D.Part0 = limb;
		this.Motor6D.Part1 = this.BodyAttach;
	}

	private Setup() {
		const model = this.instance;
		const Limb = this.GetLimb(this.DisabledLimb);

		this.Motor6D = new Instance("Motor6D");
		this.Motor6D.Name = model.Name + "Grip" + this.id;
		this.SetMotor6D(Limb);
	}

	private Enable(End: Callback) {
		const [Player] = this.GetCharPlayer();
		this.WasEnabled.Fire();
		if (!this.Motor6D || !this.Motor6D.IsDescendantOf(game)) {
			this.Setup();
		}
		this.SetMotor6D(this.GetLimb(this.EnabledLimb));
		this.EssentialAnimation?.Stop();
		this.EssentialAnimation = playAnim(Player, this.EnableAnimation, { Looped: true });
		this.setState("Enabled");
		End();
	}

	onStart() {}

	PlayerDestroy = () => {
		if (!this.Player) {
			error("Player required to destroy.");
		}
		this.Motor6D?.Destroy();
		this.Motor6D = undefined;
		this.EssentialAnimation?.Stop();
		this.EssentialAnimation = undefined;
	};

	Actions = {
		Enable: new Action((End) => this.Enable(End)),
	} as Actions;
}
