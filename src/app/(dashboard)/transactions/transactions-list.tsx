"use client";

import { useEffect, useRef, useState } from "react";
import { Account, Category } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, ReceiptText } from "lucide-react";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { FilterBar, FilterState } from "./filter-bar";
import { TransactionsListSkeleton } from "./transactions-skeleton";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { toast } from "sonner";
import {
  useTransactions,
  useDeleteTransaction,
  TransactionWithRelations,
} from "@/queries/transactions";

interface MonthOption {
  key: string;
  label: string;
}

// Must match the default state in FilterBar; the server prefetches this exact filter.
const DEFAULT_FILTERS: FilterState = {
  search: "",
  type: "all",
  categoryIds: [],
  accountIds: [],
  period: "current",
};

// How long "Urungkan" stays available after deleting
const UNDO_MS = 5000;

export function TransactionsList({
  initialTransactions,
  accounts,
  categories,
  monthOptions,
}: {
  initialTransactions?: TransactionWithRelations[];
  accounts: Account[];
  categories: Category[];
  monthOptions: MonthOption[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionWithRelations | null>(null);
  const [currentFilters, setCurrentFilters] = useState<FilterState>(DEFAULT_FILTERS);

  // Server data only seeds the first page of the default filter; anything else fetches normally.
  const {
    data,
    isLoading,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useTransactions(
    currentFilters,
    currentFilters === DEFAULT_FILTERS ? initialTransactions : undefined,
  );
  const { mutate: deleteTransaction } = useDeleteTransaction();

  // Delete with undo: a deleted row is hidden at once and only sent to the server
  // after UNDO_MS, unless "Urungkan" is tapped first.
  const [pendingDeleteIds, setPendingDeleteIds] = useState<Set<string>>(
    () => new Set(),
  );
  const deleteTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const transactions = (data?.pages.flat() ?? []).filter(
    (t) => !pendingDeleteIds.has(t.id),
  );

  // Leaving the page must not drop a delete the user already made: run pending ones now
  useEffect(() => {
    const timers = deleteTimers.current;
    return () => {
      timers.forEach((timer, id) => {
        clearTimeout(timer);
        deleteTransaction(id);
      });
      timers.clear();
    };
  }, [deleteTransaction]);

  // Handle filter change
  const handleFilterChange = (filters: FilterState) => {
    setCurrentFilters(filters);
  };

  function setPending(id: string, pending: boolean) {
    setPendingDeleteIds((prev) => {
      const next = new Set(prev);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function handleDelete(id: string) {
    if (deleteTimers.current.has(id)) return;
    setPending(id, true);

    const timer = setTimeout(() => {
      deleteTimers.current.delete(id);
      // On failure the hook restores the row and shows an error
      deleteTransaction(id, { onSettled: () => setPending(id, false) });
    }, UNDO_MS);
    deleteTimers.current.set(id, timer);

    toast("Transaksi dihapus", {
      duration: UNDO_MS,
      action: {
        label: "Urungkan",
        onClick: () => {
          clearTimeout(deleteTimers.current.get(id));
          deleteTimers.current.delete(id);
          setPending(id, false);
        },
      },
    });
  }

  return (
    <div className="flex flex-col gap-4 w-full overflow-hidden">
      {/* Filter Bar */}
      <FilterBar
        accounts={accounts}
        categories={categories}
        monthOptions={monthOptions}
        onFilterChange={handleFilterChange}
        onAddClick={() => setDialogOpen(true)}
      />

      {/* Loading State */}
      {isLoading ? (
        <TransactionsListSkeleton count={5} />
      ) : (
        <div className="space-y-2">
          {transactions.map((transaction) => {
            const categoryName =
              transaction.categories?.name ||
              (transaction.type === "income" ? "Pemasukan" : "Pengeluaran");
            // Only income/expense rows go through the transaction form
            const canEdit =
              transaction.type === "income" || transaction.type === "expense";

            return (
              <Card key={transaction.id} className="overflow-hidden">
                <CardContent className="flex items-center gap-1 p-0 pr-2">
                  {/* Tapping the row opens the edit form */}
                  <button
                    type="button"
                    onClick={() => setEditingTransaction(transaction)}
                    disabled={!canEdit}
                    aria-label={`Edit transaksi ${categoryName}`}
                    className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden p-3 text-left rounded-l-lg transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:hover:bg-transparent"
                  >
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base"
                      style={{
                        backgroundColor: transaction.categories
                          ? `${transaction.categories.color}20`
                          : transaction.type === "income"
                            ? "#10B98120"
                            : "#EF444420",
                      }}
                    >
                      {transaction.categories?.icon ||
                        (transaction.type === "income" ? "💰" : "💸")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-sm truncate">{categoryName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {transaction.description || "Tidak ada catatan"}
                        {transaction.accounts && ` · ${transaction.accounts.name}`}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {format(new Date(transaction.date), "dd MMM yyyy", {
                          locale: localeId,
                        })}
                      </p>
                    </div>
                    <FormattedCurrency
                      amount={Number(transaction.amount)}
                      showSign
                      sign={transaction.type === "income" ? "+" : "-"}
                      className={`shrink-0 text-right text-sm font-semibold ${
                        transaction.type === "income"
                          ? "text-emerald-500"
                          : "text-rose-500"
                      }`}
                    />
                  </button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 text-destructive hover:text-destructive"
                    onClick={() => handleDelete(transaction.id)}
                    aria-label="Hapus transaksi"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}

          {transactions.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <ReceiptText className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Tidak ada transaksi yang cocok atau ditemukan.</p>
            </div>
          )}

          {/* Paging: a full page means there may be more */}
          {hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? "Memuat..." : "Muat lebih banyak"}
              </Button>
            </div>
          ) : (
            transactions.length > 0 && (
              <p className="text-center text-xs text-muted-foreground pt-2">
                Menampilkan semua {transactions.length} transaksi
              </p>
            )
          )}
        </div>
      )}

      <TransactionFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        accounts={accounts}
        categories={categories}
      />

      {editingTransaction && (
        <TransactionFormDialog
          key={editingTransaction.id}
          open
          onClose={() => setEditingTransaction(null)}
          accounts={accounts}
          categories={categories}
          transaction={editingTransaction}
        />
      )}
    </div>
  );
}
