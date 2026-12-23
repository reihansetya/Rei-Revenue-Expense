"use client";

import { useState } from "react";
import { EntryDrawer, SheetBody, SheetHeader } from "@/components/entry-form/fields";
import { WalletTile } from "@/components/entry-form/wallet-tile";
import {
  EMPTY_SELECTION,
  toSelection,
  toggleItem,
  type FilterSelection,
  type SectionSelection,
} from "@/lib/transaction-filter";
import { cn } from "@/lib/utils";
import { useCategoryUsage } from "@/queries/categories";
import { useAccountLastUsed } from "@/queries/transactions";
import type { Account, Category } from "@/types";
import type { FilterState } from "./filter-bar";
import { TypeBadge } from "./type-badge";

const CATEGORY_PREVIEW = 8;
const WALLET_PREVIEW = 5;

interface FilterSheetProps {
  filters: FilterState;
  categories: Category[];
  accounts: Account[];
  onApply: (selection: FilterSelection) => void;
  onClose: () => void;
}

/** Phones: categories (expense and income apart) and wallets. Nothing changes until "Tampilkan". */
export function FilterSheet({ open, ...props }: FilterSheetProps & { open: boolean }) {
  return (
    <EntryDrawer open={open} isDesktop={false} onCloseRequest={props.onClose}>
      {/* Mounts on every opening, so an abandoned choice is never kept */}
      <FilterSheetBody {...props} />
    </EntryDrawer>
  );
}

const SELECTED = {
  expense: "border-flow-out bg-flow-out/12",
  income: "border-flow-in bg-flow-in/12",
  accounts: "border-foreground bg-foreground/8",
};

function Section<T extends { id: string; name: string }>({
  title,
  section,
  items,
  limit,
  value,
  onChange,
  renderIcon,
}: {
  title: string;
  section: keyof FilterSelection;
  items: T[];
  limit: number;
  value: SectionSelection;
  onChange: (value: SectionSelection) => void;
  renderIcon: (item: T) => React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  // Chosen before opening: always shown, wherever they are in the order
  const [pinned] = useState(() => (value === "all" ? [] : value));

  const preview = items.filter((item, i) => i < limit || pinned.includes(item.id));
  // "1 lagi" would take the room of the item itself
  const showAll = expanded || items.length - preview.length <= 1;
  const visible = showAll ? items : preview;
  if (items.length === 0) return null;

  return (
    <div role="group" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-medium">{title}</h3>
        <button
          type="button"
          onClick={() => onChange(value === "all" ? [] : "all")}
          aria-pressed={value === "all"}
          className="-mr-2 flex h-11 items-center rounded-lg px-2 text-sm font-medium text-balance-digital-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {value === "all" ? "Batal pilih" : "Pilih semua"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {visible.map((item) => {
          const selected = value === "all" || value.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                onChange(
                  toggleItem(
                    value,
                    item.id,
                    items.map((i) => i.id),
                  ),
                )
              }
              className={cn(
                "flex h-11 max-w-full items-center gap-2 rounded-full border px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected ? SELECTED[section] : "border-border",
              )}
            >
              {renderIcon(item)}
              <span className="truncate">{item.name}</span>
            </button>
          );
        })}
        {!showAll && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label={`Tampilkan ${items.length - visible.length} lagi, ${title}`}
            className="h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {items.length - visible.length} lagi
          </button>
        )}
      </div>
    </div>
  );
}

function FilterSheetBody({ filters, categories, accounts, onApply, onClose }: FilterSheetProps) {
  const [draft, setDraft] = useState(() => toSelection(filters, categories));
  // Remounts the sections, so nothing stays pinned after Reset
  const [resets, setResets] = useState(0);
  const { data: usage = {} } = useCategoryUsage();
  const { data: lastUsed } = useAccountLastUsed();

  // Most used first; ties keep the alphabetical order (sort is stable)
  const ofType = (type: Category["type"]) =>
    categories
      .filter((c) => c.type === type)
      .sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));

  // Last used first, for either type (ISO strings compare as text), then the biggest balance
  const usedAt = (id: string) => {
    const expense = lastUsed?.expense[id] ?? "";
    const income = lastUsed?.income[id] ?? "";
    return expense > income ? expense : income;
  };
  const wallets = [...accounts].sort(
    (a, b) =>
      usedAt(b.id).localeCompare(usedAt(a.id)) || Number(b.balance) - Number(a.balance),
  );

  const set = (section: keyof FilterSelection) => (value: SectionSelection) =>
    setDraft((prev) => ({ ...prev, [section]: value }));

  return (
    <div className="flex max-h-[80vh] min-h-0 flex-col">
      <SheetHeader title="Filter" isDesktop={false} />
      <SheetBody isDesktop={false} key={resets}>
        <Section
          title="Kategori pengeluaran"
          section="expense"
          items={ofType("expense")}
          limit={CATEGORY_PREVIEW}
          value={draft.expense}
          onChange={set("expense")}
          renderIcon={() => <TypeBadge type="expense" />}
        />
        <Section
          title="Kategori pemasukan"
          section="income"
          items={ofType("income")}
          limit={CATEGORY_PREVIEW}
          value={draft.income}
          onChange={set("income")}
          renderIcon={() => <TypeBadge type="income" />}
        />
        <Section
          title="Dompet"
          section="accounts"
          items={wallets}
          limit={WALLET_PREVIEW}
          value={draft.accounts}
          onChange={set("accounts")}
          renderIcon={(account) => (
            <WalletTile account={account} className="-ml-1 size-6.5 rounded-full text-[9px]" />
          )}
        />
      </SheetBody>
      <div className="flex shrink-0 gap-2 border-t px-4 pt-3 pb-[calc(22px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => {
            setDraft(EMPTY_SELECTION);
            setResets((n) => n + 1);
          }}
          className="h-12.5 flex-1 rounded-[14px] border text-[15px] font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={() => {
            onApply(draft);
            onClose();
          }}
          className="h-12.5 flex-2 rounded-[14px] bg-foreground text-[15px] font-bold text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
        >
          Tampilkan
        </button>
      </div>
    </div>
  );
}
