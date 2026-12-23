"use client";

import { X } from "lucide-react";
import { format, parseISO } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { EntryDrawer, SheetHandle } from "@/components/entry-form/fields";
import { WalletTile } from "@/components/entry-form/wallet-tile";
import { DrawerClose, DrawerTitle } from "@/components/ui/drawer";
import { Nominal } from "@/components/ui/formatted-currency";
import { recordedAtLabel } from "@/lib/transactions";
import { cn, todayWIB } from "@/lib/utils";
import type { TransactionWithRelations } from "@/queries/transactions";
import type { Account } from "@/types";
import { CategoryTile, amountColor, categoryLabel, signedAmount } from "./transaction-day-card";
import { TypeBadge } from "./type-badge";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-13 items-center justify-between gap-4 border-t py-2.5">
      <dt className="shrink-0 text-[15px] text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-2 text-right text-[15px] font-semibold">
        {children}
      </dd>
    </div>
  );
}

/** Phones: everything about one transaction, with edit and delete */
export function TransactionDetailSheet({
  transaction,
  open,
  onClose,
  accounts,
  onEdit,
  onDelete,
}: {
  // Keep passing the last one while closing, so the sheet can animate out
  transaction: TransactionWithRelations | null;
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  onEdit: () => void;
  onDelete: () => void;
}) {
  if (!transaction) return null;

  const account = accounts.find((a) => a.id === transaction.account_id);
  const accountName = account?.name ?? transaction.accounts?.name;
  // Only income/expense rows go through the transaction form
  const isEntry = transaction.type === "income" || transaction.type === "expense";

  return (
    <EntryDrawer open={open} isDesktop={false} onCloseRequest={onClose}>
      <SheetHandle />
      <div className="flex shrink-0 items-center gap-3.5 px-4 pt-3 pb-4">
        <CategoryTile transaction={transaction} className="size-13 rounded-2xl text-2xl" />
        <div className="min-w-0 flex-1">
          <Nominal
            value={signedAmount(transaction)}
            signed
            className={cn(
              "block text-[26px] leading-tight font-bold tracking-tight",
              amountColor(transaction),
            )}
          />
          <DrawerTitle className="line-clamp-3 text-[15px] font-normal break-words">
            {transaction.description || categoryLabel(transaction)}
          </DrawerTitle>
        </div>
        <DrawerClose
          aria-label="Tutup"
          className="-mr-1.5 flex size-11 shrink-0 items-center justify-center self-start rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-5" aria-hidden />
        </DrawerClose>
      </div>

      <dl className="min-h-0 flex-1 overflow-y-auto px-4">
        <Row label="Kategori">
          {isEntry && <TypeBadge type={transaction.type as "income" | "expense"} />}
          <span className="truncate">{transaction.categories?.name ?? "Tanpa kategori"}</span>
        </Row>
        <Row label="Dompet">
          {account && <WalletTile account={account} className="size-6.5 rounded-lg text-[10px]" />}
          <span className="truncate">{accountName ?? "Tanpa dompet"}</span>
        </Row>
        <Row label="Tanggal">
          {format(parseISO(transaction.date), "EEEE, d MMMM yyyy", { locale: localeId })}
        </Row>
        <Row label="Dicatat">
          {recordedAtLabel(transaction.created_at, todayWIB())} lewat{" "}
          {transaction.source === "telegram" ? "Telegram" : "web"}
        </Row>
      </dl>

      <div className="flex shrink-0 gap-2 px-4 pt-4 pb-[calc(22px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onDelete}
          className={cn(
            "h-12.5 rounded-[14px] border border-flow-out/40 text-[15px] font-semibold text-flow-out-fg transition-colors hover:bg-flow-out/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isEntry ? "flex-1" : "w-full",
          )}
        >
          Hapus
        </button>
        {isEntry && (
          <button
            type="button"
            onClick={onEdit}
            className="h-12.5 flex-2 rounded-[14px] bg-foreground text-[15px] font-bold text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
          >
            Ubah
          </button>
        )}
      </div>
    </EntryDrawer>
  );
}
