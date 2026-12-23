import { addDays, daysBetween, formatDateId, getCycleRange, shiftCycle } from "./cycle";

// Daily asset totals for the Dompet chart and "Perkembangan aset". The past is worked out in
// the database (get_asset_history, catatan/migrations/asset-history.sql).

export interface AssetHistory {
  today: string;
  /** Date of the first total; null when nothing has been recorded yet */
  start: string | null;
  /** One total per day from start to today, every wallet included */
  all: number[];
  /** Same days, without Dana Teralokasi */
  free: number[];
  /** Days with a transaction or transfer */
  recordDates: string[];
  /** Wallets added later with money already in them; it counts from that day */
  addedWallets: { name: string; createdOn: string }[];
}

export type AssetRange = 1 | 3 | 6 | "all";

export const ASSET_RANGES: { key: AssetRange; label: string }[] = [
  { key: 1, label: "1 bln" },
  { key: 3, label: "3 bln" },
  { key: 6, label: "6 bln" },
  { key: "all", label: "Semua" },
];

/** With fewer days than this a line says nothing yet: a short message is shown instead. */
export const MIN_CHART_DAYS = 7;

export function hasEnoughHistory(history: AssetHistory): boolean {
  return history.all.length >= MIN_CHART_DAYS;
}

/** Same day n months earlier; the last day of that month if it is shorter (31 Mei → 28 Feb). */
export function monthsBefore(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 - n, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

/** The totals of the chosen period and the date of the first one. */
export function sliceRange(history: AssetHistory, values: number[], range: AssetRange) {
  const start = history.start ?? history.today;
  if (range === "all") return { start, values };
  const from = monthsBefore(history.today, range);
  if (from <= start) return { start, values };
  return { start: from, values: values.slice(daysBetween(start, from)) };
}

/** Change since the start of the period. No percentage when it started at or below zero. */
export function changeSince(first: number, value: number) {
  const amount = Math.round(value) - Math.round(first);
  return { amount, percent: first > 0 ? (Math.abs(amount) / first) * 100 : null };
}

/** 19.23 → "19,2%" */
export function formatPercent(percent: number): string {
  return `${percent.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** "Hari ini", "12 Sep", or "12 Sep 2025" when it is not this year. */
export function dayLabel(date: string, today: string): string {
  if (date === today) return "Hari ini";
  return formatDateId(date, date.slice(0, 4) !== today.slice(0, 4));
}

export interface AssetMonth {
  start: string;
  label: string;
  range: string;
  change: number;
  total: number;
  /** Nothing recorded and nothing changed: "Tidak ada catatan" instead of Rp 0 */
  empty: boolean;
}

/**
 * Change per payday cycle, newest first. A cycle is named after the month it ends in
 * (28 Nov – 27 Des is "Des"), as in the design.
 */
export function assetMonths(history: AssetHistory, payday: number): AssetMonth[] {
  const { start: first, today, all, recordDates } = history;
  if (!first || all.length === 0) return [];

  const months: AssetMonth[] = [];
  for (let cycle = getCycleRange(today, payday); cycle.end >= first; ) {
    const isCurrent = cycle.end >= today;
    // The first cycle starts at the first record, which is what it is compared with
    const from = cycle.start < first ? first : cycle.start;
    const to = isCurrent ? today : cycle.end;
    const total = all[daysBetween(first, to)];
    const before = all[Math.max(0, daysBetween(first, from) - 1)];
    const change = Math.round(total) - Math.round(before);
    const sameYear = cycle.end.slice(0, 4) === today.slice(0, 4);

    months.push({
      start: cycle.start,
      label: formatDateId(cycle.end, !sameYear).replace(/^\d+ /, ""),
      range: `${formatDateId(from, false)} – ${isCurrent ? "hari ini" : formatDateId(to, false)}`,
      change,
      total,
      empty: change === 0 && !recordDates.some((date) => date >= from && date <= to),
    });
    cycle = { start: shiftCycle(cycle.start, -1), end: addDays(cycle.start, -1) };
  }
  return months;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const joinNames = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} dan ${names.at(-1)}`;

/** Why the total went up when a wallet was added, or null when there are none. */
export function addedWalletsNote(history: AssetHistory): string | null {
  // Grouped by the month they were added: "A dan B baru dicatat Desember, C baru dicatat Mei"
  const byMonth = new Map<string, string[]>();
  for (const { name, createdOn } of history.addedWallets) {
    const year = createdOn.slice(0, 4);
    const month = MONTH_NAMES[Number(createdOn.slice(5, 7)) - 1];
    const label = year === history.today.slice(0, 4) ? month : `${month} ${year}`;
    byMonth.set(label, [...(byMonth.get(label) ?? []), name]);
  }
  if (byMonth.size === 0) return null;
  const parts = [...byMonth].map(([month, names]) => `${joinNames(names)} baru dicatat ${month}`);
  return `${parts.join(", ")}. Saldonya dihitung sejak itu, jadi kenaikan bulan itu tidak semuanya uang baru.`;
}
