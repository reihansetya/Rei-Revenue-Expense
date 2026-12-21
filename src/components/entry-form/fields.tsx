"use client";

import { useRef } from "react";
import { CalendarDays, X } from "lucide-react";
import { NumericFormat } from "react-number-format";
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Kbd } from "@/components/ui/kbd";
import { addDays } from "@/lib/cycle";
import { cn, todayWIB } from "@/lib/utils";
import { entryDateLabel } from "@/lib/wallet-order";
import { FieldLabel } from "./form-ui";

// Pieces shared by the add/edit sheets (Catat transaksi, Transfer): the drawer shell,
// header, amount with quick buttons, date chips, note and the sticky footer.

// ─── Shell ───────────────────────────────────────────────────────────────────

/** Bottom sheet on phones (swipe down, backdrop, ×), side drawer on desktop (also Esc).
 *  The children mount each time the drawer opens, so every opening starts fresh. */
export function EntryDrawer({
  open,
  isDesktop,
  initialFocus,
  onCloseRequest,
  children,
}: {
  open: boolean;
  isDesktop: boolean;
  initialFocus?: React.RefObject<HTMLElement | null>;
  // 'close-press' (×), 'escape-key', 'outside-press' (backdrop), 'swipe', ...
  onCloseRequest: (reason: string) => void;
  children: React.ReactNode;
}) {
  return (
    <Drawer
      open={open}
      onOpenChange={(next, details) => {
        if (!next) onCloseRequest(details.reason);
      }}
      swipeDirection={isDesktop ? "right" : "down"}
    >
      <DrawerContent
        initialFocus={initialFocus}
        overlayClassName="bg-black/55 supports-backdrop-filter:backdrop-blur-none md:bg-black/45"
        className={cn(
          "border-border/80 bg-popover",
          "data-[swipe-direction=down]:rounded-t-3xl",
          "data-[swipe-direction=right]:w-120 data-[swipe-direction=right]:max-w-full data-[swipe-direction=right]:rounded-none",
        )}
      >
        {children}
      </DrawerContent>
    </Drawer>
  );
}

export function SheetHandle() {
  return (
    <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/40" />
  );
}

/** Phones: a list (wallets, favorites) replacing the form inside the same, shorter sheet */
export function SheetPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex max-h-[69vh] min-h-0 flex-col">
      <SheetHandle />
      <DrawerTitle className="sr-only">{title}</DrawerTitle>
      {children}
    </div>
  );
}

/** Desktop: a list floating beside the drawer while the form stays visible. Absolute to the
 *  drawer popup (the nearest positioned box), so it isn't clipped */
export function SidePanel({
  label,
  height,
  children,
}: {
  label: string;
  height?: number;
  children: React.ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-label={label}
      className="absolute right-[calc(100%+12px)] bottom-14 flex max-h-[calc(100dvh-7rem)] w-97.5 flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl shadow-black/40"
      style={{ height }}
    >
      {children}
    </div>
  );
}

export function SheetHeader({
  title,
  isDesktop,
  hints,
}: {
  title: string;
  isDesktop: boolean;
  // Desktop only: the keyboard hints under the title
  hints?: React.ReactNode;
}) {
  return (
    <>
      {!isDesktop && <SheetHandle />}
      <div
        className={cn(
          "flex shrink-0 items-start justify-between gap-3",
          isDesktop ? "px-6 pt-5 pb-3" : "px-4 pt-2 pb-1",
        )}
      >
        <div className={cn("min-w-0", !isDesktop && "pt-2.5")}>
          <DrawerTitle className="text-lg font-bold text-foreground">{title}</DrawerTitle>
          {isDesktop && hints && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {hints}
            </p>
          )}
        </div>
        <DrawerClose
          aria-label="Tutup"
          className={cn(
            "flex shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isDesktop ? "size-10 rounded-xl border" : "-mr-1.5 size-11 rounded-full",
          )}
        >
          <X className="size-5" aria-hidden />
        </DrawerClose>
      </div>
    </>
  );
}

/** The scrolling middle of the sheet, between the header and the sticky footer */
export function SheetBody({ isDesktop, children }: { isDesktop: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        // shrink-0: in an overflowing flex column the fields would otherwise be squeezed
        "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain *:shrink-0",
        isDesktop ? "gap-5 px-6 pt-1 pb-6" : "gap-4 px-4 pt-1 pb-6",
      )}
    >
      {children}
    </div>
  );
}

export function SheetFooter({
  isDesktop,
  summary,
  isSaving,
  disabled = false,
  // "Simpan & catat lagi"; left out in edit mode
  secondaryLabel,
  onSecondary,
}: {
  isDesktop: boolean;
  summary: React.ReactNode;
  isSaving: boolean;
  disabled?: boolean;
  secondaryLabel?: React.ReactNode;
  onSecondary?: () => void;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-2.5 border-t bg-popover pt-3",
        isDesktop ? "px-6 pb-5" : "px-4 pb-[calc(22px+env(safe-area-inset-bottom))]",
      )}
    >
      {summary}
      <div
        className={cn(
          "grid gap-2",
          secondaryLabel ? "grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]" : "grid-cols-1",
        )}
      >
        {secondaryLabel && (
          <button
            type="button"
            disabled={isSaving || disabled}
            onClick={onSecondary}
            className="h-12.5 rounded-[14px] border text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 md:h-11.5"
          >
            {secondaryLabel}
          </button>
        )}
        <button
          type="submit"
          disabled={isSaving || disabled}
          aria-keyshortcuts={isDesktop ? "Control+Enter" : undefined}
          className="flex h-12.5 items-center justify-center gap-2 rounded-[14px] bg-foreground text-[15px] font-bold text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover disabled:opacity-50 md:h-11.5"
        >
          {isSaving ? "Menyimpan..." : "Simpan"}
          {isDesktop && !isSaving && (
            <Kbd className="border-background/20 bg-background/10 text-background/70">Ctrl ↵</Kbd>
          )}
        </button>
      </div>
    </div>
  );
}

// ─── Fields ──────────────────────────────────────────────────────────────────

export interface QuickAmount {
  label: string;
  aria: string;
  apply: (n: number) => number;
  disabled?: boolean;
  className?: string;
}

const ACCENTS = {
  rose: "focus-within:border-rose-500 [&_input]:caret-rose-500",
  emerald: "focus-within:border-emerald-500 [&_input]:caret-emerald-500",
  sky: "focus-within:border-sky-500 [&_input]:caret-sky-500",
};

export function AmountField({
  inputRef,
  value,
  onChange,
  accent,
  quickAmounts,
  invalid = false,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: number;
  onChange: (next: number | ((n: number) => number)) => void;
  accent: keyof typeof ACCENTS;
  quickAmounts: QuickAmount[];
  // Red border, e.g. more than the source wallet holds
  invalid?: boolean;
}) {
  return (
    <div>
      <FieldLabel htmlFor="amount">Jumlah</FieldLabel>
      <div
        className={cn(
          "flex items-baseline gap-2 rounded-[14px] border-[1.5px] bg-background/60 px-3.5 py-2 transition-colors",
          invalid ? "border-rose-500/70 [&_input]:caret-rose-500" : ACCENTS[accent],
        )}
      >
        <span className="text-[15px] font-bold text-muted-foreground" aria-hidden>
          Rp
        </span>
        <NumericFormat
          id="amount"
          getInputRef={inputRef}
          inputMode="numeric"
          autoComplete="off"
          thousandSeparator="."
          decimalSeparator=","
          decimalScale={0}
          allowNegative={false}
          placeholder="0"
          aria-invalid={invalid || undefined}
          value={value > 0 ? value : ""}
          onValueChange={({ floatValue }) => onChange(floatValue ?? 0)}
          className="h-8.5 w-full min-w-0 bg-transparent text-[26px] leading-[1.3] font-extrabold tracking-[-0.6px] tabular-nums outline-none placeholder:text-muted-foreground/50"
        />
      </div>
      <div className="mt-1.5 flex gap-1.5">
        {quickAmounts.map((q) => (
          <button
            key={q.label}
            type="button"
            aria-label={q.aria}
            disabled={q.disabled}
            // Keep focus (and the phone keyboard) on the amount
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onChange((n) => q.apply(n))}
            className={cn(
              "h-8 flex-1 truncate rounded-[9px] border bg-muted/50 px-1 text-xs font-semibold text-foreground/85 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 disabled:hover:bg-muted/50",
              q.className,
            )}
          >
            {q.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const chipClass = (active: boolean) =>
  cn(
    "h-11 rounded-xl text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10",
    active
      ? "border-[1.5px] border-foreground bg-foreground font-bold text-background"
      : "border bg-muted/50 text-foreground/85 hover:bg-muted",
  );

/** Hari ini / Kemarin / Pilih tanggal (the native date picker) */
export function DateField({
  value,
  onChange,
  isDesktop,
}: {
  value: string;
  onChange: (date: string) => void;
  isDesktop: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const today = todayWIB();
  const yesterday = addDays(today, -1);
  const isCustom = value !== today && value !== yesterday;

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
      input.click();
    }
  }

  return (
    <div className="min-w-0">
      <FieldLabel id="date-label">Tanggal</FieldLabel>
      <div role="group" aria-labelledby="date-label" className="flex gap-1.5">
        <button
          type="button"
          aria-pressed={value === today}
          onClick={() => onChange(today)}
          className={cn(chipClass(value === today), "flex-1")}
        >
          Hari ini
        </button>
        <button
          type="button"
          aria-pressed={value === yesterday}
          onClick={() => onChange(yesterday)}
          className={cn(chipClass(value === yesterday), "flex-1")}
        >
          Kemarin
        </button>
        <button
          type="button"
          aria-pressed={isCustom}
          aria-label={isCustom ? `Tanggal ${entryDateLabel(value, today)}, ganti` : "Pilih tanggal"}
          onClick={openPicker}
          className={cn(
            chipClass(isCustom),
            "flex items-center justify-center gap-1.5",
            isDesktop && !isCustom ? "w-10 shrink-0" : "flex-[1.3] px-2",
          )}
        >
          <CalendarDays
            className={cn("size-3.75 shrink-0", !isCustom && "text-muted-foreground")}
            aria-hidden
          />
          {(!isDesktop || isCustom) && (
            <span className="truncate">
              {isCustom ? entryDateLabel(value, today) : "Pilih tanggal"}
            </span>
          )}
        </button>
        <input
          ref={inputRef}
          type="date"
          tabIndex={-1}
          aria-hidden
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="pointer-events-none absolute size-px opacity-0"
        />
      </div>
    </div>
  );
}

export function NoteField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (note: string) => void;
  placeholder: string;
}) {
  return (
    <div className="min-w-0">
      <FieldLabel
        htmlFor="description"
        right={<span className="text-[11px] text-muted-foreground">opsional</span>}
      >
        Catatan
      </FieldLabel>
      <input
        id="description"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        // 16px on phones: iOS zooms into smaller inputs
        className="h-12 w-full rounded-xl border bg-muted/50 px-3.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 md:h-10 md:text-sm"
      />
    </div>
  );
}
