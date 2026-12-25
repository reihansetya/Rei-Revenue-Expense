"use client";

import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Nominal } from "@/components/ui/formatted-currency";
import { dayCardLabel } from "@/lib/transactions";
import { cn, todayWIB } from "@/lib/utils";
import type { TransactionWithRelations } from "@/queries/transactions";

export interface DayGroup {
  date: string;
  items: TransactionWithRelations[];
  income: number;
  expense: number;
}

export const categoryLabel = (t: TransactionWithRelations) =>
  t.categories?.name || (t.type === "income" ? "Pemasukan" : "Pengeluaran");

/** Money in is positive, money out negative */
export const signedAmount = (t: TransactionWithRelations) =>
  t.type === "income" ? Number(t.amount) : -Number(t.amount);

export const amountColor = (t: TransactionWithRelations) =>
  t.type === "income" ? "text-flow-in-fg" : "text-flow-out-fg";

/** The category's own emoji on its own color */
export function CategoryTile({
  transaction,
  className,
}: {
  transaction: TransactionWithRelations;
  className?: string;
}) {
  const income = transaction.type === "income";
  const color = transaction.categories?.color ?? (income ? "#10B981" : "#EF4444");
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center", className)}
      style={{ backgroundColor: `${color}26` }}
    >
      {transaction.categories?.icon || (income ? "💰" : "💸")}
    </span>
  );
}

/** Phones: the card of one day, its name and totals in the head */
export function DayCard({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex min-h-11 items-center justify-between gap-3 bg-muted/60 px-3.5 py-2">
        <h2 className="shrink-0 text-sm font-semibold">{title}</h2>
        {aside && (
          <div className="flex flex-wrap justify-end gap-x-2.5 text-[13px] font-semibold">
            {aside}
          </div>
        )}
      </div>
      {children}
    </section>
  );
}

/** Phones: a day's transactions; a tap opens the details */
export function TransactionRows({
  items,
  onOpen,
  onDelete,
}: {
  items: TransactionWithRelations[];
  onOpen: (transaction: TransactionWithRelations) => void;
  onDelete: (transaction: TransactionWithRelations) => void;
}) {
  return (
    <ul className="px-3">
      {items.map((transaction) => {
        const name = categoryLabel(transaction);
        return (
          <li key={transaction.id} className="flex items-center border-b last:border-b-0">
            <button
              type="button"
              onClick={() => onOpen(transaction)}
              aria-haspopup="dialog"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2.5 text-left transition-colors active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <CategoryTile transaction={transaction} className="size-10 rounded-xl text-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{name}</span>
                {transaction.description && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {transaction.description}
                  </span>
                )}
              </span>
              <span className="max-w-[60%] shrink-0 text-right">
                <Nominal
                  value={signedAmount(transaction)}
                  signed
                  className={cn("block text-[15px] font-semibold", amountColor(transaction))}
                />
                {transaction.accounts && (
                  <span className="ml-auto block max-w-28 truncate text-xs text-muted-foreground">
                    {transaction.accounts.name}
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(transaction)}
              aria-label={`Hapus transaksi ${name}`}
              className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-flow-out-fg/80 transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Phones: one card per day of the list, with both of the day's totals */
export function TransactionDayCard({
  group,
  complete,
  onOpen,
  onDelete,
}: {
  group: DayGroup;
  // false while more of this day may still be on the next page: a partial total would mislead
  complete: boolean;
  onOpen: (transaction: TransactionWithRelations) => void;
  onDelete: (transaction: TransactionWithRelations) => void;
}) {
  return (
    <DayCard
      title={dayCardLabel(group.date, todayWIB())}
      aside={
        complete && (
          <>
            {group.expense > 0 && <Nominal value={-group.expense} className="text-flow-out-fg" />}
            {group.income > 0 && (
              <Nominal value={group.income} signed className="text-flow-in-fg" />
            )}
          </>
        )
      }
    >
      <TransactionRows items={group.items} onOpen={onOpen} onDelete={onDelete} />
    </DayCard>
  );
}
