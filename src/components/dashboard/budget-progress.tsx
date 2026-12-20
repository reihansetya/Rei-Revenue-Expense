"use client";

import Link from "next/link";
import { Nominal } from "@/components/ui/formatted-currency";
import { categoryTransactionsHref } from "@/lib/transactions";
import { cn } from "@/lib/utils";
import { BerandaCard } from "./beranda-card";

interface BudgetProgressProps {
  data: {
    id: string;
    name: string;
    icon: string;
    color: string;
    total: number;
    budget: number | null;
  }[];
  range: { start: string; end: string }; // payday cycle, for the links to the category's transactions
  /** Days until payday for the running cycle; null for a past cycle */
  daysLeft: number | null;
}

// Budgets are per payday cycle (28th to 27th), same as the Telegram alerts and /budget
export function BudgetProgress({ data, range, daysLeft }: BudgetProgressProps) {
  const budgetData = data.filter((item) => item.budget && item.budget > 0);

  if (budgetData.length === 0) {
    return null;
  }

  return (
    <BerandaCard className="gap-2.5">
      <h2 className="text-[15px] font-semibold">Anggaran</h2>
      {budgetData.map((item) => {
        const budget = item.budget || 0;
        const percentage = Math.min((item.total / budget) * 100, 100);
        const left = budget - item.total;

        // Same thresholds as the Telegram budget alerts (80% / 100%)
        const barColor =
          percentage >= 100 ? "var(--flow-out)" : percentage >= 80 ? "var(--series-4)" : item.color;

        // The whole row opens this category's transactions for the cycle
        return (
          <Link
            key={item.id}
            href={categoryTransactionsHref(item.id, range)}
            className="-mx-2 flex flex-col gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted"
          >
            <div className="flex items-center justify-between gap-2 text-[13px]">
              <span className="min-w-0 truncate">{item.name}</span>
              <span className="shrink-0 text-foreground/80">
                <Nominal value={item.total} /> / <Nominal value={budget} />
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`Anggaran ${item.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percentage)}
            >
              <div className="h-full rounded-full" style={{ width: `${percentage}%`, background: barColor }} />
            </div>
            <p className={cn("text-xs", left < 0 ? "font-medium text-flow-out-fg" : "text-muted-foreground")}>
              {left < 0 ? (
                <>
                  Lewat <Nominal value={-left} /> dari anggaran
                </>
              ) : (
                <>
                  Sisa <Nominal value={left} />
                  {daysLeft != null && ` untuk ${daysLeft} hari`}
                </>
              )}
            </p>
          </Link>
        );
      })}
    </BerandaCard>
  );
}
