import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { todayWIB } from "@/lib/utils";
import { isDateString } from "@/lib/cycle";
import { loadPayday } from "@/lib/payday";
import { loadTransactionsBetween } from "@/lib/read-data";
import { createClient, getAuthUser } from "@/lib/supabase/server";
import { resolveCalendar } from "@/lib/transaction-calendar";
import { getAvailableMonths, getTransactions } from "./actions";
import { getAccounts } from "../accounts/actions";
import { getCategories } from "../categories/actions";
import type { InitialCalendar } from "./transaction-calendar";
import { TransactionsList } from "./transactions-list";
import type { FilterState } from "./filter-bar";

// ?month=yyyy-MM as the filter bar's period value ("current"/"last" for those two months)
function monthToPeriod(month: string | undefined, now: Date) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return "current";
  if (month === format(now, "yyyy-MM")) return "current";
  if (month === format(subMonths(now, 1), "yyyy-MM")) return "last";
  return month;
}

// The cycle the calendar opens on. Left out when it can't be loaded: the calendar then tries
// again itself, and shows the error if that fails too.
async function loadCalendar(params: {
  date?: string;
  cycle?: string;
}): Promise<InitialCalendar | undefined> {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return undefined;
  try {
    const payday = await loadPayday(supabase, user.id);
    const { start, end } = resolveCalendar(params, todayWIB(), payday);
    const transactions = await loadTransactionsBetween(supabase, user.id, start, end);
    return { payday, start, transactions, loadedAt: Date.now() };
  } catch {
    return undefined; // already logged
  }
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    month?: string;
    from?: string;
    to?: string;
    view?: string;
    date?: string;
    cycle?: string;
  }>;
}) {
  // Fetch data statis (accounts, categories, monthOptions) di server
  // Transactions di-fetch client-side via TanStack Query untuk caching
  // Initial list for the default filter (current month) is fetched here too,
  // so the client does not wait for hydration + a second server round trip.
  // Must match the browser's "current month" filter, which is on WIB time
  const now = new Date(todayWIB());
  const { category, month, from, to, view, date, cycle } = await searchParams;
  // ?from=&to= (a payday cycle from the dashboard) wins over ?month=
  const range = isDateString(from) && isDateString(to) && from <= to ? { from, to } : null;
  // Opened from a dashboard link (a category, or a day of the Beranda calendar):
  // the list fetches that filter itself
  const fromLink = !!category || !!range;
  // Phones; the list then fetches itself once it is shown
  const calendar = view === "calendar";

  const [accounts, categories, monthOptions, initialTransactions, initialCalendar] = await Promise.all([
    getAccounts(),
    getCategories(),
    getAvailableMonths(),
    fromLink || calendar
      ? undefined
      : getTransactions({
          startDate: format(startOfMonth(now), "yyyy-MM-dd"),
          endDate: format(endOfMonth(now), "yyyy-MM-dd"),
        }),
    calendar ? loadCalendar({ date, cycle }) : undefined,
  ]);

  // Only the user's own categories are accepted from the URL
  const validCategory = category && categories.some((c) => c.id === category) ? category : null;
  const initialFilters: FilterState | undefined =
    validCategory || range
      ? {
          search: "",
          type: "all",
          categoryIds: validCategory ? [validCategory] : [],
          accountIds: [],
          ...(range
            ? { period: "custom", customStartDate: range.from, customEndDate: range.to }
            : { period: monthToPeriod(month, now) }),
        }
      : undefined;

  return (
    <div className="flex flex-col gap-4 w-full overflow-x-hidden">
      {/* Phones: the title is part of the list's own toolbar */}
      <div className="flex items-center justify-between max-md:hidden">
        <h1 className="text-2xl font-bold tracking-tight">Transaksi</h1>
      </div>
      <TransactionsList
        // Remount when the link filter changes (e.g. back to plain /transactions from the nav),
        // since the list keeps its filters in state. Not view, date and cycle: those change in
        // place, and a save re-renders this page with them, which would drop the filters.
        key={`${category ?? ""}:${month ?? ""}:${from ?? ""}:${to ?? ""}`}
        accounts={accounts}
        categories={categories}
        monthOptions={monthOptions}
        initialTransactions={initialTransactions}
        initialFilters={initialFilters}
        initialCalendar={initialCalendar}
      />
    </div>
  );
}
