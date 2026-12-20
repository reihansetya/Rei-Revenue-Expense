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

// Link from the Beranda calendar to the transactions list of one day ("yyyy-MM-dd")
export function dayTransactionsHref(date: string) {
  const params = new URLSearchParams({ from: date, to: date });
  return `/transactions?${params}`;
}
