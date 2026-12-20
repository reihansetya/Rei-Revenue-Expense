"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface CycleNavProps {
  label: string; // "28 Nov – 27 Des"
  isCurrent: boolean;
  dayIndex: number;
  totalDays: number;
  daysLeft: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

const navButton =
  "flex size-11 shrink-0 items-center justify-center rounded-xl border bg-card transition-colors hover:bg-muted disabled:pointer-events-none disabled:text-muted-foreground/60";

export function CycleNav({ label, isCurrent, dayIndex, totalDays, daysLeft, canPrev, canNext, onPrev, onNext }: CycleNavProps) {
  const subtitle = isCurrent
    ? `Hari ke-${dayIndex} dari ${totalDays} · ${daysLeft === 1 ? "Gajian besok" : `${daysLeft} hari lagi gajian`}`
    : `Siklus selesai · ${totalDays} hari`;

  return (
    <div className="flex items-center justify-between gap-3">
      <button type="button" className={navButton} onClick={onPrev} disabled={!canPrev} aria-label="Siklus sebelumnya">
        <ChevronLeft className="size-4" aria-hidden />
      </button>
      <div className="min-w-0 text-center" aria-live="polite">
        <h1 className="text-[15px] font-semibold">{label}</h1>
        <p className={cn("mt-0.5 text-xs text-muted-foreground")}>{subtitle}</p>
      </div>
      <button type="button" className={navButton} onClick={onNext} disabled={!canNext} aria-label="Siklus berikutnya">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}
