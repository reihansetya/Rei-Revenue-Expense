"use client";

import { useState, type ReactNode } from "react";
import { useHideNominal } from "@/components/providers/hide-nominal-provider";
import { Nominal } from "@/components/ui/formatted-currency";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ASSET_RANGES,
  MIN_CHART_DAYS,
  changeSince,
  dayLabel,
  formatPercent,
  hasEnoughHistory,
  sliceRange,
  type AssetHistory,
  type AssetRange,
} from "@/lib/asset-history";
import { addDays } from "@/lib/cycle";
import { cn } from "@/lib/utils";
import { AssetChart, CHART_AREA_CLASS, OptionRow } from "./asset-chart";

/**
 * Total, change since the start of the period, chart and period buttons. Pressing the chart
 * shows that day's figures. The total of today is known before the history is loaded.
 */
export function AssetTrend({
  title,
  aside,
  todayTotal,
  history,
  series,
  isError,
  onRetry,
  defaultRange,
}: {
  title: ReactNode;
  /** Next to the title */
  aside?: ReactNode;
  todayTotal: number;
  /** undefined while loading */
  history: AssetHistory | undefined;
  series: "all" | "free";
  isError: boolean;
  onRetry: () => void;
  defaultRange: AssetRange;
}) {
  const { isHidden } = useHideNominal();
  const [range, setRange] = useState<AssetRange>(defaultRange);
  const [active, setActive] = useState<number | null>(null);

  const period = history && hasEnoughHistory(history) ? sliceRange(history, history[series], range) : null;
  // A refetch can change the number of days while a finger is on the chart
  const index = period && active != null ? Math.min(active, period.values.length - 1) : null;
  const total = period && index != null ? period.values[index] : todayTotal;
  const change = period && changeSince(period.values[0], total);
  const day = period && index != null ? dayLabel(addDays(period.start, index), history!.today) : "Hari ini";

  return (
    <div>
      <div className="flex min-h-9 items-center justify-between gap-2 max-[359px]:flex-col max-[359px]:items-start">
        {/* A long date drops to a second line, which fits in min-h-9 so nothing below moves */}
        <h2 className="min-w-0 text-[13px] leading-[18px] text-muted-foreground">
          {title} · <span className="whitespace-nowrap">{day}</span>
        </h2>
        {aside}
      </div>
      <Nominal value={total} className="mt-1 block text-3xl font-bold tracking-tight break-words" />
      <p className="mt-1 min-h-5 text-[13px] text-muted-foreground">
        {period && change && (
          <>
            {change.amount === 0 ? (
              "Tidak berubah"
            ) : (
              <span
                className={cn("font-semibold", change.amount < 0 ? "text-flow-out-fg" : "text-flow-in-fg")}
              >
                <Nominal value={change.amount} signed />
                {change.percent != null && ` (${isHidden ? "•••%" : formatPercent(change.percent)})`}
              </span>
            )}{" "}
            sejak {dayLabel(period.start, history!.today)}
          </>
        )}
      </p>

      {period ? (
        <>
          <div className="mt-3">
            <AssetChart
              start={period.start}
              today={history!.today}
              values={period.values}
              active={index}
              onActiveChange={setActive}
            />
          </div>
          <OptionRow
            label="Periode grafik"
            options={ASSET_RANGES}
            value={range}
            onChange={(value) => {
              setRange(value);
              setActive(null);
            }}
            className="grid grid-cols-4 gap-1"
            optionClassName="h-11 rounded-xl text-[13px]"
            activeClassName="bg-muted text-foreground"
          />
        </>
      ) : history ? (
        <p className="mt-2 rounded-xl bg-muted/60 px-3 py-3 text-[13px] leading-relaxed text-muted-foreground">
          Grafik muncul setelah ada catatan selama {MIN_CHART_DAYS} hari. Catat transaksi seperti biasa,
          total aset disimpan otomatis tiap hari.
        </p>
      ) : isError ? (
        <div
          role="alert"
          className={cn(
            CHART_AREA_CLASS,
            "mt-3 flex flex-col items-center justify-center gap-1 text-[13px] text-muted-foreground",
          )}
        >
          Grafik gagal dimuat
          <button
            type="button"
            onClick={onRetry}
            className="h-11 rounded-lg px-4 font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Coba lagi
          </button>
        </div>
      ) : (
        <div role="status" aria-label="Memuat grafik">
          <Skeleton className={cn(CHART_AREA_CLASS, "mt-3 rounded-xl")} />
          <Skeleton className="mt-1 h-10 rounded-xl" />
        </div>
      )}
    </div>
  );
}
