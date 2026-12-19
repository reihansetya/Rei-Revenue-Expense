"use client";

import { useState } from "react";
import { SummaryCards } from "@/components/dashboard/summary-cards";
import { SpendingPieChart } from "@/components/dashboard/spending-pie-chart";
import { MonthlyBarChart } from "@/components/dashboard/monthly-bar-chart";
import { DailyTrendChart } from "@/components/dashboard/daily-trend-chart";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { BudgetProgress } from "@/components/dashboard/budget-progress";
import { UpcomingBills } from "@/components/dashboard/upcoming-bills";
import { SafeToSpend } from "@/components/dashboard/safe-to-spend";
import { useDashboard } from "@/queries/dashboard";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { cn, todayWIB } from "@/lib/utils";
import { EARLIEST_CYCLE_START, cycleLabel, getCycleRange, shiftCycle } from "@/lib/cycle";

export default function DashboardPage() {
  // One payday cycle at a time (28th to 27th), same as the Siklus page and the budgets
  const [currentStart] = useState(() => getCycleRange(todayWIB()).start);
  const [cycleStart, setCycleStart] = useState(currentStart);

  // isPlaceholderData: still showing the previous cycle while the selected one loads
  const { data, isLoading, isPlaceholderData, error } = useDashboard(cycleStart);

  const canPrev = cycleStart > EARLIEST_CYCLE_START;
  const canNext = cycleStart < currentStart;

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-100">
        <p className="text-red-500">Gagal memuat data: {error.message}</p>
      </div>
    );
  }

  if (isLoading || !data) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header with Month Navigation */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Beranda</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{cycleLabel(cycleStart)}</span>
            {cycleStart === currentStart && (
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">Berjalan</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            disabled={!canPrev}
            onClick={() => setCycleStart((s) => shiftCycle(s, -1))}
            aria-label="Siklus sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={!canNext}
            onClick={() => setCycleStart((s) => shiftCycle(s, 1))}
            aria-label="Siklus berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "flex flex-col gap-6 transition-opacity",
          isPlaceholderData && "opacity-60 pointer-events-none",
        )}
        aria-busy={isPlaceholderData}
      >

        {/* Summary Cards */}
        <SummaryCards
          totalBalance={data.totalBalance}
          walletBalance={data.walletBalance}
          cashBalance={data.cashBalance}
          digitalBalance={data.digitalBalance}
          investmentBalance={data.investmentBalance}
          cycleIncome={data.cycleIncome}
          cycleExpense={data.cycleExpense}
          periodLabel={data.cycle.shortLabel}
        />

        {/* Per-day spending room until payday */}
        <SafeToSpend />

        {/* Overdue / due within 7 days (only shows if any) */}
        <UpcomingBills />

        {/* Charts Row 1: Pie + Bar */}
        <div className="grid gap-4 md:grid-cols-2">
          <SpendingPieChart
            data={data.spendingByCategory}
            totalExpense={data.cycleExpense}
            range={data.cycle}
          />
          <MonthlyBarChart data={data.cycleTrend} />
        </div>

        {/* Budget Progress (Only shows if budget is set) */}
        <BudgetProgress data={data.budgetProgress} range={data.cycle} />

        {/* Charts Row 2: Line Chart */}
        <DailyTrendChart data={data.dailyData} />

        {/* Recent Transactions */}
        <RecentTransactions transactions={data.recentTransactions || []} />
      </div>
    </div>
  );
}
