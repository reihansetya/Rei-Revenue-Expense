import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "./cycle";
import { todayWIB } from "./utils";

// Habits read from the user's own transaction history, shared by the web app and the bot.
// Nothing is stored: favorites and learned categories are recomputed from transactions,
// so editing or deleting a transaction changes them too.

/** Notes compare case-insensitively, with runs of spaces counted as one. */
export function normalizeNote(note: string | null | undefined): string {
  return (note ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

// ─── Favorites ────────────────────────────────────────────────────────────────

export interface FrequentTransaction {
  type: "expense" | "income";
  amount: number;
  description: string; // as written the last time
  categoryId: string | null;
  accountId: string | null; // the account used the last time
  count: number;
}

export interface HistoryRow {
  type: string;
  amount: number | string;
  description: string | null;
  category_id: string | null;
  account_id: string | null;
}

const FAVORITE_DAYS = 90;
const FAVORITE_MIN_COUNT = 2;
export const FAVORITE_LIMIT = 8;

/**
 * Same note, amount, type and category recorded at least twice. Rows must be newest first:
 * the newest row of a group gives its spelling and account, and among equal counts
 * the group used most recently comes first.
 */
export function groupFrequent(rows: HistoryRow[], limit = FAVORITE_LIMIT): FrequentTransaction[] {
  const groups = new Map<string, FrequentTransaction>();

  for (const row of rows) {
    const note = normalizeNote(row.description);
    if (!note || (row.type !== "expense" && row.type !== "income")) continue;

    const amount = Number(row.amount);
    const key = [row.type, note, amount, row.category_id ?? ""].join("|");
    const group = groups.get(key);
    if (group) {
      group.count++;
    } else {
      groups.set(key, {
        type: row.type,
        amount,
        description: row.description!.trim(),
        categoryId: row.category_id,
        accountId: row.account_id,
        count: 1,
      });
    }
  }

  // Map keeps insertion order (newest first) and sort is stable, so ties stay by recency
  return [...groups.values()]
    .filter((g) => g.count >= FAVORITE_MIN_COUNT)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Favorites of the last 90 days, most often recorded first. */
export async function getFrequentTransactions(
  supabase: SupabaseClient,
  userId: string,
  limit = FAVORITE_LIMIT,
): Promise<FrequentTransaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("type, amount, description, category_id, account_id")
    .eq("user_id", userId)
    .gte("date", addDays(todayWIB(), -FAVORITE_DAYS))
    .not("description", "is", null)
    .neq("description", "")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching frequent transactions:", error);
    return [];
  }
  return groupFrequent(data, limit);
}

// ─── Learned categories ───────────────────────────────────────────────────────

// Only recent choices count, so changing your mind about a note takes effect quickly
const LEARN_LOOKBACK = 10;

/** Most common id; a tie goes to the one seen first (ids must be newest first). */
export function pickMostCommon(ids: string[]): string | null {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);

  let best: string | null = null;
  for (const [id, count] of counts) {
    if (best === null || count > counts.get(best)!) best = id;
  }
  return best;
}

/**
 * The category the user gave this same note most often in their last few uses of it,
 * or null if they never categorised it. Whatever they picked (on the web or in the bot)
 * is what gets learned.
 */
export async function learnCategory(
  supabase: SupabaseClient,
  userId: string,
  type: "expense" | "income",
  note: string | null | undefined,
): Promise<string | null> {
  const trimmed = (note ?? "").trim();
  if (!trimmed) return null;

  // ilike without wildcards is a case-insensitive equality; escape the user's own % _ \
  const pattern = trimmed.replace(/[\\%_]/g, (c) => `\\${c}`);

  const { data, error } = await supabase
    .from("transactions")
    .select("category_id")
    .eq("user_id", userId)
    .eq("type", type)
    .not("category_id", "is", null)
    .ilike("description", pattern)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(LEARN_LOOKBACK);

  if (error) {
    console.error("Error learning category:", error);
    return null;
  }
  return pickMostCommon(data.map((r) => r.category_id as string));
}
