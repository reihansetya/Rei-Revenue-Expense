import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SafeToSpendSkeleton } from "@/components/dashboard/safe-to-spend";

// Mirrors the dashboard layout: used by the route's loading.tsx and while the first fetch runs
function StatCardSkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <Card>
      <CardHeader
        className={`flex flex-row items-center justify-between space-y-0 pb-2 ${compact ? "px-4 pt-4" : ""}`}
      >
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-4 rounded-full" />
      </CardHeader>
      <CardContent className={compact ? "px-4 pb-4" : ""}>
        <Skeleton className={`${compact ? "h-6 w-24" : "h-7 w-36"} mb-1`} />
        <Skeleton className="h-3 w-20" />
      </CardContent>
    </Card>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Memuat dashboard">
      {/* Header with month navigation */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-9" />
          <Skeleton className="h-9 w-9" />
        </div>
      </div>

      {/* Summary cards: Total, Dompet, Cash|Digital, Investasi, Pemasukan|Pengeluaran */}
      <div className="flex flex-col gap-4">
        <StatCardSkeleton />
        <StatCardSkeleton />
        <div className="grid grid-cols-2 gap-4">
          <StatCardSkeleton compact />
          <StatCardSkeleton compact />
        </div>
        <StatCardSkeleton />
        <div className="grid grid-cols-2 gap-4">
          <StatCardSkeleton compact />
          <StatCardSkeleton compact />
        </div>
      </div>

      <SafeToSpendSkeleton />

      {/* Charts row: pie + bar */}
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-5 w-40" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[250px] w-full" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Daily trend */}
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[200px] w-full" />
        </CardContent>
      </Card>

      {/* Recent transactions */}
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-36" />
        </CardHeader>
        <CardContent className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <Skeleton className="h-5 w-20" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
