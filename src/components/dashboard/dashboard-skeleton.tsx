import { Skeleton } from "@/components/ui/skeleton";
import { SafeToSpendHeroSkeleton } from "./safe-to-spend-hero";

function CardSkeleton({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-3.5 rounded-[20px] border bg-card p-[18px]">{children}</div>;
}

// Mirrors the Beranda sections in order and size, so nothing jumps when the data arrives
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-3.5" aria-busy="true" aria-label="Memuat beranda">
      {/* Cycle nav */}
      <div className="flex items-center justify-between">
        <Skeleton className="size-11 rounded-xl" />
        <div className="flex flex-col items-center gap-1.5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="size-11 rounded-xl" />
      </div>

      <SafeToSpendHeroSkeleton />

      {/* Total saldo */}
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

      {/* Arus uang */}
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

      {/* Per kategori */}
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

      {/* Per siklus */}
      <CardSkeleton>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-[150px] w-full" />
        <Skeleton className="h-12 w-full rounded-xl" />
      </CardSkeleton>

      {/* Kalender pengeluaran */}
      <CardSkeleton>
        <Skeleton className="h-4 w-44" />
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 30 }, (_, i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      </CardSkeleton>

      {/* Transaksi terbaru */}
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
    </div>
  );
}
