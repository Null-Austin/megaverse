import { Service, OnInit } from "server/combat/framework";
import { AddBlockedMiddleware } from "server/combat/components/Shield";
import { AddHitMiddleware, AddSwingMiddleware } from "server/combat/components/Weapon";
import Config from "shared/combat/config";
import { Debris, ReplicatedStorage } from "@rbxts/services";
import {
	AddRangedDrawMiddleware,
	AddRangedHitMiddleware,
	AddRangedReleasedMiddleware,
} from "server/combat/modules/RangedUtil";

const assets = () => ReplicatedStorage.WaitForChild("CombatAssets") as CombatAssets;

/** Attaches sound playback to combat middleware without assuming a fixed Tool hierarchy. */
@Service({})
export class Sounds implements OnInit {
	onInit() {
		if (!Config.Elements.Sounds) return;

		AddHitMiddleware((stop, weapon, hit) => {
			if (hit.IsA("Player")) this.PlaySound(weapon.getDamagePart(), "Hit");
		});

		AddRangedHitMiddleware((stop, weapon, hit, instance, specificLimb) => {
			if (hit.IsA("Player")) {
				if (specificLimb) this.PlaySound(specificLimb, "Hit");
			} else if (hit.IsA("BasePart") && hit.Name === "Blocker") {
				this.PlaySound(hit, "Blocked");
			}
		});

		AddRangedDrawMiddleware((stop, rangedTool) => {
			if (rangedTool.className !== "Spear") this.PlaySound(rangedTool.MainPart, "BowDraw");
		});

		AddRangedReleasedMiddleware((stop, rangedTool) => {
			this.PlaySound(rangedTool.MainPart, rangedTool.className === "Spear" ? "Swing" : "BowFire");
		});

		AddBlockedMiddleware((stop, weapon, shield) => {
			this.PlaySound(weapon.getDamagePart(), "Blocked");
		});

		AddSwingMiddleware((stop, weapon) => {
			this.PlaySound(weapon.getDamagePart(), "Swing");
		});
	}

	PlaySound(part: BasePart | undefined, soundType: string) {
		if (!part || !part.IsDescendantOf(game)) return;

		const soundFolder = assets().FindFirstChild("Sounds");
		const folder = soundFolder?.FindFirstChild(soundType);
		if (!folder?.IsA("Folder")) {
			warn(`[Combat] Missing sound folder: CombatAssets.Sounds.${soundType}`);
			return;
		}

		const sounds: Sound[] = [];
		for (const child of folder.GetChildren()) {
			if (child.IsA("Sound")) sounds.push(child);
		}
		if (sounds.size() === 0) {
			warn(`[Combat] No Sound instances found in CombatAssets.Sounds.${soundType}`);
			return;
		}

		const sound = sounds[math.random(0, sounds.size() - 1)].Clone();
		sound.Parent = part;
		sound.Play();
		Debris.AddItem(sound, math.max(sound.TimeLength + 0.5, 2));
	}
}
