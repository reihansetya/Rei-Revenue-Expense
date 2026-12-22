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
import { cn } from "@/lib/utils";
import { shiftCycle } from "@/lib/cycle";

export default function DashboardPage() {
  // One payday cycle at a time, same as the Siklus page and the budgets.
  // undefined = the running cycle: the server knows the user's payday
  const [cycleStart, setCycleStart] = useState<string>();

  // isPlaceholderData: still showing the previous cycle while the selected one loads
  const { data, isLoading, isPlaceholderData, error } = useDashboard(cycleStart);
  // Always about the running cycle
  const { data: safe, isLoading: safeLoading } = useSafeToSpend();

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
  // The chosen cycle, also while its data is still loading
  const selected = cycleStart ?? cycle.currentStart;
  const goTo = (start: string) => setCycleStart(start === cycle.currentStart ? undefined : start);

  // Phones: one column in mobile order (order-*). The three column wrappers are display:contents
  // below lg, so their cards join that single column and the order-* values sort them.
  // lg: columns 1 and 2 side by side, column 3 as a row of two underneath.
  // xl: three columns using the full width. Each column is its own flex stack, so cards keep
  // their own height instead of lining up in grid rows.
  // Wrappers use empty:hidden because some cards render nothing (no bills, no budgets).
  const slot = (order: string) => cn("empty:hidden", order);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-3.5 lg:max-w-none">
      <div className="lg:mx-auto lg:w-full lg:max-w-md">
        <CycleNav
          label={cycle.shortLabel}
          isCurrent={cycle.isCurrent}
          dayIndex={cycle.dayIndex}
          totalDays={cycle.totalDays}
          daysLeft={cycle.daysLeft}
          canPrev={selected > cycle.earliestStart}
          canNext={selected < cycle.currentStart}
          onPrev={() => goTo(shiftCycle(selected, -1))}
          onNext={() => goTo(shiftCycle(selected, 1))}
        />
      </div>

      <div
        className={cn(
          "flex flex-col gap-3.5 transition-opacity lg:grid lg:grid-cols-2 lg:items-start xl:grid-cols-3",
          isPlaceholderData && "pointer-events-none opacity-60",
        )}
        aria-busy={isPlaceholderData}
      >
        {/* Column 1: where the cycle stands, and how it went */}
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
          {/* Per-day spending room until payday: only meaningful for the running cycle */}
          {cycle.isCurrent && (
            <div className={slot("order-1")}>
              {safeLoading || !safe ? (
                <SafeToSpendHeroSkeleton />
              ) : (
                <SafeToSpendHero safe={safe} dayIndex={cycle.dayIndex} totalDays={cycle.totalDays} />
              )}
            </div>
          )}

          {/* Overdue / due within 7 days (only shows if any) */}
          <div className={slot("order-2")}>
            <UpcomingBills />
          </div>

          <div className={slot("order-4")}>
            <CashFlowCard
              income={data.cycleIncome}
              expense={data.cycleExpense}
              investment={data.cycleInvestment}
              net={data.cycleNet}
              isCurrent={cycle.isCurrent}
            />
          </div>

          <div className={slot("order-6")}>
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
          </div>

        </div>

        {/* Column 2: balances and where the money went */}
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
          <div className={slot("order-3")}>
            <BalanceCard
              total={data.totalBalance}
              cash={data.cashBalance}
              digital={data.digitalBalance}
              investment={data.investmentBalance}
            />
          </div>

          <div className={slot("order-5")}>
            <CategorySpendingCard
              data={data.spendingByCategory}
              totalExpense={data.cycleExpense}
              investment={data.cycleInvestment}
              range={cycle}
            />
          </div>

          {/* Only shows if a budget is set */}
          <div className={slot("order-8")}>
            <BudgetProgress
              data={data.budgetProgress}
              range={cycle}
              daysLeft={cycle.isCurrent ? cycle.daysLeft : null}
            />
          </div>

        </div>

        {/* Column 3: day by day and latest activity (a row of two on lg, a column on xl) */}
        <div className="contents lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3.5 xl:col-span-1 xl:flex xl:flex-col">
          <div className={slot("order-7")}>
            <DailySpendingCard days={data.dailyData} />
          </div>

          <div className={slot("order-9")}>
            <RecentTransactions transactions={data.recentTransactions || []} />
          </div>
        </div>
      </div>
    </div>
  );
}
