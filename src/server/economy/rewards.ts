import { award, edit, getProfile } from "../data/profile";
import { hasPass } from "./shop";

// what a round pays out. all of it goes through the ledger
export function payRound(player: Player, survived: boolean) {
  const bonus = hasPass(player, "club") ? 1.25 : 1;
  award(player, math.floor(10 * bonus), "Showed up");
  if (survived) award(player, math.floor(40 * bonus), "Made it off the page");

  const today = math.floor(os.time() / 86400);
  if (getProfile(player)?.lastDaily !== today) {
    edit(player, (profile) => (profile.lastDaily = today));
    award(player, 25, "First drawing of the day");
  }
}
