/**
 * The only file the rest of the game talks to. To swap in another fighting
 * system, give it the same `CombatSystem` shape and export it from here.
 */
import { ReplicatedStorage } from "@rbxts/services";
import { COMBAT_ENABLED } from "shared/combat/events";
import { ignite, shutdown } from "./framework";

// import order is registration order
import "./services/shield-block";
import "./services/Stun";
import "./services/Sounds";
import "./services/Particles";
import "./services/hotbar";
import "./components/Sword";
import "./components/Shield";
import "./components/Spear";
import "./components/Bow";

export interface CombatSystem {
	start(): void;
	stop(): void;
	isRunning(): boolean;
}

let running = false;

export const Combat: CombatSystem = {
	start() {
		if (running) return;
		running = true;
		ignite();
		ReplicatedStorage.SetAttribute(COMBAT_ENABLED, true);
	},

	stop() {
		if (!running) return;
		running = false;
		ReplicatedStorage.SetAttribute(COMBAT_ENABLED, false);
		shutdown();
	},

	isRunning() {
		return running;
	},
};
