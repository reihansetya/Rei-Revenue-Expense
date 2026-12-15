import { Skeleton } from "@/components/ui/skeleton"

// Mirrors the Dompet page: title, Total Saldo hero + summary tiles (one row from xl),
// filter tabs, then the stacked cards
export function AccountsSkeleton() {
  return (
    <div className="flex flex-col gap-6 md:max-w-2xl lg:max-w-6xl">
      {/* Title + Tambah Dompet on one line, subtitle below */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-8 w-28 shrink-0" />
        </div>
        <Skeleton className="mt-2 h-4 w-56" />
      </div>

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
          {/* Total Saldo hero */}
          <div className="col-span-2 lg:col-span-3 xl:col-span-1 rounded-2xl border p-5 space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-2 w-full rounded-full" />
            <div className="flex justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>

          {/* Summary tiles: Dompet full width on phones, all three in a row from lg */}
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className={`flex min-h-20 flex-col gap-3 rounded-xl border px-3 py-3 lg:p-4 ${i === 0 ? "col-span-2 lg:col-span-1" : ""}`}
            >
              {/* Icon + label on one line, amount and note below */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                  <Skeleton className="h-3 flex-1" />
                </div>
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              {/* Dompet tile: Tunai / Bank & E-Wallet breakdown */}
              {i === 0 && (
                <div className="space-y-2">
                  <Skeleton className="h-1.5 w-full rounded-full lg:hidden" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-full" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>

      {/* Stacked account cards: one stack on phones, two side by side from lg */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, col) => (
          <div key={col} className={`flex flex-col ${col === 1 ? "hidden lg:flex" : ""}`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton
                key={i}
                className={`h-20 rounded-2xl border border-background ${i > 0 ? "-mt-4" : ""}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
