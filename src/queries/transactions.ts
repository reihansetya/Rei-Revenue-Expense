import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "@/app/(dashboard)/transactions/actions";
import { FilterState } from "@/app/(dashboard)/transactions/filter-bar";
import { accountKeys } from "@/queries/accounts";
import { fetchData } from "@/lib/fetch-data";
import type { FrequentTransaction } from "@/lib/transaction-habits";
import type { LastUsedByType } from "@/lib/wallet-order";
import { TRANSACTIONS_PAGE_SIZE } from "@/lib/transactions";
import { format } from "date-fns";
import { toast } from "sonner";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface TransactionWithRelations {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  date: string;
  source: string;
  created_at: string;
  account_id: string | null;
  category_id: string | null;
  accounts: { name: string } | null;
  categories: { name: string; icon: string; color: string } | null;
}

type TransactionPages = InfiniteData<TransactionWithRelations[], number>;

// Favorites (often recorded transactions) for the add form. Own key outside ["transactions"],
// so saving one doesn't refetch and reshuffle the chips while entering several in a row.
export function useFavoriteTransactions(enabled = true) {
  return useQuery({
    queryKey: ["favorite-transactions"],
    queryFn: () => fetchData<FrequentTransaction[]>("favorites"),
    staleTime: 30 * 60 * 1000,
    enabled,
  });
}

// When each wallet was last used, per type, for ordering the add form's wallet cards.
// Kept loaded so the form opens at once. Refreshed after every saved transaction and when the
// user returns to the app (they may have used the bot); an open form keeps its own snapshot.
export function useAccountLastUsed(enabled = true) {
  return useQuery({
    queryKey: accountKeys.lastUsed,
    queryFn: () => fetchData<LastUsedByType>("account-last-used"),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: "always",
    enabled,
  });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function getDateRange(period: string, customStart?: string, customEnd?: string) {
  const now = new Date();

  if (period === "current") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { startDate: format(start, "yyyy-MM-dd"), endDate: format(end, "yyyy-MM-dd") };
  }

  if (period === "last") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { startDate: format(start, "yyyy-MM-dd"), endDate: format(end, "yyyy-MM-dd") };
  }

  if (period === "custom" && customStart && customEnd) {
    return { startDate: customStart, endDate: customEnd };
  }

  if (period.match(/^\d{4}-\d{2}$/)) {
    const [year, month] = period.split("-").map(Number);
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0);
    return { startDate: format(start, "yyyy-MM-dd"), endDate: format(end, "yyyy-MM-dd") };
  }

  return { startDate: undefined, endDate: undefined };
}

export function filtersToQueryParams(filters: FilterState) {
  const { startDate, endDate } = getDateRange(
    filters.period,
    filters.customStartDate,
    filters.customEndDate
  );
  return {
    type: filters.type,
    search: filters.search || undefined,
    startDate,
    endDate,
    categoryId: filters.categoryIds,
    accountId: filters.accountIds,
    wholeType: filters.wholeType,
  };
}

// Everything a saved, edited or deleted transaction can change on screen
function invalidateAfterTransactionChange(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: transactionKeys.all });
  queryClient.invalidateQueries({ queryKey: accountKeys.all }); // saldo akun berubah
  queryClient.invalidateQueries({ queryKey: accountKeys.lastUsed });
  queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  queryClient.invalidateQueries({ queryKey: ["bills"] }); // a bill payment's transaction
}

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const transactionKeys = {
  all: ["transactions"] as const,
  filtered: (filters: FilterState) => ["transactions", filters] as const,
  // One payday cycle, for the calendar. A plain list, not pages like the ones above.
  cycle: (start: string, end: string) => ["transactions", "cycle", start, end] as const,
};

// ─── Hooks ────────────────────────────────────────────────────────────────────

// Paged list: each page holds up to TRANSACTIONS_PAGE_SIZE rows; a full page means
// there may be more, so the list offers "Muat lebih banyak".
export function useTransactions(
  filters: FilterState,
  initialData?: TransactionWithRelations[],
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: transactionKeys.filtered(filters),
    queryFn: async ({ pageParam }) => {
      const params = filtersToQueryParams(filters);
      const data = await getTransactions(params, pageParam);
      return data as TransactionWithRelations[];
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.length === TRANSACTIONS_PAGE_SIZE
        ? allPages.length * TRANSACTIONS_PAGE_SIZE
        : undefined,
    initialData: initialData && { pages: [initialData], pageParams: [0] },
    staleTime: 60 * 1000, // 1 menit
    enabled,
  });
}

// Every transaction of one payday cycle: the calendar's amounts and the list under it both
// come from these rows. No range yet (payday still loading) = not fetched.
export function useCycleTransactions(
  range: { start: string; end: string } | undefined,
  // Loaded with the page, for this same range
  initial?: { transactions: TransactionWithRelations[]; loadedAt: number },
) {
  const { start = "", end = "" } = range ?? {};
  return useQuery({
    queryKey: transactionKeys.cycle(start, end),
    queryFn: () =>
      fetchData<TransactionWithRelations[]>("cycle-transactions", { from: start, to: end }),
    initialData: initial?.transactions,
    initialDataUpdatedAt: initial?.loadedAt,
    staleTime: 60 * 1000, // 1 menit, like the dashboard
    enabled: !!range,
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      const result = await createTransaction(formData);
      if (result?.error) {
        throw new Error(result.error);
      }
      return result;
    },
    onSuccess: () => {
      toast.success("Transaksi berhasil ditambahkan", { duration: 1500 });
      invalidateAfterTransactionChange(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal menambahkan transaksi", { closeButton: true });
    },
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, formData }: { id: string; formData: FormData }) => {
      const result = await updateTransaction(id, formData);
      if (result?.error) {
        throw new Error(result.error);
      }
      return result;
    },
    onSuccess: () => {
      toast.success("Transaksi berhasil diperbarui", { duration: 1500 });
      invalidateAfterTransactionChange(queryClient);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal memperbarui transaksi", { closeButton: true });
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const result = await deleteTransaction(id);
      if (result?.error) {
        throw new Error(result.error);
      }
      return result;
    },
    onMutate: async (id: string) => {
      // Cancel ongoing queries
      await queryClient.cancelQueries({ queryKey: transactionKeys.all });

      // Snapshot semua cached transaction queries untuk rollback
      const previousQueries = queryClient.getQueriesData<TransactionPages | TransactionWithRelations[]>({
        queryKey: transactionKeys.all,
      });

      // Optimistic update: hapus dari semua cached queries, daftar (per halaman) maupun kalender
      const without = (rows: TransactionWithRelations[]) => rows.filter((t) => t.id !== id);
      queryClient.setQueriesData<TransactionPages | TransactionWithRelations[]>(
        { queryKey: transactionKeys.all },
        (old) => {
          if (!old) return old;
          return Array.isArray(old) ? without(old) : { ...old, pages: old.pages.map(without) };
        },
      );

      return { previousQueries };
    },
    onError: (_err, _id, context) => {
      // Rollback semua queries ke state sebelumnya
      if (context?.previousQueries) {
        context.previousQueries.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
      // Refetch too: the row may really be gone (deleted in another tab or by the bot)
      queryClient.invalidateQueries({ queryKey: transactionKeys.all });
      toast.error("Gagal menghapus transaksi", { closeButton: true });
    },
    onSuccess: () => {
      toast.success("Transaksi berhasil dihapus", { duration: 1500 });
      invalidateAfterTransactionChange(queryClient); // includes bills: a bill payment reopens its period
    },
  });
}
