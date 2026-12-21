import type { AccountType } from "@/types";
import { addDays } from "./cycle";

// Which wallets the add-transaction form offers, and in what order.
// Pure functions so the rules can be tested; the form snapshots the result once per opening.

export type EntryType = "expense" | "income";

/** account id → ISO time of its newest transaction of one type (created_at, not date) */
export type LastUsedMap = Record<string, string>;
export type LastUsedByType = Record<EntryType, LastUsedMap>;

export interface WalletLike {
  id: string;
  name: string;
  type: AccountType;
  balance: number | string;
  is_allocated?: boolean | null;
  created_at: string;
}

export const TOP_CARD_COUNT = 3;
/** Below this a wallet is dimmed as "saldo hampir habis" (still selectable) */
export const LOW_BALANCE = 1000;
/** An account never used and created this recently is "baru ditambahkan" */
const NEW_ACCOUNT_DAYS = 14;

export interface WalletGroups<T> {
  /** Used before for this type, newest first */
  recent: T[];
  /** Never used for this type, biggest balance first */
  unused: T[];
  /** Folded "Investasi (n)" group: every investment account for expenses,
   *  for income only those never used for income */
  investment: T[];
  /** "Dana teralokasi": hidden for expenses, its own group for income */
  allocated: T[];
  /** The cards above the form: last used first, topped up by balance (cold start = by balance) */
  topCards: T[];
  /** Preselected wallet: the first card */
  defaultId: string | null;
}

const byBalance = <T extends WalletLike>(a: T, b: T) => Number(b.balance) - Number(a.balance);

export function groupWallets<T extends WalletLike>(
  accounts: T[],
  lastUsed: LastUsedMap | null | undefined,
  type: EntryType,
): WalletGroups<T> {
  const used = lastUsed ?? {};
  const recent: T[] = [];
  const unused: T[] = [];
  const investment: T[] = [];
  const allocated: T[] = [];

  for (const account of accounts) {
    if (account.is_allocated) allocated.push(account);
    else if (account.type === "investment" && (type === "expense" || !used[account.id]))
      investment.push(account);
    else if (used[account.id]) recent.push(account);
    else unused.push(account);
  }

  // ISO strings of one format compare correctly as text
  recent.sort((a, b) => used[b.id].localeCompare(used[a.id]));
  unused.sort(byBalance);
  investment.sort(byBalance);
  allocated.sort(byBalance);

  const topCards = [...recent, ...unused].slice(0, TOP_CARD_COUNT);
  return { recent, unused, investment, allocated, topCards, defaultId: topCards[0]?.id ?? null };
}

/** Allocated money is never picked for an expense by default (only income may go there). */
export function canAutoSelect(account: WalletLike | undefined, type: EntryType): boolean {
  return !!account && !(type === "expense" && account.is_allocated);
}

export function isLowBalance(account: Pick<WalletLike, "balance">): boolean {
  return Number(account.balance) < LOW_BALANCE;
}

const TYPE_LABELS: Record<AccountType, string> = {
  bank: "Bank",
  ewallet: "E-wallet",
  cash: "Tunai",
  investment: "Investasi",
};

export function walletTypeLabel(type: AccountType): string {
  return TYPE_LABELS[type] ?? "Dompet";
}

/** Tile text when there is no brand logo: "Jago" → "JG", "ShopeePay" → "SP", "BCA" → "BCA", cash → "Rp" */
export function walletInitials(name: string, type: AccountType): string {
  if (type === "cash") return "Rp";
  const word = name.trim().split(/[\s_-]+/)[0] ?? "";
  if (!word) return "?";
  if (word.length <= 3) return word.toUpperCase();
  const capitals = word.match(/[A-Z]/g);
  if (capitals && capitals.length >= 2) return capitals.slice(0, 3).join("");
  // First letter plus the next consonant reads closest to the name
  const consonant = word.slice(1).match(/[b-df-hj-np-tv-z]/i)?.[0] ?? word[1];
  return (word[0] + consonant).toUpperCase();
}

// ─── Dates on the WIB calendar ────────────────────────────────────────────────

const WIB = "Asia/Jakarta";
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: WIB }).format(d);

/** "tadi 12.06" today, "kemarin", else "18 Des" (with the year when it is not this year) */
export function lastUsedLabel(iso: string, now = new Date()): string {
  const when = new Date(iso);
  const today = dayKey(now);
  const day = dayKey(when);
  if (day === today) {
    const time = new Intl.DateTimeFormat("id-ID", {
      timeZone: WIB,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(when);
    return `tadi ${time.replace(":", ".")}`;
  }
  if (day === addDays(today, -1)) return "kemarin";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB,
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
  }).format(when);
}

/** Label for a wallet with no transaction of this type yet; "short" fits a wallet card */
export function unusedLabel(
  createdAt: string,
  length: "full" | "short" = "full",
  now = new Date(),
): string {
  const ageDays = (now.getTime() - new Date(createdAt).getTime()) / 86_400_000;
  const isNew = ageDays <= NEW_ACCOUNT_DAYS;
  if (length === "short") return isNew ? "baru" : "belum dipakai";
  return isNew ? "baru ditambahkan" : "belum pernah dipakai";
}

/** Transaction date (YYYY-MM-DD, WIB) for the summary: "hari ini", "kemarin", "Sab, 14 Des" */
export function entryDateLabel(date: string, today: string): string {
  if (date === today) return "hari ini";
  if (date === addDays(today, -1)) return "kemarin";
  // Noon UTC stays on the same calendar day in WIB
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB,
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(date.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
  }).format(new Date(`${date}T12:00:00Z`));
}
