"use client";

import { Nominal } from "@/components/ui/formatted-currency";
import { formatDateId } from "@/lib/cycle";
import { cn } from "@/lib/utils";
import { BerandaCard, BerandaCardHeader } from "./beranda-card";

interface Transaction {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  date: string;
  categories: { name: string; icon: string; color: string } | null;
  accounts: { name: string } | null;
}

interface RecentTransactionsProps {
  transactions: Transaction[];
}

export function RecentTransactions({ transactions }: RecentTransactionsProps) {
  return (
    <BerandaCard className="gap-1">
      <div className="mb-1.5">
        <BerandaCardHeader title="Transaksi terbaru" href="/transactions" linkLabel="Lihat semua" />
      </div>
      {transactions.length > 0 ? (
        transactions.map((t) => {
          const isIncome = t.type === "income";
          const color = t.categories?.color ?? (isIncome ? "var(--flow-in)" : "var(--flow-out)");
          const categoryName = t.categories?.name ?? (isIncome ? "Pemasukan" : "Pengeluaran");
          const meta = [categoryName, t.accounts?.name, formatDateId(t.date, false)].filter(Boolean).join(" · ");
          return (
            <div key={t.id} className="flex items-center gap-3 py-2">
              <div
                aria-hidden
                className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-base"
                // Category colour tint behind the category's emoji icon
                style={{ background: `color-mix(in oklab, ${color} 18%, transparent)` }}
              >
                {t.categories?.icon || (isIncome ? "💰" : "💸")}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{t.description || categoryName}</p>
                <p className="truncate text-xs text-muted-foreground">{meta}</p>
              </div>
              <Nominal
                value={isIncome ? Number(t.amount) : -Number(t.amount)}
                format="number"
                signed
                className={cn("shrink-0 text-sm font-semibold", isIncome ? "text-flow-in-fg" : "text-flow-out-fg")}
              />
            </div>
          );
        })
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">Belum ada transaksi</p>
      )}
    </BerandaCard>
  );
}
