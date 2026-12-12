"use client";

import { useState } from "react";
import { Bill } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { CalendarClock, Pencil, Plus, SkipForward, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn, todayWIB } from "@/lib/utils";
import { daysUntil, dueLabel, formatDueDate, intervalLabel, unpaidUntil } from "@/lib/bills";
import { useBills, useCreateBill, useUpdateBill, useDeleteBill, usePayBill } from "@/queries/bills";
import { useAccounts } from "@/queries/accounts";
import { useCategories } from "@/queries/categories";
import { BillFormDialog } from "./bill-form-dialog";
import { PayBillDialog } from "./pay-bill-dialog";
import {
  StackedCard,
  StackedCardBadge,
  StackedCardIcon,
  StackedCardList,
  stackedActionClass,
} from "@/components/ui/stacked-card";

function monthEnd(today: string) {
  const [year, month] = today.split("-").map(Number);
  return `${today.slice(0, 7)}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`;
}

const FALLBACK_COLOR = "#64748B";

type BillStatus = "overdue" | "due" | "later" | "paid";

// overdue: past due · due: still to pay this month · later: next due after this month,
// nothing paid this month · paid: paid this month and the next due is after this month
function billStatus(bill: Bill, today: string, endOfMonth: string): BillStatus {
  if (bill.next_due_date < today) return "overdue";
  if (bill.next_due_date <= endOfMonth) return "due";
  return (bill.bill_payments ?? []).length > 0 ? "paid" : "later";
}

// List order: what needs paying first, settled ones at the bottom
const STATUS_ORDER: Record<BillStatus, number> = { overdue: 0, due: 1, later: 2, paid: 3 };

export function BillsList({ initialBills }: { initialBills: Bill[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [payingBill, setPayingBill] = useState<Bill | null>(null);
  // One card open at a time; tapping it again folds it back into the stack
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: bills = initialBills } = useBills(initialBills);
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();
  const createMutation = useCreateBill();
  const updateMutation = useUpdateBill();
  const deleteMutation = useDeleteBill();
  const payMutation = usePayBill();

  const today = todayWIB();
  const endOfMonth = monthEnd(today);
  const unpaidThisMonth = bills.reduce((sum, b) => sum + unpaidUntil(b, endOfMonth), 0);
  const paidThisMonth = bills.reduce(
    (sum, b) =>
      sum + (b.bill_payments ?? []).reduce((s, p) => s + Number(p.transactions?.amount ?? 0), 0),
    0,
  );
  const totalThisMonth = unpaidThisMonth + paidThisMonth;
  const paidPercent = totalThisMonth > 0 ? Math.round((paidThisMonth / totalThisMonth) * 100) : 0;

  const sortedBills = bills
    .map((bill) => ({ bill, status: billStatus(bill, today, endOfMonth) }))
    // Array.sort is stable, so each group keeps the server's next_due_date order
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);

  // Errors are toasted by the mutation hooks; the dialog just stays open
  async function handleCreate(formData: FormData) {
    await createMutation.mutateAsync(formData).then(() => setFormOpen(false), () => {});
  }

  async function handleUpdate(formData: FormData) {
    if (!editingBill) return;
    await updateMutation
      .mutateAsync({ id: editingBill.id, formData })
      .then(() => setEditingBill(null), () => {});
  }

  function handleSkip(bill: Bill) {
    toast(`Lewati periode ${formatDueDate(bill.next_due_date)}?`, {
      description: "Tandai sudah beres tanpa mencatat transaksi.",
      action: {
        label: "Lewati",
        onClick: () => payMutation.mutate({ id: bill.id, dueDate: bill.next_due_date, skip: true }),
      },
      cancel: { label: "Batal", onClick: () => {} },
    });
  }

  function handleDelete(bill: Bill) {
    toast(`Hapus tagihan ${bill.name}?`, {
      description: "Transaksi pembayaran sebelumnya tetap tersimpan.",
      action: { label: "Hapus", onClick: () => deleteMutation.mutate(bill.id) },
      cancel: { label: "Batal", onClick: () => {} },
    });
  }

  return (
    <>
      <div className="flex justify-end">
        <Button onClick={() => setFormOpen(true)} size="sm">
          <Plus className="h-4 w-4 mr-1" />
          Tambah Tagihan
        </Button>
      </div>

      {bills.length > 0 && (
        <Card>
          <CardContent className="space-y-4 p-5">
            <div>
              <p className="text-sm text-muted-foreground">Sisa tagihan bulan ini</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <FormattedCurrency
                  amount={unpaidThisMonth}
                  className="text-3xl font-bold tracking-tight tabular-nums"
                />
                {totalThisMonth > 0 && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    {paidPercent}% lunas
                  </span>
                )}
              </div>
            </div>

            {totalThisMonth > 0 && (
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-label="Tagihan bulan ini yang sudah lunas"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={paidPercent}
              >
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${paidPercent}%` }}
                />
              </div>
            )}

            <div className="space-y-1.5 border-t pt-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total</span>
                <FormattedCurrency amount={totalThisMonth} className="font-medium tabular-nums" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Lunas</span>
                <FormattedCurrency
                  amount={paidThisMonth}
                  className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stacked cards: each one tucks under the next; tap to open its actions */}
      <StackedCardList>
        {sortedBills.map(({ bill, status }, index) => {
          const isExpanded = expandedId === bill.id;
          const days = daysUntil(bill.next_due_date, today);
          const isPaid = status === "paid";
          const badge =
            status === "paid"
              ? "Lunas"
              : status === "later"
                ? formatDueDate(bill.next_due_date)
                : dueLabel(days);

          return (
            <StackedCard
              key={bill.id}
              id={bill.id}
              index={index}
              color={bill.categories?.color || FALLBACK_COLOR}
              muted={isPaid}
              expanded={isExpanded}
              onToggle={() => setExpandedId(isExpanded ? null : bill.id)}
              leading={
                <StackedCardIcon muted={isPaid}>{bill.categories?.icon || "🧾"}</StackedCardIcon>
              }
              title={bill.name}
              subtitle={
                bill.categories?.name ?? intervalLabel(bill.interval_unit, bill.interval_count)
              }
              amount={<FormattedCurrency amount={Number(bill.amount)} />}
              badge={
                <StackedCardBadge
                  className={cn(
                    status === "overdue" && "bg-white font-bold text-rose-600",
                    status === "due" && days <= 3 && "bg-white/95 font-bold text-slate-900",
                    status === "due" && days > 3 && "bg-black/25",
                    status === "later" && "bg-black/20 text-white/90",
                    status === "paid" && "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
                  )}
                >
                  {badge}
                </StackedCardBadge>
              }
            >
              <p className={cn("text-xs", isPaid ? "text-muted-foreground" : "text-white/85")}>
                {intervalLabel(bill.interval_unit, bill.interval_count)} · jatuh tempo{" "}
                {formatDueDate(bill.next_due_date)}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setPayingBill(bill)}
                  className={stackedActionClass(isPaid, true)}
                >
                  {isPaid ? "Bayar periode berikutnya" : "Bayar"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleSkip(bill)}
                  aria-label={`Lewati periode ${bill.name}`}
                  title="Lewati periode"
                  className={stackedActionClass(isPaid)}
                >
                  <SkipForward className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditingBill(bill)}
                  aria-label={`Edit ${bill.name}`}
                  title="Edit"
                  className={stackedActionClass(isPaid)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(bill)}
                  aria-label={`Hapus ${bill.name}`}
                  title="Hapus"
                  className={cn(
                    stackedActionClass(isPaid),
                    isPaid && "text-destructive hover:text-destructive",
                  )}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </StackedCard>
          );
        })}
      </StackedCardList>

      {bills.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <CalendarClock className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Belum ada tagihan. Tambahkan tagihan rutin seperti kontrakan atau listrik.</p>
        </div>
      )}

      {formOpen && (
        <BillFormDialog
          open
          onClose={() => setFormOpen(false)}
          onSubmit={handleCreate}
          title="Tambah Tagihan"
          accounts={accounts}
          categories={categories}
        />
      )}

      {editingBill && (
        <BillFormDialog
          open
          onClose={() => setEditingBill(null)}
          onSubmit={handleUpdate}
          title="Edit Tagihan"
          defaultValues={editingBill}
          accounts={accounts}
          categories={categories}
        />
      )}

      {payingBill && (
        <PayBillDialog bill={payingBill} accounts={accounts} onClose={() => setPayingBill(null)} />
      )}
    </>
  );
}
