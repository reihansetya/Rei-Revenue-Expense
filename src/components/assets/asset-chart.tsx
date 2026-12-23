"use client";

import { useId, useState } from "react";
import { useHideNominal } from "@/components/providers/hide-nominal-provider";
import { dayLabel } from "@/lib/asset-history";
import { addDays } from "@/lib/cycle";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Same height as the chart with its date labels, for what is shown in its place */
export const CHART_AREA_CLASS = "h-[164px]";

const KEY_STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageUp: -30, PageDown: 30 };

/**
 * Area chart with one point per day. Press, drag or use the arrow keys to read a day; the
 * parent shows that day's figures above the chart and gets null again on release.
 */
export function AssetChart({
  start,
  today,
  values,
  active,
  onActiveChange,
}: {
  /** Date of the first value */
  start: string;
  today: string;
  values: number[];
  active: number | null;
  onActiveChange: (index: number | null) => void;
}) {
  const { isHidden } = useHideNominal();
  const gradientId = useId();
  const [pressed, setPressed] = useState(false);

  const last = values.length - 1;
  const min = Math.min(...values);
  const max = Math.max(...values);
  // 0-100 in both directions, stretched to the box. Some air above and below the line.
  const x = (index: number) => (last > 0 ? (index / last) * 100 : 100);
  const y = (value: number) => (max === min ? 50 : 92 - ((value - min) / (max - min)) * 84);

  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(3)} ${y(v).toFixed(3)}`).join("");
  const shown = active ?? last;
  const dateAt = (index: number) => dayLabel(addDays(start, index), today);

  function pick(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    onActiveChange(Math.round(ratio * last));
  }

  function release() {
    setPressed(false);
    onActiveChange(null);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    let next: number;
    if (e.key in KEY_STEPS) next = shown + KEY_STEPS[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    onActiveChange(Math.min(last, Math.max(0, next)));
  }

  return (
    <div className="select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Grafik total aset per hari"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={shown}
        aria-valuetext={`${dateAt(shown)}: ${isHidden ? "nominal disembunyikan" : formatRupiah(values[shown])}`}
        // pan-y: a sideways drag reads the chart, an up/down one still scrolls the page
        className="relative h-32 touch-pan-y rounded-sm text-foreground outline-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setPressed(true);
          pick(e);
        }}
        onPointerMove={(e) => {
          if (pressed || e.pointerType === "mouse") pick(e);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={release}
        onKeyDown={onKeyDown}
        onBlur={release}
      >
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          fill="none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.32" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 33.3, 66.6].map((top) => (
            <line
              key={top}
              x1="0"
              x2="100"
              y1={top}
              y2={top}
              className="stroke-border"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={`${line}L100 100L${x(0)} 100Z`} fill={`url(#${gradientId})`} />
          {/* Value at the start of the period */}
          <line
            x1="0"
            x2="100"
            y1={y(values[0])}
            y2={y(values[0])}
            className="stroke-muted-foreground"
            strokeDasharray="2 5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={line}
            stroke="currentColor"
            strokeOpacity="0.85"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {active != null && (
          <span
            aria-hidden
            className="absolute inset-y-0 w-px -translate-x-1/2 bg-muted-foreground"
            style={{ left: `${x(shown)}%` }}
          />
        )}
        <span
          aria-hidden
          className="absolute size-2.5 -translate-1/2 rounded-full bg-foreground ring-4 ring-foreground/20"
          style={{ left: `${x(shown)}%`, top: `${y(values[shown])}%` }}
        />
      </div>
      <div aria-hidden className="mt-3 flex h-6 items-start justify-between text-xs text-muted-foreground">
        <span>{dateAt(0)}</span>
        <span>{dateAt(Math.round(last / 2))}</span>
        <span>{dateAt(last)}</span>
      </div>
    </div>
  );
}

/** A row of options of which one is chosen, e.g. the periods under the chart */
export function OptionRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className,
  optionClassName,
  activeClassName,
}: {
  label: string;
  options: { key: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  optionClassName?: string;
  activeClassName: string;
}) {
  return (
    <div role="group" aria-label={label} className={className}>
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === value}
          onClick={() => onChange(option.key)}
          className={cn(
            "whitespace-nowrap font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            optionClassName,
            option.key === value ? activeClassName : "text-muted-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
