import type { LastUsedMap, WalletLike } from "./wallet-order";

// Which routes and wallets the transfer form offers, and in what order.
// Pure functions so the rules can be tested; the form snapshots the result once per opening.

export interface TransferRow {
  from_account_id: string;
  to_account_id: string;
  created_at: string;
}

export interface TransferRoute {
  fromId: string;
  toId: string;
  /** ISO time of the newest transfer on this route */
  lastAt: string;
}

export interface TransferHistory {
  /** Distinct Dari → Ke pairs, newest first */
  routes: TransferRoute[];
  /** account id → newest transfer it sent (from) / received (to) */
  lastUsed: { from: LastUsedMap; to: LastUsedMap };
}

/** Route chips shown above the amount */
export const ROUTE_CHIP_COUNT = 3;

const iso = (t: string) => new Date(t).toISOString();

export function summarizeTransfers(rows: TransferRow[]): TransferHistory {
  const routes = new Map<string, TransferRoute>();
  const from: LastUsedMap = {};
  const to: LastUsedMap = {};
  const newer = (a: string | undefined, b: string) => (!a || b > a ? b : a);

  for (const row of rows) {
    if (!row.from_account_id || !row.to_account_id) continue;
    // Normalized so every value has the same ISO format and sorts as text
    const at = iso(row.created_at);
    const key = `${row.from_account_id}>${row.to_account_id}`;
    const route = routes.get(key);
    if (!route || at > route.lastAt) {
      routes.set(key, { fromId: row.from_account_id, toId: row.to_account_id, lastAt: at });
    }
    from[row.from_account_id] = newer(from[row.from_account_id], at);
    to[row.to_account_id] = newer(to[row.to_account_id], at);
  }

  return {
    routes: [...routes.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
    lastUsed: { from, to },
  };
}

/** Routes whose wallets both still exist, newest first */
export function availableRoutes<T extends { id: string }>(
  routes: TransferRoute[],
  accounts: T[],
): TransferRoute[] {
  const ids = new Set(accounts.map((a) => a.id));
  return routes.filter((r) => r.fromId !== r.toId && ids.has(r.fromId) && ids.has(r.toId));
}

export interface TransferWalletGroups<T> {
  /** Used before on this side, newest first */
  recent: T[];
  /** Never used on this side, biggest balance first (investments included, not folded) */
  others: T[];
  /** "Dana teralokasi": selectable, but in its own group at the bottom */
  allocated: T[];
}

const byBalance = <T extends WalletLike>(a: T, b: T) => Number(b.balance) - Number(a.balance);

export function groupTransferWallets<T extends WalletLike>(
  accounts: T[],
  lastUsed: LastUsedMap | null | undefined,
  // The other side's wallet: a transfer can't go to the wallet it comes from
  excludeId?: string,
): TransferWalletGroups<T> {
  const used = lastUsed ?? {};
  const recent: T[] = [];
  const others: T[] = [];
  const allocated: T[] = [];
  for (const account of accounts) {
    if (account.id === excludeId) continue;
    if (account.is_allocated) allocated.push(account);
    else if (used[account.id]) recent.push(account);
    else others.push(account);
  }
  recent.sort((a, b) => used[b.id].localeCompare(used[a.id]));
  others.sort(byBalance);
  allocated.sort(byBalance);
  return { recent, others, allocated };
}

/** Preselected route: the newest one still possible; with no history, the biggest everyday
 *  wallet as Dari and Ke left empty (there is no sensible guess) */
export function defaultTransferRoute<T extends WalletLike>(
  accounts: T[],
  routes: TransferRoute[],
): { fromId: string; toId: string } {
  const [route] = availableRoutes(routes, accounts);
  if (route) return { fromId: route.fromId, toId: route.toId };
  const usable = accounts.filter((a) => !a.is_allocated).sort(byBalance);
  const from = usable.find((a) => a.type !== "investment") ?? usable[0];
  return { fromId: from?.id ?? "", toId: "" };
}
