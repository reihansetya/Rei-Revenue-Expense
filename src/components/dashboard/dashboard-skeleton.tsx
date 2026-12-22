import { Skeleton } from "@/components/ui/skeleton";
import { SafeToSpendHeroSkeleton } from "./safe-to-spend-hero";

// One skeleton per Beranda section, the same size as the real card, so each section can appear
// as soon as its own data is ready without moving the others.

function CardSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3.5 rounded-[20px] border bg-card p-[18px]">
      {children}
    </div>
  );
}

export function CycleNavSkeleton() {
  return (
    <div aria-busy="true" className="flex items-center justify-between">
      <Skeleton className="size-11 rounded-xl" />
      <div className="flex flex-col items-center gap-1.5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-48" />
      </div>
      <Skeleton className="size-11 rounded-xl" />
    </div>
  );
}

// Arus uang
export function CashFlowSkeleton() {
  return (
    <CardSkeleton>
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-3.5 w-[95%]" />
      <Skeleton className="h-3.5 w-full" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-8" />
        ))}
      </div>
    </CardSkeleton>
  );
}

// Per siklus
export function CycleTrendSkeleton() {
  return (
    <CardSkeleton>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-[150px] w-full" />
      <Skeleton className="h-24 w-full rounded-xl" />
    </CardSkeleton>
  );
}

// Total saldo
export function BalanceSkeleton() {
  return (
    <CardSkeleton>
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-2.5 w-full" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-14 rounded-[14px]" />
        ))}
      </div>
    </CardSkeleton>
  );
}

// Per kategori
export function CategorySpendingSkeleton() {
  return (
    <CardSkeleton>
      <Skeleton className="h-4 w-44" />
      <div className="flex gap-1.5">
        <Skeleton className="h-10 w-28 rounded-full" />
        <Skeleton className="h-10 w-24 rounded-full" />
      </div>
      <Skeleton className="h-6 w-40" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-1.5 w-full" />
        </div>
      ))}
    </CardSkeleton>
  );
}

// Kalender pengeluaran
export function DailySpendingSkeleton() {
  return (
    <CardSkeleton>
      <Skeleton className="h-4 w-44" />
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="aspect-square rounded-xl lg:aspect-auto lg:h-14" />
        ))}
      </div>
    </CardSkeleton>
  );
}

// Transaksi terbaru
export function RecentTransactionsSkeleton() {
  return (
    <CardSkeleton>
      <Skeleton className="h-4 w-36" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-9 rounded-[10px]" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-44" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </CardSkeleton>
  );
}

// The whole page while its code loads. Same layout as the page: one column in mobile order,
// 2 columns + a row on lg, 3 columns on xl.
export function DashboardSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-2xl flex-col gap-3.5 lg:max-w-none"
      aria-busy="true"
      aria-label="Memuat beranda"
    >
      <div className="lg:mx-auto lg:w-full lg:max-w-md">
        <CycleNavSkeleton />
      </div>

      <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:items-start xl:grid-cols-3">
        {/* Column 1 */}
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
          <div className="order-1"><SafeToSpendHeroSkeleton /></div>
          <div className="order-4"><CashFlowSkeleton /></div>
          <div className="order-6"><CycleTrendSkeleton /></div>
        </div>

        {/* Column 2 */}
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
          <div className="order-3"><BalanceSkeleton /></div>
          <div className="order-5"><CategorySpendingSkeleton /></div>
        </div>

        {/* Column 3 */}
        <div className="contents lg:col-span-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3.5 xl:col-span-1 xl:flex xl:flex-col">
          <div className="order-7"><DailySpendingSkeleton /></div>
          <div className="order-9"><RecentTransactionsSkeleton /></div>
        </div>
      </div>
    </div>
  );
}
