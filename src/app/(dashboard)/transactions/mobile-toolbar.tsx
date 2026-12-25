"use client";

import { useEffect, useRef, useState } from "react";
import {
  Calendar,
  CalendarDays,
  Check,
  ChevronDown,
  Download,
  List,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HideNominalToggle } from "@/components/ui/hide-nominal-toggle";
import { formatDateId } from "@/lib/cycle";
import { replaceSearchParams } from "@/lib/url";
import { cn } from "@/lib/utils";
import { DateRangePicker } from "./date-range-picker";
import type { FilterState } from "./filter-bar";

const SEARCH_DELAY_MS = 300;

const iconButton =
  "relative flex size-12 shrink-0 items-center justify-center rounded-[14px] border bg-card transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50";

type PeriodChange = Pick<FilterState, "period" | "customStartDate" | "customEndDate">;

const views = [
  { calendar: false, label: "Tampilan daftar", icon: List },
  { calendar: true, label: "Tampilan kalender", icon: Calendar },
];

/** Phones, beside the page title: list or calendar, hide amounts, add */
export function ToolbarActions({
  calendar,
  onAddClick,
}: {
  // The view on screen
  calendar: boolean;
  onAddClick: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 max-[359px]:gap-0.5">
      <div role="group" aria-label="Tampilan" className="flex rounded-[13px] border bg-card p-0.5">
        {views.map((view) => {
          const active = view.calendar === calendar;
          return (
            <button
              key={view.label}
              type="button"
              aria-label={view.label}
              aria-pressed={active}
              // In place: "back" leaves the page, whatever was looked at here
              onClick={() => replaceSearchParams({ view: view.calendar ? "calendar" : null })}
              className={cn(
                "flex size-10 items-center justify-center rounded-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-[359px]:w-9",
                active ? "bg-foreground text-background" : "text-muted-foreground",
              )}
            >
              <view.icon className="size-[19px]" aria-hidden />
            </button>
          );
        })}
      </div>
      <span className="flex [&_svg]:size-5 [&>button]:size-11 max-[359px]:[&>button]:w-9">
        <HideNominalToggle />
      </span>
      <button
        type="button"
        onClick={onAddClick}
        aria-label="Catat transaksi"
        className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Plus className="size-6" aria-hidden />
      </button>
    </div>
  );
}

/** Phones: page title with the period under it, hide amounts, add, search, filter, export */
export function MobileToolbar({
  filters,
  monthOptions,
  activeCount,
  onSearch,
  onPeriod,
  onFilterClick,
  onAddClick,
  onExportClick,
  exporting,
}: {
  filters: FilterState;
  monthOptions: { key: string; label: string }[];
  // Number on the filter button
  activeCount: number;
  onSearch: (search: string) => void;
  onPeriod: (change: PeriodChange) => void;
  onFilterClick: () => void;
  onAddClick: () => void;
  onExportClick: () => void;
  exporting: boolean;
}) {
  const [search, setSearch] = useState(filters.search);
  const [pickingDates, setPickingDates] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const periods = [
    { key: "current", label: "Bulan ini" },
    { key: "last", label: "Bulan lalu" },
    // The first two are this month and last month
    ...monthOptions.slice(2),
  ];
  const { period, customStartDate: start, customEndDate: end } = filters;
  const range =
    start && end
      ? start === end
        ? formatDateId(start)
        : `${formatDateId(start, false)} – ${formatDateId(end, false)}`
      : "Semua tanggal";
  const periodLabel =
    period === "custom" ? range : (periods.find((p) => p.key === period)?.label ?? period);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">Transaksi</h1>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Periode: ${periodLabel}`}
              // The invisible ::after makes the tap area 44px tall
              className="relative flex max-w-full items-center gap-1.5 rounded text-[15px] text-muted-foreground after:absolute after:-inset-x-2 after:-top-1.5 after:-bottom-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate">{periodLabel}</span>
              <ChevronDown className="size-4 shrink-0" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              {periods.map((p) => (
                <DropdownMenuItem
                  key={p.key}
                  className="min-h-11 justify-between"
                  onClick={() => {
                    setPickingDates(false);
                    onPeriod({
                      period: p.key,
                      customStartDate: undefined,
                      customEndDate: undefined,
                    });
                  }}
                >
                  {p.label}
                  {p.key === period && <Check className="size-4" aria-label="Terpilih" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem
                className="min-h-11 justify-between"
                onClick={() => setPickingDates(true)}
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="size-4" aria-hidden />
                  Pilih tanggal
                </span>
                {period === "custom" && <Check className="size-4" aria-label="Terpilih" />}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <ToolbarActions calendar={false} onAddClick={onAddClick} />
      </div>

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Cari transaksi"
            placeholder="Cari transaksi"
            value={search}
            onChange={(e) => {
              const value = e.target.value;
              setSearch(value);
              clearTimeout(searchTimer.current);
              searchTimer.current = setTimeout(() => onSearch(value), SEARCH_DELAY_MS);
            }}
            // 16px: iOS zooms into smaller inputs
            className="h-12 w-full rounded-[14px] border bg-card pr-3 pl-11 text-base outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 focus:ring-inset"
          />
        </div>
        <button
          type="button"
          onClick={onFilterClick}
          aria-haspopup="dialog"
          aria-label={activeCount > 0 ? `Filter, ${activeCount} aktif` : "Filter"}
          className={iconButton}
        >
          <SlidersHorizontal className="size-5" aria-hidden />
          {activeCount > 0 && (
            <span
              aria-hidden
              className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-flow-in px-1 text-xs font-bold text-emerald-950"
            >
              {activeCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onExportClick}
          disabled={exporting}
          aria-label="Unduh CSV"
          className={iconButton}
        >
          {exporting ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <Download className="size-5" aria-hidden />
          )}
        </button>
      </div>

      {/* The period only changes once a range is applied */}
      {pickingDates && (
        <DateRangePicker
          onApply={(from, to) => {
            onPeriod({ period: "custom", customStartDate: from, customEndDate: to });
            setPickingDates(false);
          }}
          onClose={() => setPickingDates(false)}
        />
      )}
    </div>
  );
}
