"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowUpCircle, ArrowDownCircle, PiggyBank, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { useQuery } from "@tanstack/react-query";
import { dailyTargetsQueryOptions, useCycle } from "@/queries/cycles";
import { shiftCycle } from "@/lib/cycle";
import { cn } from "@/lib/utils";
import { HistoryChart, BreakdownList, DailyJajanChart, ChangeBadge } from "./cycle-charts";
import { RecordingQuality, SignedCurrency } from "./recording-quality";
import type { CycleData } from "./actions";

export default function CyclesPage() {
  // undefined = the running cycle: the server knows the user's payday
  const [start, setStart] = useState<string>();
  const { data, isLoading, isFetching, error, refetch } = useCycle(start);
  // Start loading the jajan targets now, alongside the cycle data, instead of after it
  useQuery(dailyTargetsQueryOptions);

  const range = data?.range;
  // The chosen cycle, also while its data is still loading
  const selected = start ?? range?.currentStart;
  const canPrev = !!range && !!selected && selected > range.earliestStart;
  const canNext = !!range && !!selected && selected < range.currentStart;

  function go(n: number) {
    if (!range || !selected) return;
    const next = shiftCycle(selected, n);
    setStart(next === range.currentStart ? undefined : next);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header + cycle selector */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Siklus Gajian</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{data?.range.label ?? "…"}</span>
            {data?.range.isCurrent && (
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary">Berjalan</span>
            )}
            {data?.range.partial && (
              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                Parsial
              </span>
            )}
          </div>
        </div>
        <div className={cn("flex shrink-0 items-center gap-2", isFetching && "opacity-60")}>
          <Button
            variant="outline"
            size="icon"
            disabled={!canPrev}
            onClick={() => go(-1)}
            aria-label="Siklus sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={!canNext}
            onClick={() => go(1)}
            aria-label="Siklus berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex min-h-60 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-red-500">{error.message}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : isLoading || !data ? (
        <div className="flex min-h-60 items-center justify-center">
          <p className="text-muted-foreground">Memuat data siklus...</p>
        </div>
      ) : (
        <CycleContent data={data} />
      )}
    </div>
  );
}

function CycleContent({ data }: { data: CycleData }) {
  const { range, totals, toDate } = data;

  return (
    <>
      {range.partial && (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          Data baru tercatat mulai 14 Mar 2026, jadi angka siklus ini belum mencakup satu siklus penuh.
        </p>
      )}

      {/* Progress of the running cycle */}
      {range.isCurrent && toDate && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                Hari ke-{range.dayIndex} dari {range.totalDays}
              </span>
              <span className="text-muted-foreground">{range.totalDays - range.dayIndex} hari lagi</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${(range.dayIndex / range.totalDays) * 100}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="text-muted-foreground">Pengeluaran sejauh ini</span>
              <FormattedCurrency amount={toDate.current} className="font-semibold" />
              <span className="text-muted-foreground">vs</span>
              <FormattedCurrency amount={toDate.previous} />
              <span className="text-muted-foreground">di hari yang sama siklus lalu</span>
              {toDate.previous > 0 && (
                <ChangeBadge pct={((toDate.current - toDate.previous) / toDate.previous) * 100} />
              )}
            </div>
            {toDate.previousPartial && (
              <p className="text-[11px] text-muted-foreground">Siklus lalu masih parsial, perbandingan kurang akurat.</p>
            )}
          </CardContent>
        </Card>
      )}

      {data.isEmpty ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Belum ada transaksi di siklus ini.
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary cards (Balancing excluded) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard title="Pemasukan" icon={<ArrowUpCircle className="h-4 w-4 text-emerald-500" />}>
              <FormattedCurrency amount={totals.income} className="text-emerald-600 dark:text-emerald-400" />
            </SummaryCard>
            <SummaryCard title="Pengeluaran" icon={<ArrowDownCircle className="h-4 w-4 text-red-500" />}>
              <FormattedCurrency amount={totals.expense} className="text-red-600 dark:text-red-400" />
            </SummaryCard>
            <SummaryCard title="Sisa" icon={<PiggyBank className="h-4 w-4 text-muted-foreground" />}>
              <SignedCurrency amount={totals.net} />
            </SummaryCard>
            <SummaryCard title="Tingkat tabungan" icon={<Percent className="h-4 w-4 text-muted-foreground" />}>
              <span className="tabular-nums">
                {totals.savingsRate !== null ? `${totals.savingsRate.toFixed(1)}%` : "–"}
              </span>
            </SummaryCard>
          </div>

          {/* Expense split + Balancing */}
          <Card>
            <CardContent className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <SplitItem label="Jajan" amount={totals.jajan} total={totals.expense} />
              <SplitItem label="Tagihan" amount={totals.tagihan} total={totals.expense} />
              <SplitItem label="Investasi" amount={totals.investasi} total={totals.expense} />
              <div>
                <p className="text-xs text-muted-foreground">Balancing (net)</p>
                <SignedCurrency amount={totals.balancingNet} className="font-semibold" />
                <p className="text-[11px] text-muted-foreground">tidak dihitung di atas</p>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <DailyJajanChart data={data.daily} elapsedDays={range.dayIndex} isCurrent={range.isCurrent} />

      <div className="grid gap-4 md:grid-cols-2">
        <BreakdownList
          groupLabel="Kategori"
          cycleStart={range.start}
          expense={data.categories}
          income={data.incomeCategories}
          totalExpense={totals.expense}
          totalIncome={totals.income}
        />
        <BreakdownList
          groupLabel="Dompet"
          cycleStart={range.start}
          expense={data.wallets}
          income={data.incomeWallets}
          totalExpense={totals.expense}
          totalIncome={totals.income}
        />
      </div>

      <HistoryChart data={data.history} />

      <RecordingQuality quality={data.quality} />
    </>
  );
}

function SummaryCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
        <CardTitle className="text-xs font-medium text-muted-foreground sm:text-sm">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent className="wrap-break-word text-base font-bold sm:text-2xl">{children}</CardContent>
    </Card>
  );
}

function SplitItem({ label, amount, total }: { label: string; amount: number; total: number }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <FormattedCurrency amount={amount} className="font-semibold" />
      <p className="text-[11px] text-muted-foreground">
        {total > 0 ? `${((amount / total) * 100).toFixed(0)}% dari pengeluaran` : "–"}
      </p>
    </div>
  );
}
