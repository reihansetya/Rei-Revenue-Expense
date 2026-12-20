"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Active bar for a chart: hover (mouse), tap (touch) or focus (keyboard).
 * Leaving the chart with the mouse or tapping outside it clears the selection.
 * The chart shows the active bar's details in a fixed panel under the plot,
 * so nothing floats over other content on a narrow phone screen.
 */
export function useChartHover() {
  const [active, setActive] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (active == null) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [active]);

  const containerProps = {
    ref: containerRef,
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setActive(null);
    },
  };

  const barProps = (index: number) => ({
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setActive(index);
    },
    onClick: () => setActive(index),
    onFocus: () => setActive(index),
    onBlur: () => setActive((current) => (current === index ? null : current)),
  });

  return { active, containerProps, barProps };
}

/** One labelled figure in a chart's detail panel */
export function DetailFigure({
  swatch,
  label,
  children,
  className,
}: {
  swatch?: string;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {swatch && <span aria-hidden className={cn("size-2 shrink-0 rounded-[2px]", swatch)} />}
        {label}
      </p>
      <p className={cn("mt-0.5 truncate text-[13px] font-semibold tabular-nums", className)}>{children}</p>
    </div>
  );
}
