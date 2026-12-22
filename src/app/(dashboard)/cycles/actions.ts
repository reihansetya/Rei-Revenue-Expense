"use server";

import { createClient, getAuthUser } from "@/lib/supabase/server";
import { todayWIB } from "@/lib/utils";
import {
  DATA_START,
  addDays,
  cycleEnd,
  cycleLabel,
  cycleLength,
  cycleShortLabel,
  daysBetween,
  earliestCycleStart,
  getCycleRange,
  isDateString,
  isPartialCycle,
  shiftCycle,
  type DailyTargets,
} from "@/lib/cycle";
import { loadPayday } from "@/lib/payday";

type Num = number | string; // Postgres numeric may arrive as a string

/** The account's daily jajan targets, or null if never set (the client then uses defaults). */
export async function getDailyTargets(): Promise<DailyTargets | null> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("jajan_target_weekday, jajan_target_weekend")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("getDailyTargets failed:", error);
    throw new Error("Gagal memuat target jajan");
  }
  if (data?.jajan_target_weekday == null || data?.jajan_target_weekend == null) return null;
  return { weekday: Number(data.jajan_target_weekday), weekend: Number(data.jajan_target_weekend) };
}

const MAX_TARGET = 1_000_000_000;
const validTarget = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_TARGET;

export async function saveDailyTargets(
  targets: DailyTargets,
): Promise<{ success: boolean; error?: string }> {
  if (!validTarget(targets?.weekday) || !validTarget(targets?.weekend)) {
    return { success: false, error: "Target tidak valid" };
  }

  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return { success: false, error: "Sesi berakhir, silakan masuk lagi" };

  const { error } = await supabase
    .from("profiles")
    .update({ jajan_target_weekday: targets.weekday, jajan_target_weekend: targets.weekend })
    .eq("user_id", user.id);

  if (error) {
    console.error("saveDailyTargets failed:", error);
    return { success: false, error: "Gagal menyimpan target jajan" };
  }
  return { success: true };
}
type Kind = "jajan" | "tagihan" | "investasi" | "balancing";

interface CycleStatsRpc {
  history: { start: string; income: Num; expense: Num }[];
  groups: { cycle_start: string; type: "income" | "expense"; kind: Kind; name: string; total: Num; count: Num }[];
  wallets?: { cycle_start: string; type?: "income" | "expense"; name: string; total: Num; count: Num }[]; // optional until cycles.sql is re-run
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

// `date` is any day in the cycle, normally its start; omitted = the running cycle
export async function getCycleData(
  date?: string,
): Promise<{ data: CycleData } | { error: string }> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return { error: "Sesi berakhir, silakan login kembali" };

  const today = todayWIB();
  const payday = await loadPayday(supabase, user.id);
  const cycleStart = getCycleRange(isDateString(date) ? date : today, payday).start;

  const { data, error } = await supabase.rpc("get_cycle_stats", { p_start: cycleStart });
  if (error) {
    console.error("get_cycle_stats failed:", error);
    return { error: "Gagal memuat data siklus. Pastikan migrasi cycles.sql sudah dijalankan." };
  }

  return { data: buildCycleData(cycleStart, data as CycleStatsRpc, today, payday) };
}

function buildCycleData(start: string, stats: CycleStatsRpc, today: string, payday: number) {
  const end = cycleEnd(start);
  const prevStart = shiftCycle(start, -1);
  const totalDays = cycleLength(start);
  const currentStart = getCycleRange(today, payday).start;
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

  // ── Breakdowns (Balancing excluded) with change vs previous cycle ──
  const isSpend = (g: (typeof cur)[number]) => g.type === "expense" && !isBal(g);
  const isEarn = (g: (typeof cur)[number]) => g.type === "income" && !isBal(g);
  const categories = compareByName(cur.filter(isSpend), prev.filter(isSpend));
  const incomeCategories = compareByName(cur.filter(isEarn), prev.filter(isEarn));
  const wallets = stats.wallets ?? [];
  const walletsOf = (type: "income" | "expense") => {
    // rows without a type come from the older cycles.sql, which only returned expenses
    const rows = wallets.filter((w) => (w.type ?? "expense") === type);
    return compareByName(
      rows.filter((w) => w.cycle_start === start),
      rows.filter((w) => w.cycle_start === prevStart),
    );
  };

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
      // Bounds for the prev/next buttons
      currentStart,
      earliestStart: earliestCycleStart(payday),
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
    wallets: walletsOf("expense"),
    incomeCategories,
    incomeWallets: walletsOf("income"),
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
