const assets = () => ReplicatedStorage.WaitForChild("CombatAssets") as CombatAssets;
import { Service, OnInit } from "server/combat/framework";
import { AddBlockedMiddleware } from "server/combat/components/Shield";
import { AddHitMiddleware } from "server/combat/components/Weapon";
import { ReplicatedStorage } from "@rbxts/services";
import Config from "shared/combat/config";
import { AddRangedHitMiddleware } from "server/combat/modules/RangedUtil";

/**
 * Attaches to the Hit and Blocked middleware and emits sparks on the blocked middleware and gore on the hit middleware if a player has been hit.
 */
@Service({})
export class Particles implements OnInit {
	onInit() {
		if (Config.Elements.Gore) {
			AddHitMiddleware((stop, weapon, hit, db) => {
				if (hit.IsA("Player")) {
					this.EmitGore(weapon.getDamagePart());
				}
			});

			AddRangedHitMiddleware((stop, weapon, hit, instance, specificLimb) => {
				if (hit.IsA("Player")) {
					if (specificLimb) {
						this.EmitGore(specificLimb);
					}
				}
			});
		}
		if (Config.Elements.Sparks) {
			AddBlockedMiddleware((stop, weapon, shield) => {
				this.EmitSparks(weapon.getDamagePart());
			});

			AddRangedHitMiddleware((stop, weapon, hit, instance) => {
				if (hit.IsA("BasePart") && hit.Name === "Blocker") {
					this.EmitSparks(hit);
				}
			});
		}
	}

	EmitGore(part: BasePart | undefined) {
		if (!part || !part.IsDescendantOf(game)) return;
		let Blood1 = part.FindFirstChild("Blood1");
		let Blood2 = part.FindFirstChild("Blood2");
		let Blood3 = part.FindFirstChild("Blood3");

		if (!Blood1 || !Blood2 || !Blood3) {
			Blood1 = assets().Particles.Blood1.Clone();
			Blood2 = assets().Particles.Blood2.Clone();
			Blood3 = assets().Particles.Blood3.Clone();

			Blood1.Parent = part;
			Blood2.Parent = part;
			Blood3.Parent = part;
		}

		if (!Blood1.IsA("ParticleEmitter") || !Blood2.IsA("ParticleEmitter") || !Blood3.IsA("ParticleEmitter")) {
			error();
		}

		Blood1.Emit(math.random(5, 15));
		Blood2.Emit(math.random(5, 30));
		Blood3.Emit(math.random(5, 30));
	}

	EmitSparks(part: BasePart | undefined) {
		if (!part || !part.IsDescendantOf(game)) return;
		let SparkEmitter = part.FindFirstChild("SparkEmitter");
		if (!SparkEmitter) {
			SparkEmitter = assets().Particles.SparkEmitter.Clone();
			SparkEmitter.Parent = part;
		}

		if (!SparkEmitter.IsA("ParticleEmitter")) {
			error();
		}

		SparkEmitter.Emit(math.random(5, 15));
	}
}
