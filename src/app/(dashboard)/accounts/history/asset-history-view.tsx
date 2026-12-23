"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { AssetTrend } from "@/components/assets/asset-trend";
import { Nominal } from "@/components/ui/formatted-currency";
import { Skeleton } from "@/components/ui/skeleton";
import { addedWalletsNote, assetMonths, hasEnoughHistory } from "@/lib/asset-history";
import { cn, sumBalance } from "@/lib/utils";
import { useAccounts, useAssetHistory } from "@/queries/accounts";
import { usePayday } from "@/queries/payday";

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full flex-col gap-4 md:max-w-2xl">
      <div className="flex items-center gap-1">
        <Link
          href="/accounts"
          aria-label="Kembali ke Dompet"
          className="-ml-3 flex size-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-xl font-bold tracking-tight">Perkembangan aset</h1>
      </div>
      {children}
    </div>
  );
}

export function AssetHistorySkeleton() {
  return (
    <Shell>
      <div role="status" aria-label="Memuat perkembangan aset" className="flex flex-col gap-4">
        <div className="px-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-3 h-8 w-52" />
          <Skeleton className="mt-3 h-4 w-44" />
          <Skeleton className="mt-4 h-52 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </Shell>
  );
}

/** Asset totals over all time, with the change per payday cycle */
export function AssetHistoryView() {
  const accounts = useAccounts();
  const history = useAssetHistory();
  const payday = usePayday();

  const failed = [accounts, history, payday].filter((query) => query.isError && !query.data);
  if (failed.length > 0) {
    return (
      <Shell>
        <div role="alert" className="flex flex-col items-center gap-1 py-12 text-sm text-muted-foreground">
          Data gagal dimuat
          <button
            type="button"
            onClick={() => failed.forEach((query) => query.refetch())}
            className="h-11 rounded-lg px-4 font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Coba lagi
          </button>
        </div>
      </Shell>
    );
  }
  if (!accounts.data || !history.data || !payday.data) return <AssetHistorySkeleton />;

  // Compared with the first day, so the first days alone say nothing yet (as with the chart)
  const months = hasEnoughHistory(history.data) ? assetMonths(history.data, payday.data) : [];
  const note = addedWalletsNote(history.data);

  return (
    <Shell>
      <div className="px-4">
        <AssetTrend
          title="Semua aset"
          todayTotal={sumBalance(accounts.data)}
          history={history.data}
          series="all"
          isError={false}
          onRetry={history.refetch}
          defaultRange="all"
        />
      </div>

      {note && (
        <p className="rounded-xl bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">{note}</p>
      )}

      {months.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">Per bulan</h2>
            <span className="text-xs text-muted-foreground">gajian ke gajian</span>
          </div>
          <ul className="divide-y rounded-2xl border bg-card px-4 shadow-sm">
            {months.map((month) => (
              <li key={month.start} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">{month.label}</p>
                  <p className="text-xs text-muted-foreground">{month.range}</p>
                </div>
                <div className="shrink-0 text-right">
                  {month.empty ? (
                    <p className="text-[15px] text-muted-foreground">Tidak ada catatan</p>
                  ) : (
                    <Nominal
                      value={month.change}
                      signed
                      className={cn(
                        "block text-[15px] font-semibold",
                        month.change > 0 && "text-flow-in-fg",
                        month.change < 0 && "text-flow-out-fg",
                      )}
                    />
                  )}
                  <Nominal value={month.total} className="block text-xs text-muted-foreground" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}
