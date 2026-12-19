"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { todayWIB } from "@/lib/utils";
import {
  addDays,
  cycleLabel,
  cycleShortLabel,
  cycleShortRange,
  daysBetween,
  getCycleRange,
  isDateString,
  shiftCycle,
} from "@/lib/cycle";

type AmountRow = { type: string; amount: number | string };

const sumByType = (rows: AmountRow[], type: string) =>
  rows.filter((t) => t.type === type).reduce((sum, t) => sum + Number(t.amount), 0);

// The dashboard covers one payday cycle (28th to 27th), like the Siklus page and the budgets.
// `date` is any day in that cycle, normally its start; omitted = the running cycle.
export async function getDashboardData(date?: string) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return null;

  // WIB calendar: the server runs in UTC
  const today = todayWIB();
  const { start, end } = getCycleRange(isDateString(date) ? date : today);
  const currentStart = getCycleRange(today).start;

  // Trend always covers the last 6 cycles up to the running one (not from the selected cycle)
  const trendStarts = Array.from({ length: 6 }, (_, i) => shiftCycle(currentStart, i - 5));

  // All queries are independent, so they run as one parallel wave instead of 12 sequential round trips.
  // Trend stays one query per cycle so each stays well under PostgREST's 1000-row cap.
  const [accountsRes, cycleRes, recentRes, trendResList, budgetCategoriesRes] = await Promise.all([
    supabase.from("accounts").select("balance, type, is_allocated").eq("user_id", user.id),
    supabase
      .from("transactions")
      .select("date, type, amount, category_id, categories(name, icon, color, budget)")
      .eq("user_id", user.id)
      .gte("date", start)
      .lte("date", end),
    supabase
      .from("transactions")
      .select("*, categories(name, icon, color), accounts(name)")
      .eq("user_id", user.id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    Promise.all(
      trendStarts.map((trendStart) =>
        supabase
          .from("transactions")
          .select("type, amount")
          .eq("user_id", user.id)
          .gte("date", trendStart)
          .lte("date", getCycleRange(trendStart).end),
      ),
    ),
    supabase
      .from("categories")
      .select("id, name, icon, color, budget")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .gt("budget", 0)
      .order("name"),
  ]);

  // 1. Balances — allocated accounts (Dana Teralokasi) stay out of every total
  const accounts = (accountsRes.data || []).filter((a) => !a.is_allocated);
  const sumBalance = (filter: (type: string) => boolean) =>
    accounts.filter((a) => filter(a.type)).reduce((sum, acc) => sum + Number(acc.balance), 0);

  const totalBalance = sumBalance(() => true);
  const walletBalance = sumBalance((type) => type !== "investment");
  const cashBalance = sumBalance((type) => type === "cash");
  const digitalBalance = sumBalance((type) => type === "bank" || type === "ewallet");
  const investmentBalance = sumBalance((type) => type === "investment");

  // 2. Cycle totals
  const cycleTransactions = cycleRes.data || [];
  const cycleIncome = sumByType(cycleTransactions, "income");
  const cycleExpense = sumByType(cycleTransactions, "expense");

  // 3. Spending by category, keyed by id (null id = uncategorised, shown as "Lainnya").
  // The id lets the dashboard link a category to its filtered transactions.
  const categoryMap: Record<
    string,
    { id: string | null; name: string; icon: string; color: string; total: number; budget: number | null }
  > = {};
  cycleTransactions
    .filter((t) => t.type === "expense")
    .forEach((t: any) => {
      const key = t.category_id ?? "none";
      if (!categoryMap[key]) {
        categoryMap[key] = {
          id: t.category_id ?? null,
          name: t.categories?.name || "Lainnya",
          icon: t.categories?.icon || "📦",
          color: t.categories?.color || "#6B7280",
          budget: t.categories?.budget || null,
          total: 0,
        };
      }
      categoryMap[key].total += Number(t.amount);
    });

  const spendingByCategory = Object.values(categoryMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6); // Top 6 categories

  // Budget progress covers every budgeted category, not only the top 6 by spending
  const budgetProgress = (budgetCategoriesRes.data || []).map((c) => ({
    id: c.id as string,
    name: c.name,
    icon: c.icon,
    color: c.color,
    budget: Number(c.budget),
    total: categoryMap[c.id]?.total ?? 0,
  }));

  // 4. Daily spending across the cycle (for line chart), 28th to 27th
  const days = Array.from({ length: daysBetween(start, end) + 1 }, (_, i) => addDays(start, i));
  const dailyData = days.map((dayStr) => {
    const dayTransactions = cycleTransactions.filter((t) => t.date === dayStr);

    return {
      date: dayStr.slice(8, 10),
      fullDate: dayStr,
      income: sumByType(dayTransactions, "income"),
      expense: sumByType(dayTransactions, "expense"),
    };
  });

  // 5. Cycle trend (last 6 cycles)
  const cycleTrend = trendStarts.map((trendStart, i) => {
    const rows = trendResList[i].data || [];
    return {
      month: cycleShortLabel(trendStart),
      fullMonth: cycleLabel(trendStart),
      income: sumByType(rows, "income"),
      expense: sumByType(rows, "expense"),
    };
  });

  return {
    totalBalance,
    walletBalance,
    cashBalance,
    digitalBalance,
    investmentBalance,
    cycleIncome,
    cycleExpense,
    spendingByCategory,
    budgetProgress,
    dailyData,
    cycleTrend,
    recentTransactions: recentRes.data,
    cycle: {
      start,
      end,
      label: cycleLabel(start),
      shortLabel: cycleShortRange(start),
      isCurrent: start === currentStart,
    },
  };
}
