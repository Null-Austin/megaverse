import { RunService, Workspace } from "@rbxts/services";
import { POISON_ENDS_AT, POISON_STACKS } from "shared/poison";

const TICK = 0.5;
const POISON_GREEN = Color3.fromRGB(110, 220, 70);

interface Stack {
	endsAt: number;
	damagePerSecond: number;
}

const poisoned = new Map<Humanoid, Stack[]>();

function createBubbles(humanoid: Humanoid) {
	const root = humanoid.Parent?.FindFirstChild("HumanoidRootPart");
	if (!root) return undefined;

	const emitter = new Instance("ParticleEmitter");
	emitter.Name = "PoisonBubbles";
	emitter.Color = new ColorSequence(POISON_GREEN);
	emitter.Size = new NumberSequence(0.3, 0);
	emitter.Lifetime = new NumberRange(0.6, 1.2);
	emitter.Speed = new NumberRange(1, 2);
	emitter.SpreadAngle = new Vector2(180, 180);
	emitter.Acceleration = new Vector3(0, 4, 0);
	emitter.Parent = root;
	return emitter;
}

function publish(humanoid: Humanoid, stacks: Stack[]) {
	let endsAt = 0;
	for (const stack of stacks) endsAt = math.max(endsAt, stack.endsAt);
	humanoid.SetAttribute(POISON_STACKS, stacks.size() > 0 ? stacks.size() : undefined);
	humanoid.SetAttribute(POISON_ENDS_AT, stacks.size() > 0 ? endsAt : undefined);
}

/** Every call adds its own stack; damage is the sum of all live stacks. */
export function applyPoison(humanoid: Humanoid, duration = 6, damagePerSecond = 5) {
	assert(RunService.IsServer(), "applyPoison must be called on the server");
	if (humanoid.Health <= 0) return;

	const stack = { endsAt: Workspace.GetServerTimeNow() + duration, damagePerSecond };
	const existing = poisoned.get(humanoid);
	if (existing) {
		existing.push(stack);
		publish(humanoid, existing);
		return;
	}

	const stacks = [stack];
	poisoned.set(humanoid, stacks);
	publish(humanoid, stacks);

	task.spawn(() => {
		const bubbles = createBubbles(humanoid);

		while (humanoid.Parent && humanoid.Health > 0 && stacks.size() > 0) {
			if (bubbles) bubbles.Rate = 12 * stacks.size();
			task.wait(TICK);

			let damage = 0;
			const now = Workspace.GetServerTimeNow();
			for (let i = stacks.size() - 1; i >= 0; i--) {
				damage += stacks[i].damagePerSecond * TICK;
				if (now >= stacks[i].endsAt) stacks.remove(i);
			}
			if (damage > 0) humanoid.TakeDamage(damage);
			publish(humanoid, stacks);
		}

		bubbles?.Destroy();
		publish(humanoid, []);
		poisoned.delete(humanoid);
	});
}

export function curePoison(humanoid: Humanoid) {
	poisoned.get(humanoid)?.clear();
	publish(humanoid, []);
}
