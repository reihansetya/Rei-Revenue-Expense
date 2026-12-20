"use client";

import Link from "next/link";
import { Nominal } from "@/components/ui/formatted-currency";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { SafeToSpend } from "@/lib/safe-to-spend";

const RADIUS = 50;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface SafeToSpendHeroProps {
  safe: SafeToSpend;
  dayIndex: number;
  totalDays: number;
}

// What can still be spent per day until payday. Always about the running cycle.
export function SafeToSpendHero({ safe, dayIndex, totalDays }: SafeToSpendHeroProps) {
  const progress = Math.min(dayIndex / totalDays, 1);

  return (
    <section
      className={cn(
        "flex items-center gap-[18px] rounded-3xl border bg-card p-5 text-card-foreground",
        safe.short && "border-flow-out/40",
      )}
    >
      <div className="relative size-[120px] shrink-0">
        <svg
          role="img"
          aria-label={`Siklus sudah berjalan ${dayIndex} dari ${totalDays} hari`}
          viewBox="0 0 120 120"
          className="size-full"
        >
          <circle cx="60" cy="60" r={RADIUS} fill="none" strokeWidth="12" className="stroke-muted" />
          <circle
            cx="60"
            cy="60"
            r={RADIUS}
            fill="none"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${progress * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
            transform="rotate(-90 60 60)"
            className={safe.short ? "stroke-flow-out" : "stroke-flow-in"}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[30px] font-bold leading-none tabular-nums">{safe.daysLeft}</span>
          <span className="mt-1 text-[11px] text-muted-foreground">hari lagi</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        {safe.short ? (
          <>
            <p className="text-xs font-semibold text-flow-out-fg">Uang dompet kurang</p>
            <p className="text-[22px] font-bold tracking-tight text-flow-out-fg">
              <Nominal value={-safe.left} />
            </p>
            <p className="text-xs text-muted-foreground">untuk tagihan sebelum gajian</p>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold text-flow-in-fg">Aman dibelanjakan</p>
            <p className="text-[28px] font-bold leading-tight tracking-tight">
              <span className="mr-1 text-[15px] font-semibold text-muted-foreground">Rp</span>
              <Nominal value={safe.perDay} format="number" />
            </p>
            <p className="text-xs text-muted-foreground">per hari sampai gajian</p>
          </>
        )}
        <p className="mt-1.5 text-xs text-foreground/80">
          Sisa dompet <Nominal value={safe.wallet} />
        </p>
        {safe.billsCount > 0 && (
          <Link
            href="/bills"
            className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            − tagihan <Nominal value={safe.billsTotal} /> ({safe.billsCount} tagihan)
          </Link>
        )}
      </div>
    </section>
  );
}

export function SafeToSpendHeroSkeleton() {
  return (
    <section aria-busy="true" className="flex items-center gap-[18px] rounded-3xl border bg-card p-5">
      <Skeleton className="size-[120px] shrink-0 rounded-full" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-1 h-3 w-36" />
      </div>
    </section>
  );
}
