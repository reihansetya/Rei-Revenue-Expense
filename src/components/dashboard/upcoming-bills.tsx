"use client";

import Link from "next/link";
import { Nominal } from "@/components/ui/formatted-currency";
import { cn, todayWIB } from "@/lib/utils";
import { daysUntil, dueLabel } from "@/lib/bills";
import { useBills } from "@/queries/bills";
import { BerandaCard, BerandaCardHeader } from "./beranda-card";

// Overdue bills and bills due within a week; independent of the dashboard's selected cycle
export function UpcomingBills() {
  const { data: bills = [] } = useBills();
  const today = todayWIB();
  const upcoming = bills
    .map((bill) => ({ ...bill, days: daysUntil(bill.next_due_date, today) }))
    .filter((bill) => bill.days <= 7)
    .sort((a, b) => a.days - b.days);

  if (upcoming.length === 0) return null;

  return (
    <BerandaCard className="gap-1">
      <div className="mb-1.5">
        <BerandaCardHeader title="Tagihan mendatang" href="/bills" linkLabel="Semua" />
      </div>
      {upcoming.map((bill) => (
        <Link
          key={bill.id}
          href="/bills"
          className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">
              {bill.categories?.icon} {bill.name}
            </p>
            <p
              className={cn(
                "text-xs",
                bill.days < 0
                  ? "font-medium text-flow-out-fg"
                  : bill.days <= 3
                    ? "font-medium text-amber-600 dark:text-amber-400"
                    : "text-muted-foreground",
              )}
            >
              {dueLabel(bill.days)}
            </p>
          </div>
          <Nominal value={Number(bill.amount)} className="shrink-0 font-semibold" />
        </Link>
      ))}
    </BerandaCard>
  );
}
