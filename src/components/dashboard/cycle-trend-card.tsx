"use client";

import { Nominal } from "@/components/ui/formatted-currency";
import { cn } from "@/lib/utils";
import { BerandaCard, BerandaCardHeader, Swatch } from "./beranda-card";
import { DetailFigure, useChartHover } from "./chart-tooltip";

interface TrendPoint {
  start: string;
  month: string;
  fullLabel: string;
  range: string; // "28 Nov – 27 Des"
  hasData: boolean;
  selected: boolean;
  income: number;
  expense: number;
  investment: number;
  net: number;
}

interface CycleTrendCardProps {
  data: TrendPoint[];
  /** The cycle shown on the page, for the detail panel when no bar is picked */
  current: { range: string; income: number; expense: number; investment: number; net: number; isCurrent: boolean };
}

const MAX_BAR_PX = 132; // tallest bar inside the 150px plot

export function CycleTrendCard({ data, current }: CycleTrendCardProps) {
  const max = Math.max(...data.map((d) => Math.max(d.income, d.expense + d.investment)), 1);
  const px = (value: number) => Math.round((value / max) * MAX_BAR_PX);
  const anySelected = data.some((d) => d.selected);
  const { active, containerProps, barProps } = useChartHover();
  const activePoint = active != null ? data[active] : null;

  // Detail panel: the picked bar, otherwise the cycle shown on the page
  const detail = activePoint
    ? { title: activePoint.range, ...activePoint }
    : { title: `${current.isCurrent ? "Siklus ini" : "Siklus terpilih"} · ${current.range}`, hasData: true, ...current };

  return (
    <BerandaCard>
      <BerandaCardHeader
        title="Per siklus"
        aside={<span className="text-xs text-muted-foreground">{data.length} siklus terakhir</span>}
      />

      <div className="flex gap-3.5 text-[11px] text-foreground/80">
        <span className="flex items-center gap-1.5">
          <Swatch className="bg-flow-in" />
          Masuk
        </span>
        <span className="flex items-center gap-1.5">
          <Swatch className="bg-flow-out" />
          Pengeluaran
        </span>
        <span className="flex items-center gap-1.5">
          <Swatch className="bg-flow-invest" />
          Investasi
        </span>
      </div>

      <div>
        <div
          className="grid h-[150px] border-b"
          style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
          role="group"
          aria-label={`Pemasukan, pengeluaran dan investasi ${data.length} siklus terakhir. Pilih siklus untuk detail.`}
          {...containerProps}
        >
          {data.map((d, i) => {
            const highlighted = active != null ? active === i : anySelected ? d.selected : false;
            return (
              <button
                key={d.start}
                type="button"
                aria-label={d.fullLabel}
                aria-pressed={active === i}
                className="flex h-full items-end justify-center rounded-t-md outline-none focus-visible:bg-muted/60"
                {...barProps(i)}
              >
                <span className={cn("flex items-end gap-[3px] transition-opacity", !highlighted && "opacity-55")}>
                  <span className="w-3.5 rounded-t bg-flow-in" style={{ height: px(d.income) }} />
                  <span className="flex w-3.5 flex-col">
                    {d.investment > 0 && (
                      <span className="rounded-t bg-flow-invest" style={{ height: px(d.investment) }} />
                    )}
                    <span
                      className={cn("bg-flow-out", d.investment === 0 && "rounded-t")}
                      style={{ height: px(d.expense) }}
                    />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 grid" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
          {data.map((d, i) => (
            <div key={d.start} className="text-center">
              <p
                className={cn(
                  "text-[11px]",
                  d.selected || active === i ? "font-bold text-foreground" : "text-muted-foreground",
                )}
              >
                {d.month}
              </p>
              <p
                className={cn(
                  "mt-0.5 text-[10px]",
                  !d.hasData ? "text-muted-foreground" : d.net < 0 ? "text-flow-out-fg" : "text-flow-in-fg",
                )}
              >
                {d.hasData ? <Nominal value={d.net} format="millions" /> : "–"}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Detail of the picked cycle (or the one on the page); fixed size so the card never jumps */}
      <div className="rounded-xl bg-background px-3 py-2.5" aria-live="polite">
        <p className="text-xs font-semibold">{detail.title}</p>
        {detail.hasData ? (
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2">
            <DetailFigure swatch="bg-flow-in" label="Masuk" className="text-flow-in-fg">
              <Nominal value={detail.income} />
            </DetailFigure>
            <DetailFigure swatch="bg-flow-out" label="Pengeluaran" className="text-flow-out-fg">
              <Nominal value={detail.expense} />
            </DetailFigure>
            <DetailFigure swatch="bg-flow-invest" label="Investasi" className="text-flow-invest-fg">
              <Nominal value={detail.investment} />
            </DetailFigure>
            <DetailFigure label="Sisa bersih" className={detail.net < 0 ? "text-flow-out-fg" : "text-flow-in-fg"}>
              <Nominal value={detail.net} signed />
            </DetailFigure>
          </div>
        ) : (
          <p className="mt-2 flex h-[82px] items-center text-xs text-muted-foreground">
            Belum ada transaksi di siklus ini
          </p>
        )}
        <p className="mt-2 text-[10px] text-muted-foreground">
          {activePoint
            ? "Ketuk di luar grafik untuk kembali"
            : "Ketuk atau arahkan ke batang untuk lihat siklus lain"}
        </p>
      </div>
    </BerandaCard>
  );
}
