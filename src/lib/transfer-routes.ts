import type { LastUsedMap, WalletLike } from "./wallet-order";

// Which wallets the transfer form offers, and in what order.
// Pure functions so the rules can be tested; the form snapshots the result once per opening.

export interface TransferRow {
  from_account_id: string;
  to_account_id: string;
  created_at: string;
}

export interface TransferHistory {
  /** account id → newest transfer it sent (from) / received (to) */
  lastUsed: { from: LastUsedMap; to: LastUsedMap };
}

const iso = (t: string) => new Date(t).toISOString();

export function summarizeTransfers(rows: TransferRow[]): TransferHistory {
  const from: LastUsedMap = {};
  const to: LastUsedMap = {};
  const newer = (a: string | undefined, b: string) => (!a || b > a ? b : a);

  for (const row of rows) {
    if (!row.from_account_id || !row.to_account_id) continue;
    // Normalized so every value has the same ISO format and sorts as text
    const at = iso(row.created_at);
    from[row.from_account_id] = newer(from[row.from_account_id], at);
    to[row.to_account_id] = newer(to[row.to_account_id], at);
  }

  return { lastUsed: { from, to } };
}

/** Every group: last used on this side first, then the never used ones by balance */
export interface TransferWalletGroups<T> {
  /** Everyday money: cash, bank, e-wallet */
  wallet: T[];
  investment: T[];
  /** "Dana teralokasi", whatever its type */
  allocated: T[];
}

export function groupTransferWallets<T extends WalletLike>(
  accounts: T[],
  lastUsed: LastUsedMap | null | undefined,
  // The other side's wallet: a transfer can't go to the wallet it comes from
  excludeId?: string,
): TransferWalletGroups<T> {
  const used = lastUsed ?? {};
  const groups: TransferWalletGroups<T> = { wallet: [], investment: [], allocated: [] };
  for (const account of accounts) {
    if (account.id === excludeId) continue;
    if (account.is_allocated) groups.allocated.push(account);
    else if (account.type === "investment") groups.investment.push(account);
    else groups.wallet.push(account);
  }
  // ISO strings of one format compare correctly as text; "" (never used) comes last
  const order = (a: T, b: T) =>
    (used[b.id] ?? "").localeCompare(used[a.id] ?? "") || Number(b.balance) - Number(a.balance);
  groups.wallet.sort(order);
  groups.investment.sort(order);
  groups.allocated.sort(order);
  return groups;
}
