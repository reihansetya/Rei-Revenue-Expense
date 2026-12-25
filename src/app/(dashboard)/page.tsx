"use client";

import { useSearchParams } from "next/navigation";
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
import { SectionError } from "@/components/dashboard/beranda-card";
import {
  BalanceSkeleton,
  CashFlowSkeleton,
  CategorySpendingSkeleton,
  CycleNavSkeleton,
  CycleTrendSkeleton,
  DailySpendingSkeleton,
  RecentTransactionsSkeleton,
} from "@/components/dashboard/dashboard-skeleton";
import { useAccounts } from "@/queries/accounts";
import { useDashboard } from "@/queries/dashboard";
import { usePayday } from "@/queries/payday";
import { useSafeToSpend } from "@/queries/safe-to-spend";
import { cn, splitAccounts, sumBalance, todayWIB } from "@/lib/utils";
import { describeCycle, getCycleRange, isRealDate, shiftCycle } from "@/lib/cycle";
import { replaceSearchParams } from "@/lib/url";

export default function DashboardPage() {
  // One payday cycle at a time, same as the Siklus page and the budgets. In the URL, so "back"
  // from a day or a category returns to it.
  // undefined = the running cycle: the server knows the user's payday
  const today = todayWIB();
  const cycleParam = useSearchParams().get("cycle");
  const cycleStart = isRealDate(cycleParam) && cycleParam <= today ? cycleParam : undefined;
  const setCycleStart = (start: string | undefined) => replaceSearchParams({ cycle: start ?? null });

  // isPlaceholderData: still showing the previous cycle while the selected one loads
  const { data, isPlaceholderData, error } = useDashboard(cycleStart);
  // Always about the running cycle
  const { data: safe, isError: safeError } = useSafeToSpend();
  const { data: accounts, isError: accountsError } = useAccounts();
  const { data: payday } = usePayday();

  if (error && !data) {
    return (
      <div className="flex min-h-100 items-center justify-center">
        <p className="text-flow-out-fg">Gagal memuat data: {error.message}</p>
      </div>
    );
  }

  // Each section shows as soon as its own data is in: the payday alone gives the cycle, the
  // wallets give the balance, and only the rest waits for the dashboard totals.
  const cycle = data?.cycle ?? (payday ? describeCycle(cycleStart ?? today, today, payday) : undefined);

  // Balances: allocated accounts (Dana Teralokasi) stay out of every total
  const active = accounts && splitAccounts(accounts).active;
  const balanceOf = (...types: string[]) =>
    sumBalance((active ?? []).filter((a) => types.includes(a.type)));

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
        {cycle ? <CycleNavigation cycle={cycle} chosen={cycleStart} onChoose={setCycleStart} /> : <CycleNavSkeleton />}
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
          {(!cycle || cycle.isCurrent) && (
            <div className={slot("order-1")}>
              {safeError ? (
                <SectionError title="Aman dibelanjakan" />
              ) : safe && cycle ? (
                <SafeToSpendHero safe={safe} dayIndex={cycle.dayIndex} totalDays={cycle.totalDays} />
              ) : (
                <SafeToSpendHeroSkeleton />
              )}
            </div>
          )}

          {/* Overdue / due within 7 days (only shows if any) */}
          <div className={slot("order-2")}>
            <UpcomingBills />
          </div>

          <div className={slot("order-4")}>
            {data ? (
              <CashFlowCard
                income={data.cycleIncome}
                expense={data.cycleExpense}
                investment={data.cycleInvestment}
                net={data.cycleNet}
                isCurrent={data.cycle.isCurrent}
              />
            ) : (
              <CashFlowSkeleton />
            )}
          </div>

          <div className={slot("order-6")}>
            {data ? (
              <CycleTrendCard
                data={data.cycleTrend}
                current={{
                  range: data.cycle.shortLabel,
                  income: data.cycleIncome,
                  expense: data.cycleExpense,
                  investment: data.cycleInvestment,
                  net: data.cycleNet,
                  isCurrent: data.cycle.isCurrent,
                }}
              />
            ) : (
              <CycleTrendSkeleton />
            )}
          </div>
        </div>

        {/* Column 2: balances and where the money went */}
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
          <div className={slot("order-3")}>
            {active ? (
              <BalanceCard
                total={sumBalance(active)}
                cash={balanceOf("cash")}
                digital={balanceOf("bank", "ewallet")}
                investment={balanceOf("investment")}
              />
            ) : accountsError ? (
              <SectionError title="Total saldo" />
            ) : (
              <BalanceSkeleton />
            )}
          </div>

          <div className={slot("order-5")}>
            {data ? (
              <CategorySpendingCard
                data={data.spendingByCategory}
                totalExpense={data.cycleExpense}
                investment={data.cycleInvestment}
                range={data.cycle}
              />
            ) : (
              <CategorySpendingSkeleton />
            )}
          </div>

          {/* Only shows if a budget is set */}
          <div className={slot("order-8")}>
            {data && (
              <BudgetProgress
                data={data.budgetProgress}
                range={data.cycle}
                daysLeft={data.cycle.isCurrent ? data.cycle.daysLeft : null}
              />
            )}
          </div>
        </div>

        {/* Column 3: day by day and latest activity (a row of two on lg, a column on xl) */}
        <div className="contents lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3.5 xl:col-span-1 xl:flex xl:flex-col">
          <div className={slot("order-7")}>
            {data ? <DailySpendingCard days={data.dailyData} /> : <DailySpendingSkeleton />}
          </div>

          <div className={slot("order-9")}>
            {data ? (
              <RecentTransactions transactions={data.recentTransactions} />
            ) : (
              <RecentTransactionsSkeleton />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CycleNavigation({
  cycle,
  chosen,
  onChoose,
}: {
  cycle: ReturnType<typeof describeCycle>;
  chosen: string | undefined; // undefined = the running cycle
  onChoose: (start: string | undefined) => void;
}) {
  // The chosen cycle, also while its data is still loading. The URL may hold any day in it, and
  // a cycle start carries the payday as its day of the month.
  const payday = Number(cycle.currentStart.slice(8, 10));
  const selected = chosen ? getCycleRange(chosen, payday).start : cycle.currentStart;
  const goTo = (start: string) => onChoose(start === cycle.currentStart ? undefined : start);
  return (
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
  );
}
