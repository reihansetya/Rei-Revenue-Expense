"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { categoryTransactionsHref } from "@/lib/transactions";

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
}

// Budgets are per payday cycle (28th to 27th), same as the Telegram alerts and /budget
export function BudgetProgress({ data, range }: BudgetProgressProps) {
  const budgetData = data.filter((item) => item.budget && item.budget > 0);

  if (budgetData.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pantauan Anggaran</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        {budgetData.map((item) => {
          const budget = item.budget || Number.MAX_VALUE;
          const percentage = Math.min((item.total / budget) * 100, 100);

          // Same thresholds as the Telegram budget alerts (80% / 100%)
          let progressColor = item.color;
          if (percentage >= 100) {
            progressColor = "#EF4444"; // Red when over limit
          } else if (percentage >= 80) {
            progressColor = "#F59E0B"; // Amber when getting close
          }

          // The whole row opens this category's transactions for the cycle
          return (
            <Link
              key={item.id}
              href={categoryTransactionsHref(item.id, range)}
              className="-mx-2 space-y-2 rounded-md px-2 py-2 transition-colors hover:bg-muted"
            >
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span>{item.icon}</span>
                  <span className="font-medium truncate">{item.name}</span>
                </div>
                <div className="text-muted-foreground flex items-center gap-1 shrink-0">
                  <FormattedCurrency amount={item.total} /> / <FormattedCurrency amount={item.budget || 0} />
                </div>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-label={`Anggaran ${item.name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(percentage)}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${percentage}%`, backgroundColor: progressColor }}
                />
              </div>
              {percentage >= 100 && (
                <p className="text-xs text-red-500 font-medium">Anggaran sudah melebihi batas siklus ini.</p>
              )}
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
