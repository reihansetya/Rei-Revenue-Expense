"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { todayWIB } from "@/lib/utils";
import { TRANSACTIONS_PAGE_SIZE } from "@/lib/transactions";
import { toCsv } from "@/lib/csv";
import { getBudgetAlert } from "@/lib/budget-alert";
import { sendTelegramMessage } from "@/lib/telegram/utils";
import { getFrequentTransactions, type FrequentTransaction } from "@/lib/transaction-habits";
import type { LastUsedByType } from "@/lib/wallet-order";

// Favorites for the add form: transactions recorded often lately (same as the bot's /fav)
export async function getFavoriteTransactions(): Promise<FrequentTransaction[]> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return [];
  return getFrequentTransactions(supabase, user.id);
}

/**
 * Newest created_at per account, separately for expense and income (get_account_last_used,
 * catatan/migrations/account-last-used.sql). null when the function is missing or fails:
 * the form then orders wallets by balance.
 */
export async function getAccountLastUsed(): Promise<LastUsedByType | null> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return null;

  const { data, error } = await supabase.rpc("get_account_last_used");
  if (error) {
    console.error("get_account_last_used failed (run account-last-used.sql?):", error);
    return null;
  }

  const result: LastUsedByType = { expense: {}, income: {} };
  for (const row of data as { type: string; account_id: string; last_used: string }[]) {
    if (row.type === "expense" || row.type === "income") {
      // Normalized so every value has the same ISO format and sorts as text
      result[row.type][row.account_id] = new Date(row.last_used).toISOString();
    }
  }
  return result;
}

type TransactionFilters = {
  type?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  categoryId?: string | string[];
  accountId?: string | string[];
};

// The filtered, newest-first query shared by the list and the CSV export, so both always agree
function filteredTransactions(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  filters?: TransactionFilters,
) {
  let query = supabase
    .from("transactions")
    .select("*, accounts(name), categories(name, icon, color)")
    .eq("user_id", userId)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    // Tie-breaker so rows never move between pages
    .order("id", { ascending: false });

  if (filters?.type && filters.type !== "all") {
    query = query.eq("type", filters.type);
  }

  if (filters?.search) {
    query = query.ilike("description", `%${filters.search}%`);
  }

  if (filters?.startDate) {
    query = query.gte("date", filters.startDate);
  }

  if (filters?.endDate) {
    query = query.lte("date", filters.endDate);
  }

  if (Array.isArray(filters?.categoryId) && filters.categoryId.length > 0) {
    query = query.in("category_id", filters.categoryId);
  } else if (typeof filters?.categoryId === "string" && filters.categoryId !== "all") {
    query = query.eq("category_id", filters.categoryId);
  }

  if (Array.isArray(filters?.accountId) && filters.accountId.length > 0) {
    query = query.in("account_id", filters.accountId);
  } else if (typeof filters?.accountId === "string" && filters.accountId !== "all") {
    query = query.eq("account_id", filters.accountId);
  }

  return query;
}

export async function getTransactions(filters?: TransactionFilters, offset = 0) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return [];

  // One page; the client asks for the next one with offset
  const { data, error } = await filteredTransactions(supabase, user.id, filters).range(
    offset,
    offset + TRANSACTIONS_PAGE_SIZE - 1,
  );

  if (error) {
    console.error("Error fetching transactions:", error);
    return [];
  }

  return data;
}

const EXPORT_BATCH = 1000; // PostgREST returns at most 1000 rows per request

/** Every transaction matching the filters as a CSV file for Excel (not just the loaded page). */
export async function exportTransactions(
  filters?: TransactionFilters,
): Promise<{ success: boolean; csv?: string; count?: number; error?: string }> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return { success: false, error: "Sesi berakhir, silakan masuk lagi" };

  const rows: Awaited<ReturnType<typeof getTransactions>> = [];
  for (let offset = 0; ; offset += EXPORT_BATCH) {
    const { data, error } = await filteredTransactions(supabase, user.id, filters).range(
      offset,
      offset + EXPORT_BATCH - 1,
    );
    if (error) {
      console.error("Error exporting transactions:", error);
      return { success: false, error: "Gagal mengekspor transaksi" };
    }
    rows.push(...data);
    if (data.length < EXPORT_BATCH) break;
  }

  const csv = toCsv(rows, [
    { header: "Tanggal", value: (t) => t.date },
    { header: "Tipe", value: (t) => (t.type === "income" ? "Pemasukan" : "Pengeluaran") },
    { header: "Kategori", value: (t) => t.categories?.name ?? "" },
    { header: "Dompet", value: (t) => t.accounts?.name ?? "" },
    { header: "Catatan", value: (t) => t.description ?? "" },
    // Whole rupiah (Indonesian Excel reads "." as a thousands mark), signed so SUM gives the net
    { header: "Jumlah", value: (t) => (t.type === "expense" ? -1 : 1) * Math.round(Number(t.amount)) },
    { header: "Sumber", value: (t) => (t.source === "telegram" ? "Telegram" : "Web") },
  ]);

  return { success: true, csv, count: rows.length };
}

export async function getAvailableMonths() {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return [];

  // Only the oldest date is needed: scanning every row was slow and was silently
  // truncated past PostgREST's 1000-row cap, dropping the oldest months.
  const { data: oldest } = await supabase
    .from("transactions")
    .select("date")
    .eq("user_id", user.id)
    .order("date", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!oldest) return [];

  // Months from the current month back to the oldest one, newest first
  // (FilterBar relies on index 0 = this month and 1 = last month).
  const oldestDate = new Date(oldest.date);
  const oldestMonthStart = new Date(oldestDate.getFullYear(), oldestDate.getMonth(), 1);
  const now = new Date(todayWIB());
  const months = [];

  for (
    let cursor = new Date(now.getFullYear(), now.getMonth(), 1);
    cursor >= oldestMonthStart;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1)
  ) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    months.push({
      key: `${year}-${String(month + 1).padStart(2, "0")}`,
      label: cursor.toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
      year,
      month,
    });
  }

  return months;
}

export async function createTransaction(formData: FormData) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };

  const type = formData.get("type") as string;
  const amount = parseFloat(formData.get("amount") as string);
  const description = formData.get("description") as string;
  const date = formData.get("date") as string;
  const account_id = formData.get("account_id") as string;
  const category_id = formData.get("category_id") as string;

  if (!amount || amount <= 0) {
    return { error: "Jumlah harus lebih dari 0" };
  }

  const { error } = await supabase.from("transactions").insert({
    user_id: user.id,
    type,
    amount,
    description: description || null,
    date,
    account_id: account_id || null,
    category_id: category_id || null,
    source: "web",
  });

  if (error) {
    return { error: error.message };
  }

  // Budget alert to Telegram runs after the response is sent, so the form stays fast.
  // Best-effort: the transaction is already saved.
  if (type === "expense" && category_id) {
    after(async () => {
      try {
        const [alert, { data: profile }] = await Promise.all([
          getBudgetAlert(supabase, { userId: user.id, categoryId: category_id, date, amount }),
          supabase.from("profiles").select("telegram_id").eq("user_id", user.id).maybeSingle(),
        ]);
        if (alert && profile?.telegram_id) {
          await sendTelegramMessage(profile.telegram_id, alert);
        }
      } catch (err) {
        console.error("Budget alert failed:", err);
      }
    });
  }

  revalidatePath("/transactions");
  revalidatePath("/");
  return { success: true };
}

// Account balances follow the edit via the on_transaction_updated trigger
// (catatan/migrations/transaction-edit.sql): old effect undone, new one applied.
export async function updateTransaction(id: string, formData: FormData) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };

  const type = formData.get("type") as string;
  const amount = parseFloat(formData.get("amount") as string);
  const description = formData.get("description") as string;
  const date = formData.get("date") as string;
  const account_id = formData.get("account_id") as string;
  const category_id = formData.get("category_id") as string;

  if (type !== "income" && type !== "expense") {
    return { error: "Tipe transaksi tidak valid" };
  }

  if (!amount || amount <= 0) {
    return { error: "Jumlah harus lebih dari 0" };
  }

  const { data, error } = await supabase
    .from("transactions")
    .update({
      type,
      amount,
      description: description || null,
      date,
      account_id: account_id || null,
      category_id: category_id || null,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .in("type", ["income", "expense"])
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: error.message };
  }

  if (!data) {
    return { error: "Transaksi tidak ditemukan" };
  }

  revalidatePath("/transactions");
  revalidatePath("/bills");
  revalidatePath("/");
  return { success: true };
}

export async function deleteTransaction(id: string) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return { error: "Sesi berakhir, silakan masuk lagi" };

  // Get transaction first to reverse balance
  const { data: transaction } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!transaction) return { error: "Transaksi tidak ditemukan" };

  // Reverse the balance change
  if (transaction.account_id) {
    if (transaction.type === "expense") {
      await supabase.rpc("increment_balance", {
        account_id: transaction.account_id,
        amount: transaction.amount,
      });
    } else if (transaction.type === "income") {
      await supabase.rpc("increment_balance", {
        account_id: transaction.account_id,
        amount: -transaction.amount,
      });
    }
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/transactions");
  revalidatePath("/bills");
  revalidatePath("/");
  return { success: true };
}
