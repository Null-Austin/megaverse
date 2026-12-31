// The money rules, kept free of any Roblox services so they can be tested on their own.

export const CURRENCY = "Blots";
export const LEDGER_KEEP = 40;
export const RECEIPTS_KEEP = 100;
export const LOCK_STALE = 600;
export const MAX_BALANCE = 1000000000;

export interface LedgerEntry {
  t: number;
  amount: number;
  why: string;
  balance: number;
}

export interface Wallet {
  points: number; // the balance. kept under its old name so saves carry over
  ledger: LedgerEntry[];
  receipts: string[];
}

/** the only way a balance should ever change. false = not allowed, nothing happened */
export function transact(wallet: Wallet, amount: number, why: string, now: number): boolean {
  if (amount !== amount || amount % 1 !== 0) return false;
  const after = wallet.points + amount;
  if (after < 0 || after > MAX_BALANCE) return false;
  wallet.points = after;
  if (amount !== 0) {
    wallet.ledger.push({ t: now, amount, why, balance: after });
    while (wallet.ledger.size() > LEDGER_KEEP) wallet.ledger.shift();
  }
  return true;
}

/**
 * Developer product fulfilment. The receipt id and the goods live in the same saved blob,
 * so they are either both on disk or neither is. Only true (= PurchaseGranted) once saved.
 */
export function fulfil(wallet: Wallet, purchaseId: string, grant: () => void, persist: () => boolean): boolean {
  if (!wallet.receipts.includes(purchaseId)) {
    grant();
    wallet.receipts.push(purchaseId);
    while (wallet.receipts.size() > RECEIPTS_KEEP) wallet.receipts.shift();
  }
  return persist();
}

export interface Lock {
  job: string;
  at: number;
}

/** can this server write over a record holding that lock? */
export function mayClaim(lock: Lock | undefined, job: string, now: number): boolean {
  return lock === undefined || lock.job === job || now - lock.at > LOCK_STALE;
}
