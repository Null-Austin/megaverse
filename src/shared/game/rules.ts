// Who wins and what the clock does. No Roblox services, so it can be tested on its own.

export interface RoundEnd {
	/** survivors who made it through an exit */
	escaped: number;
	/** survivors still standing on the map */
	alive: number;
	/** no killer, or the killer left or died */
	killerGone: boolean;
	/** the clock ran out, as opposed to staff ending the round */
	timedOut: boolean;
}

/** when time runs out, hiding isn't enough any more: somebody has to get out */
export function survivorsWin(round: RoundEnd) {
	if (round.killerGone || round.escaped > 0) return true;
	return !round.timedOut && round.alive > 0;
}

/** did this particular survivor make it? */
export function madeIt(escaped: boolean, alive: boolean, timedOut: boolean) {
	return escaped || (alive && !timedOut);
}

/** every kill buys the killer some time, but never more than a fresh round */
export function afterKill(endsAt: number, now: number, bonus: number, longest: number) {
	return math.max(endsAt, math.min(endsAt + bonus, now + longest));
}
