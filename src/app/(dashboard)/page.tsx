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
import { format, addMonths } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { cn } from "@/lib/utils";

export default function DashboardPage() {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return format(now, "yyyy-MM");
  });

  // isPlaceholderData: still showing the previous month while the selected one loads
  const { data, isLoading, isPlaceholderData, error } = useDashboard(currentMonth);

  const handlePreviousMonth = () => {
    setCurrentMonth((prev) =>
      format(addMonths(new Date(prev + "-01"), -1), "yyyy-MM"),
    );
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) =>
      format(addMonths(new Date(prev + "-01"), 1), "yyyy-MM"),
    );
  };

  const currentMonthLabel = format(
    new Date(currentMonth + "-01"),
    "MMMM yyyy",
    {
      locale: localeId,
    },
  );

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
          <p className="text-sm text-muted-foreground">{currentMonthLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={handlePreviousMonth}
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={handleNextMonth}
            aria-label="Bulan berikutnya"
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
          monthlyIncome={data.monthlyIncome}
          monthlyExpense={data.monthlyExpense}
          currentMonth={data.currentMonth}
        />

        {/* Per-day spending room until payday */}
        <SafeToSpend />

        {/* Overdue / due within 7 days (only shows if any) */}
        <UpcomingBills />

        {/* Charts Row 1: Pie + Bar */}
        <div className="grid gap-4 md:grid-cols-2">
          <SpendingPieChart
            data={data.spendingByCategory}
            totalExpense={data.monthlyExpense}
            month={currentMonth}
          />
          <MonthlyBarChart data={data.monthlyTrend} />
        </div>

        {/* Budget Progress (Only shows if budget is set) */}
        <BudgetProgress data={data.budgetProgress} month={currentMonth} />

        {/* Charts Row 2: Line Chart */}
        <DailyTrendChart data={data.dailyData} />

        {/* Recent Transactions */}
        <RecentTransactions transactions={data.recentTransactions || []} />
      </div>
    </div>
  );
}
