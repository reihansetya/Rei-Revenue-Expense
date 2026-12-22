"use client";

import { WalletList, type WalletSection } from "@/components/entry-form/wallet-list";
import { groupWallets, type EntryType, type LastUsedMap } from "@/lib/wallet-order";
import type { Account } from "@/types";

// Every wallet for one transaction type: last used first, investments folded, and allocated
// money hidden for expenses (its own group for income).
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
  const expense = type === "expense";
  const sections: WalletSection[] = [
    { key: "recent", title: "Terakhir dipakai", items: groups.recent },
    { key: "unused", title: lastUsed ? "Belum pernah dipakai" : "Dompet", items: groups.unused },
    // Allocated money is never offered for an expense, not even by search
    ...(expense ? [] : [{ key: "allocated", title: "Teralokasi", items: groups.allocated }]),
    { key: "investment", title: "Investasi", items: groups.investment, folded: true },
  ];

  return (
    <WalletList
      variant={variant}
      title="Pilih dompet"
      subtitle={`untuk ${expense ? "pengeluaran" : "pemasukan"}`}
      sections={sections}
      lastUsed={lastUsed}
      footnote={
        expense && groups.allocated.length > 0
          ? `${groups.allocated.length} dompet teralokasi disembunyikan untuk pengeluaran`
          : undefined
      }
      selectedId={selectedId}
      onPick={onPick}
      onBack={onBack}
    />
  );
}
