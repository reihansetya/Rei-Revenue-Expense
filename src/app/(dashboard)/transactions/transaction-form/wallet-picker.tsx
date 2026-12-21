"use client";

import { useRef, useState } from "react";
import { Check, ChevronLeft, Lock, Search } from "lucide-react";
import { Nominal } from "@/components/ui/formatted-currency";
import { cn } from "@/lib/utils";
import {
  groupWallets,
  isLowBalance,
  lastUsedLabel,
  unusedLabel,
  walletTypeLabel,
  type EntryType,
  type LastUsedMap,
} from "@/lib/wallet-order";
import type { Account } from "@/types";
import { WalletTile } from "./wallet-tile";
import { Kbd } from "@/components/ui/kbd";
import { SectionHeading } from "./form-ui";

// Every wallet for one transaction type, in groups. On phones it replaces the form inside
// the sheet ("sheet"); on desktop it floats beside the side drawer ("palette") and is driven
// by the keyboard. Picking a wallet hands it back to the form at once.
export function WalletPicker({
  variant,
  accounts,
  lastUsed,
  type,
  selectedId,
  onPick,
  onBack,
}: {
  variant: "sheet" | "palette";
  accounts: Account[];
  lastUsed: LastUsedMap | null;
  type: EntryType;
  selectedId: string;
  onPick: (accountId: string) => void;
  onBack: () => void;
}) {
  const groups = groupWallets(accounts, lastUsed, type);
  const [query, setQuery] = useState("");
  const [showInvestment, setShowInvestment] = useState(() =>
    groups.investment.some((a) => a.id === selectedId),
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const needle = query.trim().toLowerCase();
  const matches = (a: Account) => !needle || a.name.toLowerCase().includes(needle);
  // Searching looks inside the folded investment group too
  const investmentOpen = showInvestment || !!needle;
  // Allocated money is never offered for an expense, not even by search
  const showAllocated = type === "income";

  const sections = [
    { key: "recent", title: "Terakhir dipakai", items: groups.recent.filter(matches) },
    { key: "unused", title: "Belum pernah dipakai", items: groups.unused.filter(matches) },
    ...(showAllocated
      ? [{ key: "allocated", title: "Teralokasi", items: groups.allocated.filter(matches) }]
      : []),
  ];
  const investmentItems = groups.investment.filter(matches);
  // Rows in screen order, for the arrow keys
  const rows = [
    ...sections.flatMap((s) => s.items),
    ...(investmentOpen ? investmentItems : []),
  ];
  const active = Math.min(activeIndex, Math.max(rows.length - 1, 0));

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length === 0) return;
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length;
      setActiveIndex(next);
      listRef.current
        ?.querySelector(`[data-row="${rows[next].id}"]`)
        ?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && rows[active]) {
      e.preventDefault();
      onPick(rows[active].id);
    }
  }

  function renderRow(account: Account, lastUsedAt: string | undefined) {
    const isSelected = account.id === selectedId;
    const low = isLowBalance(account);
    const isActive = variant === "palette" && rows[active]?.id === account.id;
    const when = low
      ? "saldo hampir habis"
      : lastUsedAt
        ? lastUsedLabel(lastUsedAt)
        : unusedLabel(account.created_at);
    return (
      <button
        key={account.id}
        type="button"
        data-row={account.id}
        aria-pressed={isSelected}
        onClick={() => onPick(account.id)}
        onMouseMove={() => variant === "palette" && setActiveIndex(rows.indexOf(account))}
        className={cn(
          "flex w-full items-center gap-3 px-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          variant === "sheet" ? "min-h-15 py-2" : "min-h-12 rounded-xl px-2.5 py-1.5",
          isSelected ? "bg-emerald-500/12" : isActive ? "bg-muted" : "hover:bg-muted/60",
        )}
      >
        <WalletTile
          account={account}
          className={cn(
            "shrink-0",
            variant === "sheet" ? "size-9 rounded-[10px] text-xs" : "size-7 rounded-lg text-[10px]",
            low && "opacity-45",
          )}
        />
        <span className={cn("min-w-0 flex-1", low && "opacity-45")}>
          <span
            className={cn(
              "block truncate font-semibold",
              variant === "sheet" ? "text-sm" : "text-[13px]",
            )}
          >
            {account.name}
          </span>
          <span
            className={cn(
              "block truncate text-muted-foreground",
              variant === "sheet" ? "text-xs" : "text-[11px]",
            )}
          >
            {walletTypeLabel(account.type)} · {when}
          </span>
        </span>
        <Nominal
          value={Number(account.balance)}
          className={cn(
            "shrink-0 font-bold",
            variant === "sheet" ? "text-sm" : "text-[13px]",
            low && "opacity-45",
          )}
        />
        <span className="flex size-5.5 shrink-0 items-center justify-center">
          {isSelected && (
            <span className="flex size-5.5 items-center justify-center rounded-full bg-emerald-500 text-emerald-950">
              <Check className="size-3.5" strokeWidth={3} aria-hidden />
            </span>
          )}
        </span>
      </button>
    );
  }

  const empty = rows.length === 0 && (!needle || investmentItems.length === 0);

  return (
    <div
      onKeyDown={variant === "palette" ? handleKeyDown : undefined}
      className="flex min-h-0 flex-1 flex-col"
    >
      {variant === "sheet" && (
        <div className="flex shrink-0 items-center gap-1 px-2 pt-1.5 pb-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke form"
            className="flex size-11 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <h2 className="flex-1 text-lg font-bold">Pilih dompet</h2>
          <span className="pr-3 text-xs text-muted-foreground">
            untuk {type === "expense" ? "pengeluaran" : "pemasukan"}
          </span>
        </div>
      )}

      <div className={cn("shrink-0", variant === "sheet" ? "px-4 pt-1 pb-2" : "p-2")}>
        <label
          className={cn(
            "flex items-center gap-2 rounded-xl border bg-background/60 px-3 text-muted-foreground focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/30",
            variant === "sheet" ? "h-11" : "h-10",
          )}
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            aria-label="Cari dompet"
            placeholder={variant === "sheet" ? "Cari dompet" : "Cari dompet..."}
            autoFocus={variant === "palette"}
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </div>

      <div
        ref={listRef}
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain",
          variant === "sheet" ? "pb-[env(safe-area-inset-bottom)]" : "px-2",
        )}
      >
        {sections.map(
          (section) =>
            section.items.length > 0 && (
              <div key={section.key}>
                <SectionHeading
                  className={variant === "sheet" ? "px-4 pt-3.5 pb-1.5" : "px-2.5 pt-2.5 pb-1"}
                >
                  {section.title}
                </SectionHeading>
                {section.items.map((a) => renderRow(a, lastUsed?.[a.id]))}
              </div>
            ),
        )}

        {empty && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {needle ? `Tidak ada dompet "${query.trim()}"` : "Belum ada dompet"}
          </p>
        )}

        {investmentItems.length > 0 && (
          <div className="mt-1.5 border-t">
            <button
              type="button"
              onClick={() => setShowInvestment((v) => !v)}
              aria-expanded={investmentOpen}
              className={cn(
                "flex w-full items-center justify-between text-[13px] font-semibold text-violet-600 hover:bg-muted/60 dark:text-violet-300",
                variant === "sheet" ? "h-13 px-4" : "h-11 rounded-xl px-2.5",
              )}
            >
              <span>Investasi ({groups.investment.length})</span>
              <span className="font-normal text-muted-foreground">
                {investmentOpen ? "Sembunyikan ▴" : "Tampilkan ▾"}
              </span>
            </button>
            {investmentOpen && investmentItems.map((a) => renderRow(a, lastUsed?.[a.id]))}
          </div>
        )}

        {type === "expense" && groups.allocated.length > 0 && (
          <p
            className={cn(
              "flex min-h-13 items-center gap-2 border-t text-xs text-muted-foreground",
              variant === "sheet" ? "px-4" : "px-2.5",
            )}
          >
            <Lock className="size-3.5 shrink-0" aria-hidden />
            {groups.allocated.length} dompet teralokasi disembunyikan untuk pengeluaran
          </p>
        )}
      </div>

      {variant === "palette" && (
        <div className="flex shrink-0 items-center gap-2 border-t px-3 py-2 text-[11px] text-muted-foreground">
          <Kbd>↑↓</Kbd> pilih <Kbd>↵</Kbd> pakai <Kbd>Esc</Kbd> tutup
        </div>
      )}
    </div>
  );
}
