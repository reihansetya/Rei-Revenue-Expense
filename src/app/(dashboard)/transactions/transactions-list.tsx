"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Account, Category } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2, ReceiptText } from "lucide-react";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { TransactionFormDialog } from "./transaction-form-dialog";
import { useQuickAdd } from "@/components/layout/quick-add-button";
import { FilterBar, FilterState } from "./filter-bar";
import { MobileToolbar, ToolbarActions } from "./mobile-toolbar";
import { ActiveFilterChips } from "./active-filter-chips";
import { FilterSheet } from "./filter-sheet";
import { TransactionDayCard, type DayGroup } from "./transaction-day-card";
import { TransactionCalendar, type InitialCalendar } from "./transaction-calendar";
import { TransactionDetailSheet } from "./transaction-detail-sheet";
import { DeleteTransactionDialog } from "./delete-transaction-dialog";
import { DayCardsSkeleton, TransactionsListSkeleton } from "./transactions-skeleton";
import { useIsDesktop } from "@/hooks/use-media-query";
import { EMPTY_SELECTION, applySelection, filterChips, removeChip } from "@/lib/transaction-filter";
import { format, parseISO, subDays } from "date-fns";
import { todayWIB } from "@/lib/utils";
import { id as localeId } from "date-fns/locale";
import { toast } from "sonner";
import {
  useTransactions,
  useDeleteTransaction,
  filtersToQueryParams,
  TransactionWithRelations,
} from "@/queries/transactions";
import { exportTransactions } from "./actions";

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

// The list is already sorted by date (newest first), so a day's rows are adjacent
function groupByDate(transactions: TransactionWithRelations[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const t of transactions) {
    let group = groups[groups.length - 1];
    if (!group || group.date !== t.date) {
      group = { date: t.date, items: [], income: 0, expense: 0 };
      groups.push(group);
    }
    group.items.push(t);
    if (t.type === "income") group.income += Number(t.amount);
    else if (t.type === "expense") group.expense += Number(t.amount);
  }
  return groups;
}

// "Hari ini" / "Kemarin" on WIB time, otherwise e.g. "Selasa, 8 Des 2026"
function dayLabel(date: string) {
  const today = todayWIB();
  if (date === today) return "Hari ini";
  if (date === format(subDays(parseISO(today), 1), "yyyy-MM-dd")) return "Kemarin";
  return format(parseISO(date), "EEEE, d MMM yyyy", { locale: localeId });
}

function TransactionRow({
  transaction,
  onEdit,
  onDelete,
}: {
  transaction: TransactionWithRelations;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const categoryName =
    transaction.categories?.name ||
    (transaction.type === "income" ? "Pemasukan" : "Pengeluaran");
  // Only income/expense rows go through the transaction form
  const canEdit = transaction.type === "income" || transaction.type === "expense";

  return (
    <Card className="overflow-hidden">
      <CardContent className="flex items-center gap-1 p-0 pr-2">
        {/* Tapping the row opens the edit form */}
        <button
          type="button"
          onClick={onEdit}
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
          </div>
          <FormattedCurrency
            amount={Number(transaction.amount)}
            showSign
            sign={transaction.type === "income" ? "+" : "-"}
            className={`shrink-0 text-right text-sm font-semibold ${
              transaction.type === "income" ? "text-emerald-500" : "text-rose-500"
            }`}
          />
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0 text-destructive hover:text-destructive"
          onClick={onDelete}
          aria-label="Hapus transaksi"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

export function TransactionsList({
  initialTransactions,
  accounts,
  categories,
  monthOptions,
  initialFilters,
  initialCalendar,
}: {
  initialTransactions?: TransactionWithRelations[];
  accounts: Account[];
  categories: Category[];
  monthOptions: MonthOption[];
  // Set when opened from a dashboard category link; otherwise DEFAULT_FILTERS
  initialFilters?: FilterState;
  // Set when opened on the calendar
  initialCalendar?: InitialCalendar;
}) {
  // Phones only: ?view=calendar shows the calendar in place of the list. This component stays,
  // so the list has its filters back afterwards and both share the sheets and dialogs below.
  const wantsCalendar = useSearchParams().get("view") === "calendar";
  const calendar = !useIsDesktop() && wantsCalendar;

  // Adding goes through the shared quick-add drawer (drafts, wallet order, N shortcut)
  const quickAdd = useQuickAdd();
  const [exporting, setExporting] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionWithRelations | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [currentFilters, setCurrentFilters] = useState<FilterState>(
    initialFilters ?? DEFAULT_FILTERS,
  );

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
    !calendar,
  );
  const { mutate: deleteTransaction } = useDeleteTransaction();
  const transactions = data?.pages.flat() ?? [];
  const groups = groupByDate(transactions);

  // Phones: the tapped row's detail sheet and the filter panel. The transactions stay set
  // while their sheet or dialog closes, so it can animate out.
  const [detail, setDetail] = useState<TransactionWithRelations | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [deleting, setDeleting] = useState<TransactionWithRelations | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // The phone toolbar and the desktop bar are both in the page (CSS shows one) and each keeps
  // some state of its own: a change in one remounts the other, so rotating a tablet never
  // shows old filters.
  const [toolbarKey, setToolbarKey] = useState(0);
  const [filterBarKey, setFilterBarKey] = useState(0);

  // Desktop filter bar
  const handleFilterChange = (filters: FilterState) => {
    setCurrentFilters(filters);
    setToolbarKey((key) => key + 1);
  };

  // Phone toolbar, chips and filter panel. An updater, because a delayed search must not
  // bring back filters changed in the meantime.
  const updateFilters = (update: (prev: FilterState) => FilterState) => {
    setCurrentFilters(update);
    setFilterBarKey((key) => key + 1);
  };

  const chips = filterChips(currentFilters, categories, accounts);

  function openEdit(transaction: TransactionWithRelations) {
    setEditingTransaction(transaction);
    setEditOpen(true);
  }

  function openDetail(transaction: TransactionWithRelations) {
    setDetail(transaction);
    setDetailOpen(true);
  }

  function askDelete(transaction: TransactionWithRelations) {
    setDeleting(transaction);
    setDeleteOpen(true);
  }

  // The hook removes the row at once, and restores it with an error if the delete fails
  function confirmDelete(id: string) {
    setDeleteOpen(false);
    setDetailOpen(false);
    deleteTransaction(id);
  }

  // Every row matching the current filters (not just the loaded pages), as a CSV download
  async function handleExport() {
    setExporting(true);
    try {
      const params = filtersToQueryParams(currentFilters);
      const result = await exportTransactions(params);
      if (!result.success || result.csv === undefined) {
        toast.error(result.error ?? "Gagal mengekspor transaksi");
        return;
      }
      if (!result.count) {
        toast("Tidak ada transaksi untuk diekspor");
        return;
      }

      const range =
        params.startDate && params.endDate ? `${params.startDate}_${params.endDate}` : "semua";
      const url = URL.createObjectURL(new Blob([result.csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `transaksi_${range}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Give the browser a moment to start the download before freeing the file
      setTimeout(() => URL.revokeObjectURL(url), 10_000);

      toast.success(`${result.count} transaksi diekspor`);
    } catch {
      toast.error("Gagal mengekspor transaksi");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full overflow-hidden">
      {calendar ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight max-[359px]:text-xl">Transaksi</h1>
            <ToolbarActions calendar onAddClick={quickAdd.open} />
          </div>
          <TransactionCalendar
            initial={initialCalendar}
            categories={categories}
            onOpen={openDetail}
            onDelete={askDelete}
          />
        </div>
      ) : (
        <>
          {/* Phones */}
          <div className="flex flex-col gap-3 md:hidden">
            <MobileToolbar
              key={toolbarKey}
              filters={currentFilters}
              monthOptions={monthOptions}
              activeCount={chips.length}
              onSearch={(search) => updateFilters((prev) => ({ ...prev, search }))}
              onPeriod={(period) => updateFilters((prev) => ({ ...prev, ...period }))}
              onFilterClick={() => setFilterOpen(true)}
              onAddClick={quickAdd.open}
              onExportClick={handleExport}
              exporting={exporting}
            />
            <ActiveFilterChips
              chips={chips}
              accounts={accounts}
              onRemove={(chip) => updateFilters((prev) => removeChip(prev, chip, categories))}
              onReset={() => updateFilters((prev) => applySelection(prev, EMPTY_SELECTION))}
            />
          </div>

          {/* Desktop */}
          <div className="hidden md:block">
            <FilterBar
              key={filterBarKey}
              accounts={accounts}
              categories={categories}
              monthOptions={monthOptions}
              initialFilters={currentFilters}
              onFilterChange={handleFilterChange}
              onAddClick={quickAdd.open}
              onExportClick={handleExport}
              exporting={exporting}
            />
          </div>

          {/* Loading State */}
          {isLoading ? (
            <>
              <DayCardsSkeleton className="md:hidden" />
              <div className="hidden md:block">
                <TransactionsListSkeleton count={5} />
              </div>
            </>
          ) : (
            <div className="space-y-2">
              {/* Phones: one card per day */}
              <div className="flex flex-col gap-3 md:hidden">
                {groups.map((group, i) => (
                  <TransactionDayCard
                    key={group.date}
                    group={group}
                    complete={!hasNextPage || i < groups.length - 1}
                    onOpen={openDetail}
                    onDelete={askDelete}
                  />
                ))}
              </div>

              {groups.map((group) => (
                <section key={group.date} className="space-y-2 max-md:hidden">
                  {/* Day header: label + that day's totals (only the loaded rows) */}
                  <div className="flex items-center justify-between gap-2 px-1 pt-2">
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      {dayLabel(group.date)}
                    </h3>
                    <div className="flex items-center gap-2 text-xs font-medium">
                      {group.expense > 0 && (
                        <FormattedCurrency
                          amount={group.expense}
                          showSign
                          sign="-"
                          className="text-rose-500"
                        />
                      )}
                      {group.income > 0 && (
                        <FormattedCurrency
                          amount={group.income}
                          showSign
                          sign="+"
                          className="text-emerald-500"
                        />
                      )}
                    </div>
                  </div>

                  {group.items.map((transaction) => (
                    <TransactionRow
                      key={transaction.id}
                      transaction={transaction}
                      onEdit={() => openEdit(transaction)}
                      onDelete={() => askDelete(transaction)}
                    />
                  ))}
                </section>
              ))}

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
        </>
      )}

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        filters={currentFilters}
        categories={categories}
        accounts={accounts}
        onApply={(selection) => updateFilters((prev) => applySelection(prev, selection))}
      />

      <TransactionDetailSheet
        transaction={detail}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        accounts={accounts}
        onEdit={() => {
          setDetailOpen(false);
          if (detail) openEdit(detail);
        }}
        onDelete={() => detail && askDelete(detail)}
      />

      <DeleteTransactionDialog
        transaction={deleting}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={confirmDelete}
      />

      {/* Stays mounted with the last edited row so the drawer can animate out */}
      {editingTransaction && (
        <TransactionFormDialog
          open={editOpen}
          onClose={() => setEditOpen(false)}
          accounts={accounts}
          categories={categories}
          transaction={editingTransaction}
        />
      )}
    </div>
  );
}
