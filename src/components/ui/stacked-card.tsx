"use client"

import { cn } from "@/lib/utils"

// Wallet-style cards that tuck under each other. Render them in a
// <StackedCardList>, passing each card its position as `index` (later cards
// overlap earlier ones). Tapping a card toggles `expanded`, which reveals `children`
// (its actions). Used by Tagihan and Dompet.

export function StackedCardList({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col", className)} {...props} />
}

export function StackedCard({
  id,
  index,
  color,
  muted = false,
  expanded,
  onToggle,
  leading,
  title,
  subtitle,
  amount,
  badge,
  children,
}: {
  id: string
  index: number
  color: string
  // Neutral card (e.g. a paid bill) instead of the colored one
  muted?: boolean
  expanded: boolean
  onToggle: () => void
  leading: React.ReactNode
  title: React.ReactNode
  subtitle?: React.ReactNode
  amount: React.ReactNode
  badge?: React.ReactNode
  children?: React.ReactNode
}) {
  const panelId = `stacked-card-${id}`

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl shadow-[0_-8px_20px_-10px_rgba(0,0,0,0.45)]",
        index > 0 && "-mt-4",
        muted ? "border bg-card text-foreground" : "text-white"
      )}
      style={{
        zIndex: index + 1,
        ...(muted
          ? {}
          : {
              // Darker toward the corner so white text stays readable on light colors
              backgroundImage: `linear-gradient(135deg, ${color} 0%, color-mix(in oklab, ${color} 62%, black) 100%)`,
            }),
      }}
      data-muted={muted || undefined}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="flex w-full items-center gap-3 px-4 pt-3.5 pb-7 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
      >
        {leading}
        {/* Truncated while stacked so cards stay one height; full text once opened */}
        <span className="min-w-0 flex-1">
          <span className={cn("block font-semibold", expanded ? "break-words" : "truncate")}>
            {title}
          </span>
          {subtitle && (
            <span
              className={cn(
                "block text-xs",
                expanded ? "break-words" : "truncate",
                muted ? "text-muted-foreground" : "text-white/80"
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="font-semibold tabular-nums">{amount}</span>
          {badge}
        </span>
      </button>

      {/* Always mounted so it can animate: grid rows 0fr→1fr eases the height open,
          and `inert` keeps the hidden actions out of tab order and screen readers. */}
      <div
        id={panelId}
        inert={!expanded}
        className={cn(
          "grid transition-[grid-template-rows,margin-top] duration-300 ease-out motion-reduce:transition-none",
          expanded ? "-mt-5 grid-rows-[1fr]" : "mt-0 grid-rows-[0fr]"
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={cn(
              "space-y-3 px-4 pt-1 pb-7 transition-[opacity,translate] duration-300 ease-out motion-reduce:transition-none",
              expanded ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
            )}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

// Small pill under the amount; pass the colors that suit the card via className
export function StackedCardBadge({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", className)}
      {...props}
    />
  )
}

// Icon tile on the left: white on colored cards, background-colored on muted ones
export function StackedCardIcon({
  muted = false,
  className,
  ...props
}: React.ComponentProps<"span"> & { muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl text-2xl shadow-sm",
        muted ? "bg-background" : "bg-white/95",
        className
      )}
      {...props}
    />
  )
}

// Action button inside an expanded card, readable on both colored and muted cards
export function stackedActionClass(muted: boolean, primary = false) {
  if (primary) {
    return muted ? "h-10 flex-1 font-semibold" : "h-10 flex-1 font-semibold bg-white text-black hover:bg-white/90"
  }
  return muted
    ? "h-10 w-10"
    : "h-10 w-10 bg-white/15 text-white hover:bg-white/25 hover:text-white"
}
