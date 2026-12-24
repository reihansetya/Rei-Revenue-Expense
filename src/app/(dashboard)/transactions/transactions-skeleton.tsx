import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Rows per day card, and text widths that differ per row so it reads as a real list
const DAY_ROWS = [2, 4, 3];
const NAME_WIDTHS = ["w-24", "w-16", "w-28", "w-20"];
const NOTE_WIDTHS = ["w-32", "w-24", "w-20", "w-28"];
const AMOUNT_WIDTHS = ["w-20", "w-16", "w-24", "w-18"];

/** Phones: the shape of the day cards */
export function DayCardsSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {DAY_ROWS.map((rows, card) => (
        <div key={card} className="overflow-hidden rounded-2xl border bg-card">
          <div className="flex h-11 items-center justify-between bg-muted/60 px-3.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="px-3">
            {Array.from({ length: rows }, (_, i) => {
              const w = (card + i) % NAME_WIDTHS.length;
              return (
                <div key={i} className="flex h-15 items-center gap-3 border-b last:border-b-0">
                  <Skeleton className="size-10 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className={cn("h-4 max-w-full", NAME_WIDTHS[w])} />
                    <Skeleton className={cn("h-3 max-w-full", NOTE_WIDTHS[w])} />
                  </div>
                  {/* Amount with the wallet under it, then the delete icon */}
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Skeleton className={cn("h-4", AMOUNT_WIDTHS[w])} />
                    <Skeleton className="h-3 w-12" />
                  </div>
                  <Skeleton className="mr-1.5 size-4 shrink-0 rounded" />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function MobileSkeleton() {
  return (
    <div className="flex flex-col gap-4 md:hidden">
      <div className="flex flex-col gap-3">
        <div className="flex h-14 items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-4 w-20" />
          </div>
          {/* Hide amounts and add */}
          <div className="flex items-center gap-2">
            <Skeleton className="size-11 rounded-full" />
            <Skeleton className="size-12 rounded-full" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-12 flex-1 rounded-[14px]" />
          <Skeleton className="size-12 rounded-[14px]" />
          <Skeleton className="size-12 rounded-[14px]" />
        </div>
      </div>
      <DayCardsSkeleton />
    </div>
  );
}

export function TransactionsListSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="space-y-2 overflow-x-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="border-none shadow-sm">
          <CardContent className="flex items-center justify-between p-4 bg-muted/20 rounded-xl">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg shrink-0" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-20 sm:w-28" />
                <Skeleton className="h-3 w-28 sm:w-32" />
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Skeleton className="h-5 w-16 sm:w-24" />
              <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function TransactionsSkeleton() {
  return (
    <>
      <MobileSkeleton />
      <div className="flex flex-col gap-6 overflow-hidden max-w-full max-md:hidden">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-32" />
        </div>

        {/* Search Bar */}
        <Skeleton className="h-10 w-full rounded-xl" />

        {/* Filter Row — Match the responsive grid in FilterBar */}
        <div className="grid grid-cols-2 lg:flex lg:flex-wrap gap-2">
          <Skeleton className="h-9 w-full lg:w-32" />
          <Skeleton className="h-9 w-full lg:w-60" />
          <Skeleton className="h-9 w-full lg:w-44" />
          <Skeleton className="h-9 w-full lg:w-44" />
        </div>

        {/* Add Button Placeholder */}
        <div className="flex justify-end">
          <Skeleton className="h-9 w-24" />
        </div>

        {/* Transaction List */}
        <TransactionsListSkeleton count={6} />
      </div>
    </>
  );
}
