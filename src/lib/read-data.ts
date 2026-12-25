import type { SupabaseClient } from "@supabase/supabase-js";
import type { Account, Bill, Category } from "@/types";
import type { AssetHistory } from "./asset-history";
import { addDays, isRealDate } from "./cycle";
import { todayWIB } from "./utils";
import type { LastUsedByType } from "./wallet-order";
import type { TransactionWithRelations } from "@/queries/transactions";

// Server-side reads shared by the pages (through their actions.ts) and GET /api/data/*.
// They throw on failure, so a failed read is never mistaken for "the user has none".

function fail(what: string, error: unknown): never {
  console.error(`Reading ${what} failed:`, error);
  throw new Error("Gagal memuat data");
}

export async function loadAccounts(supabase: SupabaseClient, userId: string): Promise<Account[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) fail("accounts", error);
  return data;
}

/** Daily asset totals (get_asset_history, catatan/migrations/asset-history.sql). */
export async function loadAssetHistory(supabase: SupabaseClient): Promise<AssetHistory> {
  const { data, error } = await supabase.rpc("get_asset_history");
  if (error) fail("asset history", error);
  return data as AssetHistory;
}

export async function loadCategories(supabase: SupabaseClient, userId: string): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", userId)
    .order("type", { ascending: true })
    .order("name", { ascending: true });
  if (error) fail("categories", error);
  return data;
}

const BATCH = 1000; // PostgREST returns at most 1000 rows per request

/** Every income and expense from `from` to `to` (inclusive), newest first, for the calendar. */
export async function loadTransactionsBetween(
  supabase: SupabaseClient,
  userId: string,
  from: string | null,
  to: string | null,
): Promise<TransactionWithRelations[]> {
  if (!isRealDate(from) || !isRealDate(to)) fail("transactions", `invalid range ${from} - ${to}`);

  const rows: TransactionWithRelations[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from("transactions")
      .select("*, accounts(name), categories(name, icon, color)")
      .eq("user_id", userId)
      .in("type", ["income", "expense"])
      .gte("date", from)
      .lte("date", to)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(rows.length, rows.length + BATCH - 1);
    if (error) fail("transactions", error);
    rows.push(...data);
    if (data.length < BATCH) return rows;
  }
}

const USAGE_DAYS = 90;

/** How often each category was used in the last 90 days: { [categoryId]: count }. */
export async function loadCategoryUsage(
  supabase: SupabaseClient,
  userId: string,
): Promise<Record<string, number>> {
  // Newest first, so if the 1000-row cap is ever hit the counts reflect recent habits
  const { data, error } = await supabase
    .from("transactions")
    .select("category_id")
    .eq("user_id", userId)
    .not("category_id", "is", null)
    .gte("date", addDays(todayWIB(), -USAGE_DAYS))
    .order("date", { ascending: false });
  if (error) fail("category usage", error);

  const usage: Record<string, number> = {};
  for (const { category_id } of data) {
    if (category_id) usage[category_id] = (usage[category_id] ?? 0) + 1;
  }
  return usage;
}

export async function loadBills(supabase: SupabaseClient, userId: string): Promise<Bill[]> {
  // Embedded payments are filtered to this month only (paid summary / "Lunas" badge)
  const monthStart = `${todayWIB().slice(0, 7)}-01`;
  const { data, error } = await supabase
    .from("bills")
    .select("*, categories(name, icon, color), bill_payments(due_date, transactions(amount))")
    .eq("user_id", userId)
    .gte("bill_payments.due_date", monthStart)
    .order("next_due_date", { ascending: true });
  if (error) fail("bills", error);
  return data as Bill[];
}

/**
 * Newest created_at per account, separately for expense and income
 * (get_account_last_used, catatan/migrations/account-last-used.sql).
 */
export async function loadAccountLastUsed(supabase: SupabaseClient): Promise<LastUsedByType> {
  const { data, error } = await supabase.rpc("get_account_last_used");
  if (error) fail("account last used", error);

  const result: LastUsedByType = { expense: {}, income: {} };
  for (const row of data as { type: string; account_id: string; last_used: string }[]) {
    if (row.type === "expense" || row.type === "income") {
      // Normalized so every value has the same ISO format and sorts as text
      result[row.type][row.account_id] = new Date(row.last_used).toISOString();
    }
  }
  return result;
}
