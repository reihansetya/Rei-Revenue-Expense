"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useQuickAdd } from "@/components/layout/quick-add-button";
import { useHideNominal } from "@/components/providers/hide-nominal-provider";
import { Nominal } from "@/components/ui/formatted-currency";
import { Skeleton } from "@/components/ui/skeleton";
import {
  categoryKind,
  cycleShortRange,
  dayNameId,
  formatDateId,
  shiftCycle,
  weekdayMondayFirst,
  type FlowKind,
} from "@/lib/cycle";
import { formatRupiah } from "@/lib/format";
import {
  buildCalendar,
  resolveCalendar,
  rowKind,
  type CalendarDay,
} from "@/lib/transaction-calendar";
import { shortDayLabel } from "@/lib/transactions";
import { replaceSearchParams } from "@/lib/url";
import { cn, todayWIB } from "@/lib/utils";
import { usePayday } from "@/queries/payday";
import { useCycleTransactions, type TransactionWithRelations } from "@/queries/transactions";
import type { Category } from "@/types";
import { DayCard, TransactionRows } from "./transaction-day-card";
import { CalendarSkeleton } from "./transactions-skeleton";

/** The cycle the page was opened on, loaded on the server */
export interface InitialCalendar {
  payday: number;
  start: string;
  transactions: TransactionWithRelations[];
  loadedAt: number;
}

const TABS: { kind: FlowKind; label: string; color: string }[] = [
  { kind: "expense", label: "Pengeluaran", color: "text-flow-out-fg" },
  { kind: "income", label: "Pemasukan", color: "text-flow-in-fg" },
  { kind: "investment", label: "Investasi", color: "text-flow-invest-fg" },
];
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const LEVELS = [1, 2, 3, 4] as const;

const levelColor = (tab: FlowKind, level: number) => `var(--day-${tab}-${level})`;

const navButton =
  "flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground/50";

/** Spending with a minus, income with a plus; Investasi is neither */
function FlowAmount({
  kind,
  amount,
  format,
  className,
}: {
  kind: FlowKind;
  amount: number;
  format?: "rupiah" | "rupiah-short";
  className?: string;
}) {
  return (
    <Nominal
      value={kind === "expense" ? -amount : amount}
      signed={kind === "income"}
      format={format}
      className={className}
    />
  );
}

/**
 * Phones: one payday cycle as a calendar, with the tapped day's transactions under it. The
 * cycle and the day live in the URL and replace it in place, so "back" always leaves the page.
 */
export function TransactionCalendar({
  initial,
  categories,
  onOpen,
  onDelete,
}: {
  initial?: InitialCalendar;
  categories: Category[];
  onOpen: (transaction: TransactionWithRelations) => void;
  onDelete: (transaction: TransactionWithRelations) => void;
}) {
  const quickAdd = useQuickAdd();
  const params = useSearchParams();
  const [tab, setTab] = useState<FlowKind>("expense");
  const { data: payday = initial?.payday, isError: paydayError, refetch: refetchPayday } = usePayday();

  const today = todayWIB();
  const cycle = payday
    ? resolveCalendar({ date: params.get("date"), cycle: params.get("cycle") }, today, payday)
    : undefined;
  const transactions = useCycleTransactions(
    cycle,
    initial && cycle?.start === initial.start && payday === initial.payday ? initial : undefined,
  );
  const rows = transactions.data;

  if ((paydayError && !payday) || (transactions.isError && !rows)) {
    return (
      <div role="alert" className="flex flex-col items-center gap-1 py-12 text-sm text-muted-foreground">
        Transaksi gagal dimuat
        <button
          type="button"
          onClick={() => (payday ? transactions.refetch() : refetchPayday())}
          className="flex h-11 items-center rounded-lg px-3 font-semibold text-foreground underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Coba lagi
        </button>
      </div>
    );
  }
  if (!cycle) return <CalendarSkeleton />;

  const { start, end, selected } = cycle;
  const calendar = rows && buildCalendar(rows, start, today, tab);
  const goTo = (next: string) =>
    replaceSearchParams({ date: null, cycle: next === cycle.currentStart ? null : next });

  const { label } = TABS.find((t) => t.kind === tab)!;
  const noun = label.toLowerCase();

  function addForDay(date: string) {
    quickAdd.openFor({
      date,
      type: tab === "income" ? "income" : "expense",
      categoryId:
        tab === "investment"
          ? categories.find((c) => c.type === "expense" && categoryKind(c.name) === "investasi")?.id
          : undefined,
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-2 -my-1 flex items-center justify-between gap-2">
        <button
          type="button"
          className={navButton}
          onClick={() => goTo(shiftCycle(start, -1))}
          disabled={!cycle.canPrev}
          aria-label="Siklus sebelumnya"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <div className="min-w-0 text-center" aria-live="polite">
          <h2 className="text-[17px] font-bold">{cycleShortRange(start)}</h2>
          <p className="text-xs text-muted-foreground">
            {cycle.isCurrent ? "Siklus ini" : "Siklus selesai"}
          </p>
        </div>
        <button
          type="button"
          className={navButton}
          onClick={() => goTo(shiftCycle(start, 1))}
          disabled={!cycle.canNext}
          aria-label="Siklus berikutnya"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <div role="group" aria-label="Jenis" className="grid grid-cols-3 gap-2">
        {TABS.map(({ kind, label, color }) => (
          <button
            key={kind}
            type="button"
            aria-pressed={kind === tab}
            onClick={() => setTab(kind)}
            className={cn(
              "h-14 min-w-0 rounded-[14px] border-[1.5px] bg-card px-2.5 text-left max-[359px]:px-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              kind === tab && "border-foreground",
            )}
          >
            <span className="block truncate text-xs text-muted-foreground max-[359px]:text-[11px]">
              {label}
            </span>
            {calendar ? (
              <FlowAmount
                kind={kind}
                amount={calendar.totals[kind]}
                format="rupiah-short"
                className={cn("mt-0.5 block truncate text-sm font-bold tracking-tight max-[359px]:text-xs", color)}
              />
            ) : (
              <Skeleton className="mt-1.5 h-4 w-16" />
            )}
          </button>
        ))}
      </div>

      <div>
        <div
          aria-hidden
          className="grid grid-cols-7 gap-[5px] px-1 text-center text-xs text-muted-foreground"
        >
          {WEEKDAYS.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        {/* The padding keeps the selected day's outline inside the page's clipped edges */}
        <ol
          aria-label={`${label} per hari, ${cycleShortRange(start)}`}
          aria-busy={!calendar}
          className="grid grid-cols-7 gap-[5px] px-1 py-1.5"
        >
          {/* Empty cells so payday lands under its own weekday */}
          {Array.from({ length: weekdayMondayFirst(start) }, (_, i) => (
            <li key={`pad-${i}`} aria-hidden />
          ))}
          {(calendar?.days ?? buildCalendar([], start, today, tab).days).map((day, i) => (
            <li key={day.date}>
              {calendar ? (
                <DayCell
                  day={day}
                  tab={tab}
                  noun={noun}
                  // The month is named where it starts
                  withMonth={i === 0 || day.date.endsWith("-01")}
                  selected={day.date === selected}
                  onSelect={() => replaceSearchParams({ date: day.date, cycle: null })}
                />
              ) : (
                <Skeleton className="h-12 rounded-[13px]" />
              )}
            </li>
          ))}
        </ol>

        <div className="mt-1 flex min-h-5 items-center justify-between gap-3 px-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            Sedikit
            {LEVELS.map((level) => (
              <span
                key={level}
                aria-hidden
                className="size-3.5 rounded-[4px]"
                style={{ backgroundColor: levelColor(tab, level) }}
              />
            ))}
            Banyak
          </span>
          {calendar && (
            <span className="font-semibold text-foreground/80">
              {tab === "expense"
                ? `${calendar.emptyDays || "Tidak ada"} hari kosong`
                : calendar.filledDays > 0
                  ? `${calendar.filledDays} hari ada ${noun}`
                  : `Tidak ada ${noun}`}
            </span>
          )}
        </div>
      </div>

      {!rows ? (
        <Skeleton className="h-36 rounded-2xl" />
      ) : selected && selected >= start && selected <= end ? (
        <SelectedDay
          date={selected}
          today={today}
          tab={tab}
          noun={noun}
          items={rows.filter((row) => row.date === selected && rowKind(row) === tab)}
          onOpen={onOpen}
          onDelete={onDelete}
          onAdd={() => addForDay(selected)}
        />
      ) : (
        <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
          Ketuk tanggal untuk melihat transaksinya
        </p>
      )}
    </div>
  );
}

function DayCell({
  day,
  tab,
  noun,
  withMonth,
  selected,
  onSelect,
}: {
  day: CalendarDay;
  tab: FlowKind;
  noun: string;
  withMonth: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { isHidden } = useHideNominal();
  const name = formatDateId(day.date, false);
  const number = (
    <span
      className={cn(
        "leading-[17px] font-bold whitespace-nowrap",
        withMonth ? "text-xs tracking-tight max-[359px]:text-[10px]" : "text-sm",
      )}
    >
      {withMonth ? name : Number(day.date.slice(8))}
    </span>
  );
  const cell = "relative flex h-12 w-full flex-col items-center justify-center gap-px rounded-[13px]";

  // Nothing to see or add yet
  if (day.status === "future") {
    return <div className={cn(cell, "text-muted-foreground/60")}>{number}</div>;
  }

  const filled = day.level > 0;
  // Read out with the full amount, unless amounts are hidden
  const amountLabel = !filled ? `tidak ada ${noun}` : isHidden ? `ada ${noun}` : `${noun} ${formatRupiah(day.amount)}`;
  const isToday = day.status === "today";
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-current={isToday ? "date" : undefined}
      aria-label={`${dayNameId(day.date)}, ${name}, ${amountLabel}`}
      className={cn(
        cell,
        "outline-foreground transition-transform active:scale-95 focus-visible:ring-2 focus-visible:ring-ring",
        !filled && "border bg-card text-muted-foreground",
        selected ? "outline-2 outline-offset-2" : "focus-visible:outline-none",
      )}
      style={
        filled
          ? { backgroundColor: levelColor(tab, day.level), color: `var(--day-text-${day.level})` }
          : undefined
      }
    >
      {number}
      {filled && (
        <Nominal
          value={day.amount}
          format="short"
          className="text-[11px] leading-[13px] font-medium tracking-tight max-[359px]:text-[10px]"
        />
      )}
      {isToday && (
        <span
          aria-hidden
          className={cn(
            "absolute top-1 right-1 size-1.5 rounded-full",
            filled ? "bg-current" : "bg-foreground",
          )}
        />
      )}
    </button>
  );
}

function SelectedDay({
  date,
  today,
  tab,
  noun,
  items,
  onOpen,
  onDelete,
  onAdd,
}: {
  date: string;
  today: string;
  tab: FlowKind;
  noun: string;
  items: TransactionWithRelations[];
  onOpen: (transaction: TransactionWithRelations) => void;
  onDelete: (transaction: TransactionWithRelations) => void;
  onAdd: () => void;
}) {
  const title = shortDayLabel(date, today);

  if (items.length === 0) {
    return (
      <DayCard title={title}>
        <div className="flex flex-col items-center px-4 pt-5 pb-4.5 text-center">
          <p className="text-[15px] font-semibold">Tidak ada {noun} tercatat</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Lupa catat? Masih bisa ditambahkan sekarang.
          </p>
          <button
            type="button"
            onClick={onAdd}
            className="mt-3.5 h-11 rounded-[13px] bg-foreground px-4.5 text-sm font-bold text-background transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Catat untuk {formatDateId(date, false)}
          </button>
        </div>
      </DayCard>
    );
  }

  return (
    <DayCard
      title={title}
      aside={
        <>
          <span className="font-normal text-muted-foreground">{items.length} transaksi</span>
          <FlowAmount
            kind={tab}
            amount={items.reduce((sum, item) => sum + Number(item.amount), 0)}
            className={TABS.find((t) => t.kind === tab)!.color}
          />
        </>
      }
    >
      <TransactionRows items={items} onOpen={onOpen} onDelete={onDelete} />
    </DayCard>
  );
}
