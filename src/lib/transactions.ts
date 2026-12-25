import { addDays, dayNameId, formatDateId } from "./cycle";

// Rows per page of the transactions list. Shared by getTransactions (server) and
// useTransactions (client), which treats a full page as "there may be more".
export const TRANSACTIONS_PAGE_SIZE = 50;

// Link from the dashboard to the transactions list filtered to one category over one
// date range, normally a payday cycle ("yyyy-MM-dd" both ends, inclusive).
// Read back by the transactions page.
export function categoryTransactionsHref(categoryId: string, range: { start: string; end: string }) {
  const params = new URLSearchParams({ category: categoryId, from: range.start, to: range.end });
  return `/transactions?${params}`;
}

// Link to the transactions calendar (phones), on one day or on the cycle that has the given
// date; neither = the running cycle. Read back by resolveCalendar.
export function calendarHref({ date, cycle }: { date?: string; cycle?: string } = {}) {
  const params = new URLSearchParams({ view: "calendar" });
  if (date) params.set("date", date);
  else if (cycle) params.set("cycle", cycle);
  return `/transactions?${params}`;
}

// Link from the Beranda calendar to the transactions list of one day ("yyyy-MM-dd"), for
// desktop, which has no transactions calendar
export function dayTransactionsHref(date: string) {
  const params = new URLSearchParams({ from: date, to: date });
  return `/transactions?${params}`;
}

/** Head of a day's card on phones: "Hari ini", "Kemarin", "Sabtu, 19 Des" (year only if not this one) */
export function dayCardLabel(date: string, today: string): string {
  if (date === today) return "Hari ini";
  if (date === addDays(today, -1)) return "Kemarin";
  return `${dayNameId(date)}, ${formatDateId(date, date.slice(0, 4) !== today.slice(0, 4))}`;
}

/** Head of the day under the calendar: "Kam, 24 Des" (year only if not this one) */
export function shortDayLabel(date: string, today: string): string {
  const withYear = date.slice(0, 4) !== today.slice(0, 4);
  return `${dayNameId(date).slice(0, 3)}, ${formatDateId(date, withYear)}`;
}

/** When a transaction was recorded, on WIB time: "22 Des, 21.55" */
export function recordedAtLabel(createdAt: string, today: string): string {
  // The column is a timestamp without time zone holding UTC: without the Z a browser would
  // read it as local time, 7 hours off
  const hasZone = /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(createdAt);
  const when = new Date(hasZone ? createdAt : `${createdAt}Z`);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(when);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(when);
  const label = formatDateId(day, day.slice(0, 4) !== today.slice(0, 4));
  return `${label}, ${time.replace(":", ".")}`;
}
