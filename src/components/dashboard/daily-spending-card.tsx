"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Nominal } from "@/components/ui/formatted-currency";
import { useIsDesktop } from "@/hooks/use-media-query";
import { dayNameId, isWeekend, weekdayMondayFirst } from "@/lib/cycle";
import { calendarHref, dayTransactionsHref } from "@/lib/transactions";
import { cn } from "@/lib/utils";
import { BerandaCard, BerandaCardHeader } from "./beranda-card";

interface DayPoint {
  date: string;
  day: number;
  label: string; // "28 Nov"
  expense: number;
  isPayday: boolean;
  isToday: boolean;
  isComplete: boolean;
}

interface DailySpendingCardProps {
  /** Every day of the cycle, payday first */
  days: DayPoint[];
}

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

// Spending per day of the cycle as a calendar: Monday-first weeks, payday under its weekday.
// Phones: every day so far opens the transactions calendar on that day, also an empty one (to add
// what was forgotten). Desktop has no such calendar: a day with spending opens its list.
export function DailySpendingCard({ days }: DailySpendingCardProps) {
  const isDesktop = useIsDesktop();
  // Average over finished days, payday left out (its monthly bills would skew it)
  const regular = days.filter((d) => d.isComplete && !d.isPayday);
  const average = regular.length > 0 ? regular.reduce((s, d) => s + d.expense, 0) / regular.length : null;

  return (
    <BerandaCard>
      <BerandaCardHeader
        title="Kalender pengeluaran"
        aside={
          average != null && (
            <span className="text-xs text-muted-foreground">
              rata-rata <Nominal value={average} format="short" className="font-semibold text-foreground" />
              /hari
            </span>
          )
        }
      />

      {/* Weekday header, Monday first; Saturday and Sunday in red */}
      <div className="-mb-2 grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium" aria-hidden>
        {WEEKDAYS.map((name, i) => (
          <span key={name} className={i >= 5 ? "text-flow-out-fg" : "text-muted-foreground"}>
            {name}
          </span>
        ))}
      </div>

      <ol className="grid grid-cols-7 gap-1.5" aria-label="Pengeluaran per hari dalam siklus">
        {/* Empty cells so payday lands under its own weekday */}
        {Array.from({ length: days.length > 0 ? weekdayMondayFirst(days[0].date) : 0 }, (_, i) => (
          <li key={`pad-${i}`} aria-hidden />
        ))}
        {days.map((d) => {
          const weekend = isWeekend(d.date);
          const happened = d.isComplete || d.isToday;
          const name = `${dayNameId(d.date)}, ${d.label}`;
          const content = (
            <>
              <span
                className={cn(
                  "text-[13px] font-semibold leading-none",
                  weekend ? "text-flow-out-fg" : !happened && "text-muted-foreground",
                  weekend && !happened && "opacity-60",
                )}
              >
                {d.day}
              </span>
              <span className="mt-1 text-[10px] leading-none text-muted-foreground">
                {!happened ? (
                  " "
                ) : d.expense > 0 ? (
                  <Nominal value={d.expense} format="short" className="text-foreground/80" />
                ) : d.isToday ? (
                  "hari ini"
                ) : (
                  "–"
                )}
              </span>
            </>
          );
          const cellClass = cn(
            "flex aspect-square min-h-11 flex-col lg:aspect-auto lg:h-14 items-center justify-center rounded-xl px-0.5",
            happened ? "bg-muted" : "border border-border/60",
            d.isToday && "bg-transparent ring-2 ring-foreground/70 ring-inset",
          );

          return (
            <li key={d.date}>
              {happened && (d.expense > 0 || !isDesktop) ? (
                <Link
                  href={isDesktop ? dayTransactionsHref(d.date) : calendarHref({ date: d.date })}
                  className={cn(cellClass, "transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring")}
                  aria-label={`${name}${d.isToday ? " (hari ini)" : ""}: lihat transaksi`}
                >
                  {content}
                </Link>
              ) : (
                <div className={cellClass} aria-label={`${name}${d.isToday ? " (hari ini)" : ""}`}>
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <p className="text-[11px] text-muted-foreground">
        Rata-rata tanpa hari gajian{days.length > 0 && ` (tanggal ${days[0].day})`} dan hari ini.
        <span className="max-md:hidden"> Ketuk tanggal untuk lihat transaksinya.</span>
      </p>

      {days.length > 0 && (
        <Link
          // The cycle on screen; the running one needs no date
          href={calendarHref(days.some((d) => d.isToday) ? {} : { cycle: days[0].date })}
          className="-mb-[18px] flex min-h-12 items-center justify-between gap-3 border-t text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          Buka kalender transaksi
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      )}
    </BerandaCard>
  );
}
