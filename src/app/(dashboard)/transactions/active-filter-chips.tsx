"use client";

import { X } from "lucide-react";
import { WalletTile } from "@/components/entry-form/wallet-tile";
import type { FilterChip } from "@/lib/transaction-filter";
import type { Account } from "@/types";
import { TypeBadge } from "./type-badge";

/** Phones: the active category and wallet filters; tapping one removes it */
export function ActiveFilterChips({
  chips,
  accounts,
  onRemove,
  onReset,
}: {
  chips: FilterChip[];
  accounts: Account[];
  onRemove: (chip: FilterChip) => void;
  onReset: () => void;
}) {
  if (chips.length === 0) return null;

  return (
    <div className="flex items-center gap-2">
      <ul
        aria-label="Filter aktif"
        className="flex min-w-0 flex-1 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {chips.map((chip) => {
          const account = accounts.find((a) => a.id === chip.id);
          return (
            <li key={chip.key} className="shrink-0">
              <button
                type="button"
                onClick={() => onRemove(chip)}
                aria-label={`Hapus filter ${chip.label}`}
                className="flex h-11 items-center gap-2 rounded-full border bg-card px-3 text-sm font-medium transition-colors active:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                {chip.section !== "accounts" ? (
                  <TypeBadge type={chip.section} />
                ) : (
                  account && (
                    <WalletTile
                      account={account}
                      className="-ml-1 size-6.5 rounded-full text-[9px]"
                    />
                  )
                )}
                <span className="max-w-40 truncate">{chip.label}</span>
                <X className="size-4 text-muted-foreground" strokeWidth={2.5} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onReset}
        className="-mr-1 h-11 shrink-0 rounded-lg px-2 text-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        Reset
      </button>
    </div>
  );
}
