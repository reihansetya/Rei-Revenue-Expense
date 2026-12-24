"use client";

import { WalletList, type WalletSection } from "@/components/entry-form/wallet-list";
import { groupWallets, type EntryType, type LastUsedMap } from "@/lib/wallet-order";
import type { Account } from "@/types";

// Every wallet for one transaction type: last used first, then investments and
// allocated money, each folded.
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
  const sections: WalletSection[] = [
    { key: "recent", title: "Terakhir dipakai", items: groups.recent },
    { key: "unused", title: lastUsed ? "Belum pernah dipakai" : "Dompet", items: groups.unused },
    { key: "investment", title: "Investasi", items: groups.investment, folded: true },
    {
      key: "allocated",
      title: "Teralokasi",
      items: groups.allocated,
      folded: true,
      locked: true,
    },
  ];

  return (
    <WalletList
      variant={variant}
      title="Pilih dompet"
      subtitle={`untuk ${type === "expense" ? "pengeluaran" : "pemasukan"}`}
      sections={sections}
      lastUsed={lastUsed}
      selectedId={selectedId}
      onPick={onPick}
      onBack={onBack}
    />
  );
}
