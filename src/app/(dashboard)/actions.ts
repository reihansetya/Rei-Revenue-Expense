"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { todayWIB } from "@/lib/utils";
import {
  addDays,
  categoryKind,
  cycleEnd,
  cycleLabel,
  cycleLength,
  cycleMonthLabel,
  cycleShortRange,
  daysBetween,
  earliestCycleStart,
  formatDateId,
  getCycleRange,
  isDateString,
  shiftCycle,
} from "@/lib/cycle";
import { loadPayday } from "@/lib/payday";

type CategoryRef = { name: string; icon?: string; color?: string; budget?: number | null };
type TxRow = {
  date?: string;
  type: string;
  amount: number | string;
  category_id?: string | null;
  // PostgREST returns a to-one relation as an object; typed loosely by the client
  categories?: CategoryRef | CategoryRef[] | null;
};

const categoryOf = (row: TxRow): CategoryRef | null =>
  Array.isArray(row.categories) ? (row.categories[0] ?? null) : (row.categories ?? null);
const isInvestment = (row: TxRow) => row.type === "expense" && categoryKind(categoryOf(row)?.name) === "investasi";

// Shared definitions for every Beranda section:
// income = all income (Balancing included); expense = expenses except Investasi (Balancing included);
// investment = expenses in the Investasi category, shown separately.
function flowTotals(rows: TxRow[]) {
  let income = 0;
  let expense = 0;
  let investment = 0;
  for (const row of rows) {
    const amount = Number(row.amount);
    if (row.type === "income") income += amount;
    else if (row.type === "expense") {
      if (isInvestment(row)) investment += amount;
      else expense += amount;
    }
  }
  return { income, expense, investment, net: income - expense - investment };
}

// The dashboard covers one payday cycle, like the Siklus page and the budgets.
// `date` is any day in that cycle, normally its start; omitted = the running cycle.
export async function getDashboardData(date?: string) {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);

  if (!user) return null;

  // WIB calendar: the server runs in UTC
  const today = todayWIB();
  const payday = await loadPayday(supabase, user.id);
  const { start, end } = getCycleRange(isDateString(date) ? date : today, payday);
  const currentStart = getCycleRange(today, payday).start;
  const isCurrent = start === currentStart;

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
      .limit(3),
    Promise.all(
      trendStarts.map((trendStart) =>
        supabase
          .from("transactions")
          .select("type, amount, categories(name)")
          .eq("user_id", user.id)
          .gte("date", trendStart)
          .lte("date", cycleEnd(trendStart)),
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
  const cycleTransactions = (cycleRes.data || []) as TxRow[];
  const flow = flowTotals(cycleTransactions);

  // 3. Spending per category, keyed by id (null id = uncategorised, shown as "Lainnya").
  // The id lets the dashboard link a category to its filtered transactions.
  // Investasi is kept in the map (budgets may use it) but left out of the spending list.
  const categoryMap: Record<
    string,
    { id: string | null; name: string; icon: string; color: string; total: number; isInvestment: boolean }
  > = {};
  for (const t of cycleTransactions) {
    if (t.type !== "expense") continue;
    const key = t.category_id ?? "none";
    const category = categoryOf(t);
    if (!categoryMap[key]) {
      categoryMap[key] = {
        id: t.category_id ?? null,
        name: category?.name || "Lainnya",
        icon: category?.icon || "📦",
        color: category?.color || "#6B7280",
        total: 0,
        isInvestment: isInvestment(t),
      };
    }
    categoryMap[key].total += Number(t.amount);
  }

  const spendingByCategory = Object.values(categoryMap)
    .filter((c) => !c.isInvestment)
    .sort((a, b) => b.total - a.total)
    .map(({ id, name, icon, total }) => ({ id, name, icon, total }));

  // Budget progress covers every budgeted category
  const budgetProgress = (budgetCategoriesRes.data || []).map((c) => ({
    id: c.id as string,
    name: c.name,
    icon: c.icon,
    color: c.color,
    budget: Number(c.budget),
    total: categoryMap[c.id]?.total ?? 0,
  }));

  // 4. Daily spending (Investasi excluded) for every day of the cycle (the calendar)
  const totalDays = cycleLength(start);
  const dailyTotals = new Map<string, number>();
  for (const t of cycleTransactions) {
    if (t.type !== "expense" || isInvestment(t) || !t.date) continue;
    dailyTotals.set(t.date, (dailyTotals.get(t.date) ?? 0) + Number(t.amount));
  }
  const dailyData = Array.from({ length: totalDays }, (_, i) => {
    const day = addDays(start, i);
    return {
      date: day,
      day: Number(day.slice(8, 10)),
      label: formatDateId(day, false),
      expense: dailyTotals.get(day) ?? 0,
      isPayday: i === 0,
      isToday: day === today,
      // Finished days only: today is still running and later days have not happened yet
      isComplete: day < today,
    };
  });

  // 5. Cycle trend (last 6 cycles)
  const cycleTrend = trendStarts.map((trendStart, i) => {
    const rows = (trendResList[i].data || []) as TxRow[];
    return {
      start: trendStart,
      month: cycleMonthLabel(trendStart),
      fullLabel: cycleLabel(trendStart),
      range: cycleShortRange(trendStart),
      hasData: rows.length > 0,
      selected: trendStart === start,
      ...flowTotals(rows),
    };
  });

  return {
    totalBalance,
    walletBalance,
    cashBalance,
    digitalBalance,
    investmentBalance,
    cycleIncome: flow.income,
    cycleExpense: flow.expense,
    cycleInvestment: flow.investment,
    cycleNet: flow.net,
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
      isCurrent,
      // Bounds for the prev/next buttons
      currentStart,
      earliestStart: earliestCycleStart(payday),
      totalDays,
      // Day of the cycle today is on (the whole cycle for a past one)
      dayIndex: isCurrent ? daysBetween(start, today) + 1 : totalDays,
      // Days until payday: today counts, payday itself does not
      daysLeft: isCurrent ? daysBetween(today, addDays(end, 1)) : 0,
    },
  };
}

export type DashboardData = NonNullable<Awaited<ReturnType<typeof getDashboardData>>>;
