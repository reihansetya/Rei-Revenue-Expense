// Payday cycle helpers. A cycle runs from payday to the day before the next payday (inclusive).
// Payday is set per user (profiles.payday); a cycle start carries it as its day of the month.
// Everything works on plain "YYYY-MM-DD" strings on the WIB calendar, never on UTC timestamps.

export const DEFAULT_PAYDAY = 28;
export const MAX_PAYDAY = 28; // every month has a 28th, so cycle starts never need clamping
export const DATA_START = "2026-03-14"; // first recorded transaction
// Default daily jajan targets; the user can override them on the /cycles page (stored on the profile)
export const DEFAULT_DAILY_TARGETS = { weekday: 100_000, weekend: 100_000 };
export type DailyTargets = typeof DEFAULT_DAILY_TARGETS;

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const pad = (n: number) => String(n).padStart(2, "0");
const parse = (dateStr: string) => dateStr.split("-").map(Number) as [number, number, number];
const toUTC = (dateStr: string) => {
  const [y, m, d] = parse(dateStr);
  return Date.UTC(y, m - 1, d);
};
const fromUTC = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// Month shift on (year, month) without touching the day
function ymShift(y: number, m: number, n: number): [number, number] {
  const total = y * 12 + (m - 1) + n;
  return [Math.floor(total / 12), (total % 12) + 1];
}

export function addDays(dateStr: string, n: number): string {
  return fromUTC(toUTC(dateStr) + n * 86_400_000);
}

/** Saturday or Sunday (calendar date, timezone-independent). */
export function isWeekend(dateStr: string): boolean {
  const dow = new Date(toUTC(dateStr)).getUTCDay();
  return dow === 0 || dow === 6;
}

const DAYS_ID = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

/** Day of the week with Monday first: 0 = Senin ... 6 = Minggu. */
export function weekdayMondayFirst(dateStr: string): number {
  return (new Date(toUTC(dateStr)).getUTCDay() + 6) % 7;
}

export function dayNameId(dateStr: string): string {
  return DAYS_ID[new Date(toUTC(dateStr)).getUTCDay()];
}

export function targetFor(dateStr: string, targets: DailyTargets): number {
  return isWeekend(dateStr) ? targets.weekend : targets.weekday;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
}

export function isValidPayday(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_PAYDAY;
}

/** Cycle that contains the given date, for a user paid on day `payday` of the month. */
export function getCycleRange(dateStr: string, payday: number): { start: string; end: string } {
  const [y, m, d] = parse(dateStr);
  const [sy, sm] = d >= payday ? [y, m] : ymShift(y, m, -1);
  const start = `${sy}-${pad(sm)}-${pad(payday)}`;
  return { start, end: cycleEnd(start) };
}

/** Last day of the cycle: the day before the next payday. */
export function cycleEnd(start: string): string {
  return addDays(shiftCycle(start, 1), -1);
}

/** Start of the cycle containing the first recorded transaction. */
export function earliestCycleStart(payday: number): string {
  return getCycleRange(DATA_START, payday).start;
}

/** "tanggal 28 sampai 27 bulan berikutnya", for help texts. */
export function paydayRangeText(payday: number): string {
  return payday === 1
    ? "tanggal 1 sampai akhir bulan"
    : `tanggal ${payday} sampai ${payday - 1} bulan berikutnya`;
}

/** Start of the cycle n cycles away from the given cycle start. */
export function shiftCycle(start: string, n: number): string {
  const [y, m, d] = parse(start);
  const [ny, nm] = ymShift(y, m, n);
  return `${ny}-${pad(nm)}-${pad(d)}`;
}

export function cycleLength(start: string): number {
  return daysBetween(start, cycleEnd(start)) + 1;
}

/** What the cycle on screen looks like today. The date is any day in it. */
export function describeCycle(date: string, today: string, payday: number) {
  const { start, end } = getCycleRange(date, payday);
  const currentStart = getCycleRange(today, payday).start;
  const isCurrent = start === currentStart;
  const totalDays = cycleLength(start);
  return {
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
  };
}

export function isPartialCycle(start: string): boolean {
  return start < DATA_START;
}

export function formatDateId(dateStr: string, withYear = true): string {
  const [y, m, d] = parse(dateStr);
  return `${d} ${MONTHS_ID[m - 1]}${withYear ? ` ${y}` : ""}`;
}

export function cycleLabel(start: string): string {
  return `${formatDateId(start)} – ${formatDateId(cycleEnd(start))}`;
}

/** Label without years, e.g. "28 Nov – 27 Des", for small spaces and bot messages. */
export function cycleShortRange(start: string): string {
  return `${formatDateId(start, false)} – ${formatDateId(cycleEnd(start), false)}`;
}

/** A plain "YYYY-MM-DD" string (shape only), e.g. a date read from a URL or a client. */
export function isDateString(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** A date that exists: "2026-02-31" has the right shape but is not one. */
export function isRealDate(value: unknown): value is string {
  return isDateString(value) && addDays(value, 0) === value;
}

/** Month of the cycle start, e.g. "Nov" for the cycle starting 28 Nov 2026. */
export function cycleMonthLabel(start: string): string {
  return MONTHS_ID[parse(start)[1] - 1];
}

export type CategoryKind = "investasi" | "balancing" | "tagihan" | "jajan";

/** Same rule as get_cycle_stats (cycles.sql): the kind follows the category name. */
export function categoryKind(name: string | null | undefined): CategoryKind {
  const key = (name ?? "").trim().toLowerCase();
  return key === "investasi" || key === "balancing" || key === "tagihan" ? key : "jajan";
}

export type FlowKind = "expense" | "income" | "investment";

/**
 * Where a transaction counts, on Beranda and in the transactions calendar alike:
 * Investasi is kept apart from spending, Balancing counts like any other category.
 */
export function flowKind(type: string, categoryName: string | null | undefined): FlowKind | null {
  if (type === "income") return "income";
  if (type !== "expense") return null;
  return categoryKind(categoryName) === "investasi" ? "investment" : "expense";
}

/** Short label for chart axes, e.g. "Nov 26" for the cycle starting 28 Nov 2026. */
export function cycleShortLabel(start: string): string {
  const [y, m] = parse(start);
  return `${MONTHS_ID[m - 1]} ${String(y).slice(2)}`;
}
