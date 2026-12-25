import {
  DATA_START,
  addDays,
  cycleLength,
  earliestCycleStart,
  flowKind,
  getCycleRange,
  isRealDate,
  type FlowKind,
} from "./cycle";

// The transactions calendar on phones: one payday cycle, one tab at a time. Pure functions on
// the cycle's transactions, so the cells and the list under them always agree.

/** What the calendar needs of a transaction */
export interface CalendarRow {
  type: string;
  amount: number | string; // Postgres numeric may arrive as a string
  date: string;
  categories: { name: string } | null;
}

export const rowKind = (row: CalendarRow) => flowKind(row.type, row.categories?.name);

/**
 * Cycle on screen and selected day, from the URL (?date=, or ?cycle= with any date in the cycle).
 * Dates that don't exist, haven't happened or lie before the first cycle are ignored.
 */
export function resolveCalendar(
  { date, cycle }: { date?: string | null; cycle?: string | null },
  today: string,
  payday: number,
) {
  const earliestStart = earliestCycleStart(payday);
  const currentStart = getCycleRange(today, payday).start;
  const usable = (value: unknown): value is string =>
    isRealDate(value) && value >= earliestStart && value <= today;

  const chosen = usable(date) ? date : null;
  const { start, end } = getCycleRange(chosen ?? (usable(cycle) ? cycle : today), payday);
  const isCurrent = start === currentStart;
  return {
    start,
    end,
    isCurrent,
    currentStart,
    // No date given: today in the running cycle, nothing in another one
    selected: chosen ?? (isCurrent ? today : null),
    canPrev: start > earliestStart,
    canNext: start < currentStart,
  };
}

/** 0 = nothing that day, 1 (little) to 4 (a lot) */
export type DayLevel = 0 | 1 | 2 | 3 | 4;

/**
 * Four groups by rank among the days that have an amount, not by size: one big bill then takes
 * one place at the top instead of making every other day look pale. Equal amounts share a level.
 */
export function dayLevels(amounts: number[]): DayLevel[] {
  const filled = amounts.filter((amount) => amount > 0);
  return amounts.map((amount) => {
    if (amount <= 0) return 0;
    const rank = filled.filter((other) => other < amount).length + 1;
    return Math.ceil((4 * rank) / filled.length) as DayLevel;
  });
}

export interface CalendarDay {
  date: string;
  status: "past" | "today" | "future";
  amount: number;
  level: DayLevel;
}

export function buildCalendar(rows: CalendarRow[], start: string, today: string, tab: FlowKind) {
  // Totals cover the whole cycle, like Arus kas on Beranda
  const totals = { expense: 0, income: 0, investment: 0 };
  const perDay = new Map<string, number>();
  for (const row of rows) {
    const kind = rowKind(row);
    if (!kind) continue;
    totals[kind] += Number(row.amount);
    if (kind === tab) perDay.set(row.date, (perDay.get(row.date) ?? 0) + Number(row.amount));
  }

  const dates = Array.from({ length: cycleLength(start) }, (_, i) => addDays(start, i));
  // Days ahead show no amount, like the Beranda calendar, and don't weigh on the colors
  const amounts = dates.map((date) => (date <= today ? (perDay.get(date) ?? 0) : 0));
  const levels = dayLevels(amounts);
  const days: CalendarDay[] = dates.map((date, i) => ({
    date,
    status: date < today ? "past" : date === today ? "today" : "future",
    amount: amounts[i],
    level: levels[i],
  }));

  return {
    totals,
    days,
    filledDays: days.filter((day) => day.level > 0).length,
    // Today can still be filled in, and nothing was recorded before DATA_START
    emptyDays: days.filter((d) => d.status === "past" && d.date >= DATA_START && d.level === 0)
      .length,
  };
}
