"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { OptionRow } from "@/components/assets/asset-chart";
import { AssetTrend } from "@/components/assets/asset-trend";
import { useIsDesktop } from "@/hooks/use-media-query";
import { hasEnoughHistory } from "@/lib/asset-history";
import { useAssetHistory } from "@/queries/accounts";

type Series = "all" | "free";

const SERIES: { key: Series; label: string }[] = [
  { key: "all", label: "Semua" },
  { key: "free", label: "Tanpa teralokasi" },
];

/** "Total aset" with its history, on phones. Wider screens keep the Total Saldo card. */
export function AssetCard({
  total,
  freeTotal,
  hasAllocated,
}: {
  total: number;
  /** Without Dana Teralokasi: what Total Saldo shows */
  freeTotal: number;
  hasAllocated: boolean;
}) {
  const [picked, setPicked] = useState<Series>("all");
  const series = hasAllocated ? picked : "all";
  const { data: history, isError, refetch } = useAssetHistory({ enabled: !useIsDesktop() });

  return (
    <section className="col-span-2 rounded-2xl border bg-card px-4 pt-3 shadow-sm md:hidden">
      <AssetTrend
        title={<span className="font-medium text-foreground">Total aset</span>}
        aside={
          hasAllocated && (
            <OptionRow
              label="Aset yang dihitung"
              options={SERIES}
              value={series}
              onChange={setPicked}
              className="flex shrink-0 rounded-xl border bg-background p-0.5"
              // The ::after makes the tap area 44px tall
              optionClassName="relative h-8 rounded-[10px] px-2.5 text-xs after:absolute after:inset-x-0 after:-inset-y-1.5"
              activeClassName="bg-primary text-primary-foreground"
            />
          )
        }
        todayTotal={series === "all" ? total : freeTotal}
        history={history}
        series={series}
        isError={isError}
        onRetry={refetch}
        defaultRange={6}
      />
      {series === "free" && (
        <p className="mt-2 text-xs text-muted-foreground">
          Angka ini turun saat uang dipindah ke dana teralokasi.
        </p>
      )}
      {history && !hasEnoughHistory(history) ? (
        <div className="h-4" />
      ) : (
        <Link
          href="/accounts/history"
          className="mt-1.5 flex h-13 items-center justify-between border-t text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Lihat per bulan
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Link>
      )}
    </section>
  );
}
