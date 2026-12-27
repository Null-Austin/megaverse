import { registerShieldBlock } from "../components/Shield";
import { OnInit, Service } from "../framework";

/** Must be imported before the hit effects so a block can cancel them. */
@Service({})
export class ShieldBlock implements OnInit {
	onInit() {
		registerShieldBlock();
	}
}
