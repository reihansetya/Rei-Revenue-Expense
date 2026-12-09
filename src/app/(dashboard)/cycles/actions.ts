"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { todayWIB } from "@/lib/utils";
import {
  DATA_START,
  addDays,
  cycleLabel,
  cycleLength,
  cycleShortLabel,
  daysBetween,
  getCycleRange,
  isPartialCycle,
  shiftCycle,
} from "@/lib/cycle";

type Num = number | string; // Postgres numeric may arrive as a string
type Kind = "jajan" | "tagihan" | "investasi" | "balancing";

interface CycleStatsRpc {
  history: { start: string; income: Num; expense: Num }[];
  groups: { cycle_start: string; type: "income" | "expense"; kind: Kind; name: string; total: Num; count: Num }[];
  wallets?: { cycle_start: string; name: string; total: Num; count: Num }[]; // optional until cycles.sql is re-run
  daily: { date: string; expense: Num; jajan: Num }[];
  active_dates: string[];
  balancing_accounts: { name: string; count: Num; income: Num; expense: Num }[];
}

const num = (v: Num | null | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export type CycleData = Awaited<ReturnType<typeof buildCycleData>>;

// Totals per name for this cycle, with % change vs the previous cycle (null = nothing last cycle)
function compareByName(cur: { name: string; total: Num }[], prev: { name: string; total: Num }[]) {
  const sumByName = (rows: typeof cur) => {
    const map = new Map<string, number>();
    for (const r of rows) map.set(r.name, (map.get(r.name) ?? 0) + num(r.total));
    return map;
  };
  const prevMap = sumByName(prev);
  return [...sumByName(cur)]
    .map(([name, total]) => {
      const prevTotal = prevMap.get(name) ?? 0;
      return { name, total, prevTotal, changePct: prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null };
    })
    .sort((a, b) => b.total - a.total);
}

export async function getCycleData(
  cycleStart: string,
): Promise<{ data: CycleData } | { error: string }> {
  if (!/^\d{4}-\d{2}-28$/.test(cycleStart)) return { error: "Siklus tidak valid" };

  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return { error: "Sesi berakhir, silakan login kembali" };

  const { data, error } = await supabase.rpc("get_cycle_stats", { p_start: cycleStart });
  if (error) {
    console.error("get_cycle_stats failed:", error);
    return { error: "Gagal memuat data siklus. Pastikan migrasi cycles.sql sudah dijalankan." };
  }

  return { data: buildCycleData(cycleStart, data as CycleStatsRpc, todayWIB()) };
}

function buildCycleData(start: string, stats: CycleStatsRpc, today: string) {
  const { end } = getCycleRange(start);
  const prevStart = shiftCycle(start, -1);
  const totalDays = cycleLength(start);
  const currentStart = getCycleRange(today).start;
  const isCurrent = start === currentStart;
  const dayIndex = isCurrent ? daysBetween(start, today) + 1 : totalDays;

  const cur = stats.groups.filter((g) => g.cycle_start === start);
  const prev = stats.groups.filter((g) => g.cycle_start === prevStart);
  const sum = (rows: typeof cur, pred: (g: (typeof cur)[number]) => boolean) =>
    rows.filter(pred).reduce((s, g) => s + num(g.total), 0);
  const count = (rows: typeof cur, pred: (g: (typeof cur)[number]) => boolean) =>
    rows.filter(pred).reduce((s, g) => s + num(g.count), 0);

  // ── Summary (Balancing excluded) ──
  const isBal = (g: (typeof cur)[number]) => g.kind === "balancing";
  const income = sum(cur, (g) => g.type === "income" && !isBal(g));
  const expense = sum(cur, (g) => g.type === "expense" && !isBal(g));
  const byKind = (kind: Kind) => sum(cur, (g) => g.type === "expense" && g.kind === kind);
  const balancingIncome = sum(cur, (g) => g.type === "income" && isBal(g));
  const balancingExpense = byKind("balancing");
  const net = income - expense;

  // ── Spending so far vs the same point in the previous cycle ──
  const daily = stats.daily.map((d) => ({ date: d.date, expense: num(d.expense), jajan: num(d.jajan) }));
  const spentUntil = (from: string, until: string) =>
    daily.filter((d) => d.date >= from && d.date <= until).reduce((s, d) => s + d.expense, 0);
  const toDate = isCurrent
    ? {
        current: spentUntil(start, today),
        previous: spentUntil(prevStart, addDays(prevStart, dayIndex - 1)),
        previousPartial: isPartialCycle(prevStart),
      }
    : null;

  // ── Breakdowns (expense, Balancing excluded) with change vs previous cycle ──
  const isSpend = (g: (typeof cur)[number]) => g.type === "expense" && !isBal(g);
  const categories = compareByName(cur.filter(isSpend), prev.filter(isSpend));
  const wallets = stats.wallets ?? [];
  const walletBreakdown = compareByName(
    wallets.filter((w) => w.cycle_start === start),
    wallets.filter((w) => w.cycle_start === prevStart),
  );

  // ── Daily chart: every day of the cycle ──
  const dailyByDate = new Map(daily.map((d) => [d.date, d]));
  const days = Array.from({ length: totalDays }, (_, i) => addDays(start, i));
  const dailyChart = days.map((date) => ({
    date,
    day: date.slice(8),
    jajan: dailyByDate.get(date)?.jajan ?? 0,
    expense: dailyByDate.get(date)?.expense ?? 0,
  }));

  // ── Recording quality ──
  // Only days that have passed and are after the first recorded transaction count as "empty"
  const activeSet = new Set(stats.active_dates);
  const countedDays = days.filter((d) => d >= DATA_START && d <= today);
  const emptyDays = countedDays.filter((d) => !activeSet.has(d)).length;
  const allExpense = expense + balancingExpense;
  const accounts = stats.balancing_accounts
    .map((a) => ({ name: a.name, count: num(a.count), net: num(a.income) - num(a.expense) }))
    .sort((a, b) => a.net - b.net); // most negative (unrecorded spending) first

  return {
    range: {
      start,
      end,
      label: cycleLabel(start),
      partial: isPartialCycle(start),
      isCurrent,
      isFuture: start > currentStart,
      dayIndex,
      totalDays,
    },
    totals: {
      income,
      expense,
      net,
      savingsRate: income > 0 ? (net / income) * 100 : null,
      jajan: byKind("jajan"),
      tagihan: byKind("tagihan"),
      investasi: byKind("investasi"),
      balancingNet: balancingIncome - balancingExpense,
    },
    toDate,
    history: stats.history.map((h) => ({
      start: h.start,
      label: cycleShortLabel(h.start),
      fullLabel: cycleLabel(h.start),
      income: num(h.income),
      expense: num(h.expense),
      selected: h.start === start,
    })),
    categories,
    wallets: walletBreakdown,
    daily: dailyChart,
    quality: {
      // Share of all spending (incl. Balancing) that was recorded manually
      score: allExpense > 0 ? (1 - balancingExpense / allExpense) * 100 : null,
      balancingExpense,
      balancingIncome,
      balancingExpenseCount: count(cur, (g) => g.type === "expense" && isBal(g)),
      balancingIncomeCount: count(cur, (g) => g.type === "income" && isBal(g)),
      accounts,
      emptyDays,
      countedDays: countedDays.length,
    },
    isEmpty: cur.length === 0,
  };
}
