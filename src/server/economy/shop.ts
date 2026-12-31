import { MarketplaceService, Players } from "@rbxts/services";
import { fulfil, transact } from "shared/economy/core";
import { PASSES, productById } from "shared/game/store";
import { didLoad, edit, getProfile, save } from "../data/profile";
import { banner } from "../game/state";

// Robux. Nothing here ever believes the client:
//  - developer products are granted only from ProcessReceipt
//  - game passes are granted only when the server's own ownership lookup says so
// The "PromptPurchaseFinished" events can be faked by exploiters, so for passes they are
// treated as "maybe go and check", and for products they are ignored completely.

const owned = new Map<Player, Set<string>>();
const checking = new Set<Player>();

export function hasPass(player: Player, key: string) {
  return owned.get(player)?.has(key) === true;
}

/** asks Roblox. returns true if something new turned up */
function lookUp(player: Player): boolean {
  let found = false;
  for (const pass of PASSES) {
    if (pass.passId <= 0 || hasPass(player, pass.key)) continue;
    const [ok, has] = pcall(() => MarketplaceService.UserOwnsGamePassAsync(player.UserId as unknown as User, pass.passId));
    if (!ok || !has || !player.Parent) continue;
    const set = owned.get(player) ?? new Set<string>();
    set.add(pass.key);
    owned.set(player, set);
    player.SetAttribute(`Pass_${pass.key}`, true);
    found = true;
  }
  return found;
}

// right after buying, the lookup can still answer "no" for a while, so try a few times
function recheck(player: Player) {
  if (checking.has(player)) return;
  checking.add(player);
  task.spawn(() => {
    for (const wait of [1, 6, 20]) {
      task.wait(wait);
      if (!player.Parent) break;
      if (lookUp(player)) {
        banner("Pass unlocked. Thank you!", player);
        break;
      }
    }
    checking.delete(player);
  });
}

function receipt(info: ReceiptInfo): Enum.ProductPurchaseDecision {
  const retry = Enum.ProductPurchaseDecision.NotProcessedYet;
  const player = Players.GetPlayerByUserId(info.PlayerId);
  const product = productById(info.ProductId);
  if (!product) warn(`[shop] receipt for unknown product ${info.ProductId}; add it to shared/game/store.ts`);
  if (!player || !product || !didLoad(player)) return retry;
  const profile = getProfile(player);
  if (!profile) return retry;

  let fresh = false;
  const done = fulfil(
    profile,
    info.PurchaseId,
    () => {
      fresh = true;
      transact(profile, product.blots, `Bought ${product.name}`, os.time());
    },
    () => save(player),
  );
  edit(player, () => {}); // push the new balance to the menu
  if (!done) return retry;
  if (fresh) banner(product.blots > 0 ? `${product.name}: +${product.blots} Blots` : "Thank you for the tip!", player);
  return Enum.ProductPurchaseDecision.PurchaseGranted;
}

export function startShop() {
  MarketplaceService.ProcessReceipt = receipt;

  MarketplaceService.PromptGamePassPurchaseFinished.Connect((player) => recheck(player));

  const join = (player: Player) => task.spawn(lookUp, player);
  Players.PlayerAdded.Connect(join);
  for (const player of Players.GetPlayers()) join(player);
  Players.PlayerRemoving.Connect((player) => {
    owned.delete(player);
    checking.delete(player);
  });
}
