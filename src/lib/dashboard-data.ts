import type { SupabaseClient } from "@supabase/supabase-js";
import {
  addDays,
  categoryKind,
  cycleEnd,
  cycleLabel,
  cycleMonthLabel,
  cycleShortRange,
  DEFAULT_PAYDAY,
  describeCycle,
  formatDateId,
  isDateString,
  isValidPayday,
  shiftCycle,
} from "@/lib/cycle";
import { todayWIB } from "@/lib/utils";

type Num = number | string; // Postgres numeric may arrive as a string

/** Result of get_dashboard_data (catatan/migrations/dashboard-data.sql) */
export interface DashboardRpc {
  payday: number | null;
  /** Total per day, type and category (null = uncategorised) */
  daily: { date: string; type: string; category_id: string | null; amount: Num }[];
  categories: {
    id: string;
    name: string;
    type: string;
    icon: string;
    color: string;
    budget: Num | null;
  }[];
  recent: {
    id: string;
    type: string;
    amount: number;
    description: string | null;
    date: string;
    categories: { name: string; icon: string; color: string } | null;
    accounts: { name: string } | null;
  }[];
}

/**
 * The dashboard covers one payday cycle, like the Siklus page and the budgets.
 * `date` is any day in that cycle, normally its start; omitted = the running cycle.
 */
export async function loadDashboardData(supabase: SupabaseClient, date?: string) {
  // WIB calendar: the server runs in UTC
  const today = todayWIB();
  const day = isDateString(date) ? date : today;
  const { data, error } = await supabase.rpc("get_dashboard_data", { p_today: today, p_date: day });
  if (error) {
    console.error("get_dashboard_data failed (run dashboard-data.sql?):", error);
    throw new Error("Gagal memuat data");
  }
  return buildDashboardData(data as DashboardRpc, day, today);
}

export function buildDashboardData(raw: DashboardRpc, date: string, today: string) {
  const payday = isValidPayday(raw.payday) ? raw.payday : DEFAULT_PAYDAY;
  const cycle = describeCycle(date, today, payday);
  const { start, end, currentStart, totalDays } = cycle;

  const categories = new Map(raw.categories.map((c) => [c.id, c]));
  const categoryOf = (row: DashboardRpc["daily"][number]) =>
    row.category_id ? categories.get(row.category_id) : undefined;
  const isInvestment = (row: DashboardRpc["daily"][number]) =>
    row.type === "expense" && categoryKind(categoryOf(row)?.name) === "investasi";
  const rowsBetween = (from: string, to: string) =>
    raw.daily.filter((row) => row.date >= from && row.date <= to);

  // Shared definitions for every Beranda section:
  // income = all income (Balancing included); expense = expenses except Investasi (Balancing included);
  // investment = expenses in the Investasi category, shown separately.
  function flowTotals(rows: DashboardRpc["daily"]) {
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

  // 1. Cycle totals
  const cycleRows = rowsBetween(start, end);
  const flow = flowTotals(cycleRows);

  // 2. Spending per category, keyed by id (null id = uncategorised, shown as "Lainnya").
  // The id lets the dashboard link a category to its filtered transactions.
  // Investasi is kept in the map (budgets may use it) but left out of the spending list.
  const categoryMap = new Map<
    string | null,
    { id: string | null; name: string; icon: string; total: number; isInvestment: boolean }
  >();
  // 3. Daily spending (Investasi excluded) for the calendar
  const dailyTotals = new Map<string, number>();
  for (const row of cycleRows) {
    if (row.type !== "expense") continue;
    const amount = Number(row.amount);
    const investment = isInvestment(row);
    const spending = categoryMap.get(row.category_id);
    if (spending) {
      spending.total += amount;
    } else {
      const category = categoryOf(row);
      categoryMap.set(row.category_id, {
        id: row.category_id,
        name: category?.name || "Lainnya",
        icon: category?.icon || "📦",
        total: amount,
        isInvestment: investment,
      });
    }
    if (!investment) dailyTotals.set(row.date, (dailyTotals.get(row.date) ?? 0) + amount);
  }

  const spendingByCategory = [...categoryMap.values()]
    .filter((c) => !c.isInvestment)
    .sort((a, b) => b.total - a.total)
    .map(({ id, name, icon, total }) => ({ id, name, icon, total }));

  // Budget progress covers every budgeted category (already ordered by name)
  const budgetProgress = raw.categories
    .filter((c) => c.type === "expense" && Number(c.budget) > 0)
    .map((c) => ({
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      budget: Number(c.budget),
      total: categoryMap.get(c.id)?.total ?? 0,
    }));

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

  // 4. Trend: always the last 6 cycles up to the running one (not from the selected cycle)
  const cycleTrend = Array.from({ length: 6 }, (_, i) => {
    const trendStart = shiftCycle(currentStart, i - 5);
    const rows = rowsBetween(trendStart, cycleEnd(trendStart));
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
    cycleIncome: flow.income,
    cycleExpense: flow.expense,
    cycleInvestment: flow.investment,
    cycleNet: flow.net,
    spendingByCategory,
    budgetProgress,
    dailyData,
    cycleTrend,
    recentTransactions: raw.recent,
    cycle,
  };
}

export type DashboardData = ReturnType<typeof buildDashboardData>;
