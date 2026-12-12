// Rows per page of the transactions list. Shared by getTransactions (server) and
// useTransactions (client), which treats a full page as "there may be more".
export const TRANSACTIONS_PAGE_SIZE = 50;

// Link from the dashboard to the transactions list filtered to one category in one
// month (month as "yyyy-MM"). Read back by the transactions page.
export function categoryTransactionsHref(categoryId: string, month: string) {
  const params = new URLSearchParams({ category: categoryId, month });
  return `/transactions?${params}`;
}
