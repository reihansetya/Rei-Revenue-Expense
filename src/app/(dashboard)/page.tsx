"use client";

import { useState } from "react";
import { CycleNav } from "@/components/dashboard/cycle-nav";
import { SafeToSpendHero, SafeToSpendHeroSkeleton } from "@/components/dashboard/safe-to-spend-hero";
import { UpcomingBills } from "@/components/dashboard/upcoming-bills";
import { BalanceCard } from "@/components/dashboard/balance-card";
import { CashFlowCard } from "@/components/dashboard/cash-flow-card";
import { CategorySpendingCard } from "@/components/dashboard/category-spending-card";
import { CycleTrendCard } from "@/components/dashboard/cycle-trend-card";
import { DailySpendingCard } from "@/components/dashboard/daily-spending-card";
import { BudgetProgress } from "@/components/dashboard/budget-progress";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { useDashboard } from "@/queries/dashboard";
import { useSafeToSpend } from "@/queries/safe-to-spend";
import { cn, todayWIB } from "@/lib/utils";
import { EARLIEST_CYCLE_START, getCycleRange, shiftCycle } from "@/lib/cycle";

export default function DashboardPage() {
  // One payday cycle at a time (28th to 27th), same as the Siklus page and the budgets
  const [currentStart] = useState(() => getCycleRange(todayWIB()).start);
  const [cycleStart, setCycleStart] = useState(currentStart);

  // isPlaceholderData: still showing the previous cycle while the selected one loads
  const { data, isLoading, isPlaceholderData, error } = useDashboard(cycleStart);
  // Always about the running cycle
  const { data: safe, isLoading: safeLoading } = useSafeToSpend();

  const canPrev = cycleStart > EARLIEST_CYCLE_START;
  const canNext = cycleStart < currentStart;

  if (error) {
    return (
      <div className="flex min-h-100 items-center justify-center">
        <p className="text-flow-out-fg">Gagal memuat data: {error.message}</p>
      </div>
    );
  }

  if (isLoading || !data) {
    return <DashboardSkeleton />;
  }

  const { cycle } = data;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-3.5">
      <CycleNav
        label={cycle.shortLabel}
        isCurrent={cycle.isCurrent}
        dayIndex={cycle.dayIndex}
        totalDays={cycle.totalDays}
        daysLeft={cycle.daysLeft}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={() => setCycleStart((s) => shiftCycle(s, -1))}
        onNext={() => setCycleStart((s) => shiftCycle(s, 1))}
      />

      <div
        className={cn("flex flex-col gap-3.5 transition-opacity", isPlaceholderData && "pointer-events-none opacity-60")}
        aria-busy={isPlaceholderData}
      >
        {/* Per-day spending room until payday: only meaningful for the running cycle */}
        {cycle.isCurrent &&
          (safeLoading || !safe ? (
            <SafeToSpendHeroSkeleton />
          ) : (
            <SafeToSpendHero safe={safe} dayIndex={cycle.dayIndex} totalDays={cycle.totalDays} />
          ))}

        {/* Overdue / due within 7 days (only shows if any) */}
        <UpcomingBills />

        <BalanceCard
          total={data.totalBalance}
          cash={data.cashBalance}
          digital={data.digitalBalance}
          investment={data.investmentBalance}
        />

        <CashFlowCard
          income={data.cycleIncome}
          expense={data.cycleExpense}
          investment={data.cycleInvestment}
          net={data.cycleNet}
          isCurrent={cycle.isCurrent}
        />

        <CategorySpendingCard
          data={data.spendingByCategory}
          totalExpense={data.cycleExpense}
          investment={data.cycleInvestment}
          range={cycle}
        />

        <CycleTrendCard
          data={data.cycleTrend}
          current={{
            range: cycle.shortLabel,
            income: data.cycleIncome,
            expense: data.cycleExpense,
            investment: data.cycleInvestment,
            net: data.cycleNet,
            isCurrent: cycle.isCurrent,
          }}
        />

        <DailySpendingCard days={data.dailyData} />

        {/* Only shows if a budget is set */}
        <BudgetProgress
          data={data.budgetProgress}
          range={cycle}
          daysLeft={cycle.isCurrent ? cycle.daysLeft : null}
        />

        <RecentTransactions transactions={data.recentTransactions || []} />
      </div>
    </div>
  );
}
