"use client";

import { useEffect, useRef, useState } from "react";
import { Account } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Plus,
  ChevronRight,
  Pencil,
  Trash2,
  Wallet,
  Building2,
  Smartphone,
  Banknote,
  TrendingUp,
  RefreshCw,
  Lock,
} from "lucide-react";
import { cn, splitAccounts, sumBalance } from "@/lib/utils";
import { AccountFormDialog } from "./account-form-dialog";
import { AssetCard } from "./asset-card";
import { UpdateBalanceDialog } from "./update-balance-dialog";
import { UpdateWalletBalanceDialog } from "./update-wallet-balance-dialog";
import { toast } from "sonner";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { HideNominalToggle } from "@/components/ui/hide-nominal-toggle";
import { AccountLogo } from "@/components/account-logo";
import {
  StackedCard,
  StackedCardIcon,
  StackedCardList,
  stackedActionClass,
} from "@/components/ui/stacked-card";
import {
  useAccounts,
  useDeleteAccount,
  useUpdateInvestmentBalance,
  useUpdateWalletBalance,
  useCreateAccount,
  useUpdateAccount,
} from "@/queries/accounts";

const accountTypeIcons: Record<string, React.ReactNode> = {
  bank: <Building2 className="h-5 w-5" />,
  ewallet: <Smartphone className="h-5 w-5" />,
  cash: <Banknote className="h-5 w-5" />,
  investment: <TrendingUp className="h-5 w-5" />,
};

const accountTypeLabels: Record<string, string> = {
  bank: "Bank",
  ewallet: "E-Wallet",
  cash: "Cash",
  investment: "Investasi",
};

type FilterType = "all" | "wallet" | "investment" | "allocated";

// Summary card that doubles as a shortcut to its filter tab: tinted icon, name, amount,
// a note (account count) and optional extra content (e.g. a breakdown) underneath.
// Icon, label and chevron share the top line; the amount and note get the tile's full width
// below. Half-width tiles on phones are ~160px, so an icon column beside the text left the
// amount ~80px and cut it off ("Rp 18…"). Amounts are never truncated: at worst they wrap
// after "Rp". Only spans inside, since it renders as a <button>.
function SummaryTile({
  className,
  icon,
  iconClassName,
  label,
  amount,
  note,
  active,
  onSelect,
  children,
}: {
  className?: string;
  icon: React.ReactNode;
  iconClassName: string;
  label: string;
  amount: number;
  note?: React.ReactNode;
  // Its filter tab is the one showing
  active: boolean;
  onSelect: () => void;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        "flex min-h-20 min-w-0 flex-col gap-3 rounded-xl border bg-card px-3 py-3 text-left shadow-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:p-4",
        active && "border-foreground/30 bg-muted/40",
        className,
      )}
    >
      <span className="flex w-full flex-col gap-2 lg:gap-2.5">
        <span className="flex w-full items-center gap-2">
          <span
            aria-hidden
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset [&>svg]:h-4 [&>svg]:w-4",
              iconClassName,
            )}
          >
            {icon}
          </span>
          <span className="min-w-0 flex-1 text-xs leading-snug text-muted-foreground">
            {label}
          </span>
          <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
        </span>
        <span className="block w-full">
          <FormattedCurrency
            amount={amount}
            className="block break-words text-base font-bold leading-tight text-foreground lg:text-lg"
          />
          {note && (
            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
              {note}
            </span>
          )}
        </span>
      </span>
      {children}
    </button>
  );
}

// Tunai vs Bank & E-Wallet inside the Dompet tile: a thin split bar (same idea as the
// Total Saldo bar) and one row per part with the full amount, so the parts add up visibly.
// From lg the tile is one of a row of narrow ones: just the two rows, no bar or percentages.
function WalletBreakdown({ cash, digital }: { cash: number; digital: number }) {
  const total = cash + digital;
  const cashPct =
    total > 0 ? Math.min(100, Math.max(0, Math.round((cash / total) * 100))) : 0;
  const digitalPct = total > 0 ? 100 - cashPct : 0;
  const rows = [
    { label: "Tunai", amount: cash, pct: cashPct, dot: "bg-teal-300 dark:bg-teal-200" },
    { label: "Bank & E-Wallet", amount: digital, pct: digitalPct, dot: "bg-teal-600 dark:bg-teal-500" },
  ];

  return (
    <span className="flex w-full flex-col gap-2">
      <span
        role="img"
        aria-label={`Tunai ${cashPct}%, Bank & E-Wallet ${digitalPct}%`}
        className="flex h-1.5 gap-0.5 lg:hidden"
      >
        {total > 0 ? (
          rows.map(
            (row) =>
              row.pct > 0 && (
                <span
                  key={row.label}
                  className={cn("rounded-full", row.dot)}
                  style={{ width: `${row.pct}%` }}
                />
              ),
          )
        ) : (
          <span className="w-full rounded-full bg-muted" />
        )}
      </span>
      {/* Phones: both parts on one line under the bar */}
      <span className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground md:hidden">
        {rows.map((row) => (
          <span key={row.label}>
            {row.label}{" "}
            <FormattedCurrency amount={row.amount} className="font-semibold text-foreground" />
          </span>
        ))}
      </span>
      {rows.map((row) => (
        <span key={row.label} className="flex items-center gap-2 text-xs max-md:hidden">
          <span aria-hidden className={cn("h-2 w-2 shrink-0 rounded-full", row.dot)} />
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{row.label}</span>
          <FormattedCurrency amount={row.amount} className="font-medium text-foreground" />
          <span className="w-9 shrink-0 text-right tabular-nums text-muted-foreground lg:hidden">
            {row.pct}%
          </span>
        </span>
      ))}
    </span>
  );
}

export function AccountsList({
  initialAccounts,
}: {
  initialAccounts: Account[];
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [updateBalanceAccount, setUpdateBalanceAccount] =
    useState<Account | null>(null);
  const [updateWalletBalanceAccount, setUpdateWalletBalanceAccount] =
    useState<Account | null>(null);
  const [filter, setFilter] = useState<FilterType>("all");
  // One card open at a time; tapping it again folds it back into the stack
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // TanStack Query — gunakan initialAccounts sebagai data awal (SSR hydration)
  const { data: accounts = initialAccounts } = useAccounts();
  const deleteMutation = useDeleteAccount();
  const updateBalanceMutation = useUpdateInvestmentBalance();
  const updateWalletBalanceMutation = useUpdateWalletBalance();
  const createAccountMutation = useCreateAccount();
  const updateAccountMutation = useUpdateAccount();

  const sortedAccounts = [...accounts].sort(
    (a, b) => Number(b.balance) - Number(a.balance),
  );
  // Allocated accounts (Dana Teralokasi) are listed but left out of every total
  const {
    active: activeAccounts,
    wallet: walletAccounts,
    investment: investmentAccounts,
    allocated: allocatedAccounts,
  } = splitAccounts(sortedAccounts);
  const cashAccounts = walletAccounts.filter((a) => a.type === "cash");
  const digitalAccounts = walletAccounts.filter(
    (a) => a.type === "bank" || a.type === "ewallet",
  );
  const totalBalance = sumBalance(activeAccounts);
  const walletBalance = sumBalance(walletAccounts);
  const cashBalance = sumBalance(cashAccounts);
  const digitalBalance = sumBalance(digitalAccounts);
  const investmentBalance = sumBalance(investmentAccounts);
  const allocatedBalance = sumBalance(allocatedAccounts);
  const hasAllocated = allocatedAccounts.length > 0;

  // The "Teralokasi" tab disappears once nothing is flagged; fall back to "Semua"
  const activeFilter = filter === "allocated" && !hasAllocated ? "all" : filter;
  const displayedAccounts =
    activeFilter === "wallet"
      ? walletAccounts
      : activeFilter === "investment"
        ? investmentAccounts
        : activeFilter === "allocated"
          ? allocatedAccounts
          : sortedAccounts;

  async function handleCreate(formData: FormData) {
    const rawBalance = formData.get("balance") as string;
    if (rawBalance) formData.set("balance", rawBalance.replace(/\./g, ""));

    return new Promise<void>((resolve) => {
      createAccountMutation.mutate(formData, {
        onSuccess: () => {
          setDialogOpen(false);
          resolve();
        },
        onError: (error) => {
          toast.error(error.message || "Gagal menambahkan dompet", {
            closeButton: true,
          });
          resolve();
        },
      });
    });
  }

  async function handleUpdate(formData: FormData) {
    if (!editingAccount) return;

    return new Promise<void>((resolve) => {
      updateAccountMutation.mutate(
        { id: editingAccount.id!, formData },
        {
          onSuccess: () => {
            setEditingAccount(null);
            resolve();
          },
          onError: (error) => {
            toast.error(error.message || "Gagal mengupdate dompet", {
              closeButton: true,
            });
            resolve();
          },
        },
      );
    });
  }

  function handleDelete(id: string) {
    toast("Hapus dompet ini?", {
      action: {
        label: "Hapus",
        onClick: () => {
          deleteMutation.mutate(id ?? "");
        },
      },
      cancel: { label: "Batal", onClick: () => {} },
    });
  }

  async function handleUpdateBalance(
    accountId: string,
    newBalance: number,
    notes: string,
  ) {
    return new Promise<void>((resolve) => {
      updateBalanceMutation.mutate(
        { accountId, newBalance, notes: notes || undefined },
        {
          onSuccess: () => {
            setUpdateBalanceAccount(null);
            resolve();
          },
          onError: () => resolve(),
        },
      );
    });
  }

  async function handleUpdateWalletBalance(
    accountId: string,
    newBalance: number,
    notes: string,
  ) {
    return new Promise<void>((resolve) => {
      updateWalletBalanceMutation.mutate(
        { accountId, newBalance, notes: notes || undefined },
        {
          onSuccess: () => {
            setUpdateWalletBalanceAccount(null);
            resolve();
          },
          onError: () => resolve(),
        },
      );
    });
  }

  const filterTabs: { key: FilterType; label: string; count: number }[] = [
    { key: "all", label: "Semua", count: sortedAccounts.length },
    { key: "wallet", label: "Dompet", count: walletAccounts.length },
    { key: "investment", label: "Investasi", count: investmentAccounts.length },
    ...(hasAllocated
      ? [{ key: "allocated" as const, label: "Teralokasi", count: allocatedAccounts.length }]
      : []),
  ];

  // One stacked account card; tap it to open its actions. Rendered in the phone list, the
  // 2-column (lg) and the 3-column (xl) layouts, so idPrefix keeps each copy’s panel id unique.
  const renderCard = (account: Account, index: number, idPrefix: string) => {
    const isExpanded = expandedId === account.id;
    // Gold balances come from the daily price sync, so they have no balance update
    const canUpdateInvestment = account.type === "investment" && !account.gold_brand;

    return (
      <StackedCard
        key={account.id}
        id={`${idPrefix}-${account.id}`}
        index={index}
        color={account.color || "#3B82F6"}
        expanded={isExpanded}
        onToggle={() => setExpandedId(isExpanded ? null : account.id)}
        leading={
          <StackedCardIcon>
            <AccountLogo
              name={account.name}
              type={account.type}
              className="h-full w-full"
              fallback={
                <span style={{ color: account.color }}>
                  {accountTypeIcons[account.type] || <Wallet className="h-5 w-5" />}
                </span>
              }
            />
          </StackedCardIcon>
        }
        title={account.name}
        subtitle={`${
          account.gold_brand
            ? `Emas ${account.gold_brand} · ${Number(account.gold_grams)} gram`
            : accountTypeLabels[account.type]
        }${account.is_allocated ? " · Teralokasi" : ""}`}
        amount={<FormattedCurrency amount={Number(account.balance)} />}
      >
        <div className="flex items-center gap-2">
          {account.type !== "investment" && (
            <Button
              onClick={() => setUpdateWalletBalanceAccount(account)}
              className={stackedActionClass(false, true)}
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Koreksi saldo
            </Button>
          )}
          {canUpdateInvestment && (
            <Button
              onClick={() => setUpdateBalanceAccount(account)}
              className={stackedActionClass(false, true)}
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Perbarui saldo
            </Button>
          )}
          {/* Gold: no balance action here, so the edit/delete buttons fill the row */}
          {account.gold_brand && <div className="flex-1" />}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setEditingAccount(account)}
            aria-label={`Ubah ${account.name}`}
            title="Ubah"
            className={stackedActionClass(false)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => handleDelete(account.id ?? "")}
            disabled={deleteMutation.isPending}
            aria-label={`Hapus ${account.name}`}
            title="Hapus"
            className={stackedActionClass(false)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </StackedCard>
    );
  };

  // Desktop: stacks side by side (2 on lg, 3 on xl), dealt round-robin so the biggest
  // balances sit on top of each stack
  const dealColumns = (count: number) =>
    Array.from({ length: count }, (_, col) => displayedAccounts.filter((_, i) => i % count === col));

  // On phones the tab row scrolls sideways: bring the active tab into view (centered), e.g.
  // "Teralokasi" after tapping its summary tile. Horizontal only, so the page doesn't jump.
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !tab || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({
      left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [activeFilter]);

  // Summary tiles jump to their tab; tapping the tile of the tab already showing goes back to "Semua"
  function toggleFilter(key: Exclude<FilterType, "all">) {
    setFilter(activeFilter === key ? "all" : key);
  }

  // Share of the (non-allocated) total held in Dompet vs Investasi, for the bar in the hero
  const walletPct =
    totalBalance > 0
      ? Math.min(100, Math.max(0, Math.round((walletBalance / totalBalance) * 100)))
      : 0;
  const investmentPct = totalBalance > 0 ? 100 - walletPct : 0;

  return (
    <>
      <div className="mx-auto flex w-full flex-col gap-6 md:max-w-2xl lg:max-w-none">
        {/* Title, summary and tabs. On wide + tall screens ("pinned", see globals.css) this block
            sticks to the top and only the stacked cards below scroll. Its background repeats the
            layout's (bg-muted/40 over bg-background) so cards passing underneath are hidden. */}
        <div className="flex flex-col gap-6 pinned:sticky pinned:top-0 pinned:z-20 pinned:-mt-4 pinned:bg-background pinned:bg-linear-to-b pinned:from-muted/40 pinned:to-muted/40 pinned:pt-4 pinned:pb-3">
          {/* Title row; lives here because the add dialog's state does */}
          {/* The button shares a line with the title only, so the subtitle gets the full width
              instead of being squeezed into two lines beside the button on phones */}
          {/* Phones: this is the top bar, as on Transaksi (the layout's own one is hidden) */}
          <div className="-mb-2 flex items-center justify-between gap-3 md:hidden">
            <h1 className="min-w-0 text-2xl font-bold tracking-tight">Dompet</h1>
            <div className="flex shrink-0 items-center gap-2 [&>button:first-child]:size-11 [&>button:first-child_svg]:size-5">
              <HideNominalToggle />
              <button
                type="button"
                onClick={() => setDialogOpen(true)}
                aria-label="Tambah dompet"
                className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Plus className="size-6" aria-hidden />
              </button>
            </div>
          </div>
          <div className="max-md:hidden">
            <div className="flex items-center justify-between gap-3">
              <h1 className="min-w-0 text-2xl font-bold tracking-tight">Kelola Dompet</h1>
              <Button onClick={() => setDialogOpen(true)} size="sm" className="shrink-0">
                <Plus className="h-4 w-4 mr-1" />
                Tambah Dompet
              </Button>
            </div>
            <p className="text-muted-foreground mt-1">
              Status & Alokasi Keuangan Anda
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {/* Phones: Total aset, Dompet full width, then Dana Teralokasi beside Investasi (Investasi
                spans the row alone when nothing is allocated). lg: hero on its own row, the tiles
                in one row below. xl: hero and tiles in a single row. Dana Teralokasi stays out of
                every total and only shows when something is flagged. */}
            <div
              className={cn(
                "grid gap-3",
                hasAllocated
                  ? "grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]"
                  : "grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))]",
              )}
            >
              {/* Phones: every asset, with its history */}
              <AssetCard
                total={totalBalance + allocatedBalance}
                freeTotal={totalBalance}
                hasAllocated={hasAllocated}
              />

              {/* Total Saldo hero, from md */}
              <section
                className={cn(
                  "flex flex-col max-md:hidden rounded-2xl border border-teal-500/25 bg-linear-to-br from-teal-500/10 via-card to-violet-500/15 p-5 shadow-sm dark:border-teal-400/20 dark:from-teal-500/15 dark:to-violet-600/25",
                  hasAllocated ? "col-span-2 lg:col-span-3 xl:col-span-1" : "col-span-2 xl:col-span-1",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-medium text-foreground/90">Total Saldo</h2>
                  {hasAllocated && (
                    <span className="shrink-0 rounded-full border border-border bg-background/60 px-2.5 py-0.5 text-[11px] text-muted-foreground">
                      Tanpa dana teralokasi
                    </span>
                  )}
                </div>
                <FormattedCurrency
                  amount={totalBalance}
                  className="mt-1 block text-3xl font-bold tracking-tight text-teal-600 dark:text-teal-300"
                />

                <div
                  role="img"
                  aria-label={`Dompet ${walletPct}%, Investasi ${investmentPct}%`}
                  className="mt-4 flex h-2 gap-1"
                >
                  {totalBalance > 0 ? (
                    <>
                      {walletPct > 0 && (
                        <span
                          className="rounded-full bg-teal-500 dark:bg-teal-400"
                          style={{ width: `${walletPct}%` }}
                        />
                      )}
                      {investmentPct > 0 && (
                        <span
                          className="rounded-full bg-violet-500"
                          style={{ width: `${investmentPct}%` }}
                        />
                      )}
                    </>
                  ) : (
                    <span className="w-full rounded-full bg-muted" />
                  )}
                </div>
                <div aria-hidden className="mt-2 flex justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-teal-500 dark:bg-teal-400" />
                    Dompet ({walletPct}%)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-violet-500" />
                    Investasi ({investmentPct}%)
                  </span>
                </div>
              </section>

              <SummaryTile
                className="col-span-2 lg:col-span-1"
                icon={<Wallet className="h-5 w-5" />}
                iconClassName="bg-teal-500/15 text-teal-600 ring-teal-500/30 dark:text-teal-300"
                label="Dompet"
                amount={walletBalance}
                note={`${walletAccounts.length} akun`}
                active={activeFilter === "wallet"}
                onSelect={() => toggleFilter("wallet")}
              >
                <WalletBreakdown cash={cashBalance} digital={digitalBalance} />
              </SummaryTile>
              {hasAllocated && (
                // Last in the row from lg (Dompet, Investasi, Dana Teralokasi), as in the mockup
                <SummaryTile
                  className="lg:order-last"
                  icon={<Lock className="h-5 w-5" />}
                  iconClassName="bg-amber-500/15 text-amber-600 ring-amber-500/30 dark:text-amber-300"
                  label="Dana Teralokasi"
                  amount={allocatedBalance}
                  note={
                    <>
                      {allocatedAccounts.length} akun
                      {/* Total aset on phones does include it */}
                      <span className="max-md:hidden"> · di luar total</span>
                    </>
                  }
                  active={activeFilter === "allocated"}
                  onSelect={() => toggleFilter("allocated")}
                />
              )}
              <SummaryTile
                className={hasAllocated ? undefined : "col-span-2 lg:col-span-1"}
                icon={<TrendingUp className="h-5 w-5" />}
                iconClassName="bg-violet-500/15 text-violet-600 ring-violet-500/30 dark:text-violet-300"
                label="Investasi"
                amount={investmentBalance}
                note={`${investmentAccounts.length} akun`}
                active={activeFilter === "investment"}
                onSelect={() => toggleFilter("investment")}
              />
            </div>

            {/* Filter tabs with how many accounts each holds. Four tabs don't fit a phone: they
                scroll sideways (scrollbar hidden; the cut-off last tab hints there's more) and the
                active one is scrolled into view, also when it was picked from a summary tile. */}
            <div
              ref={tabsRef}
              role="group"
              aria-label="Filter akun"
              className="relative flex gap-1 overflow-x-auto rounded-xl border bg-muted/50 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  aria-pressed={activeFilter === tab.key}
                  className={cn(
                    "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all sm:flex-1",
                    activeFilter === tab.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Account cards, stacked wallet-style. Phones/tablets: one stack. lg: two stacks side
            by side, xl: three, so the list fills the width without stretching each card edge to edge.
            Both are always rendered and swapped with CSS (no layout jump on load); `isolate`
            keeps the cards’ own z-indexes (1, 2, 3…) under the pinned block above. */}
        <StackedCardList className="isolate lg:hidden">
          {displayedAccounts.map((account, index) => renderCard(account, index, "m"))}
        </StackedCardList>
        <div className="hidden items-start gap-6 lg:grid lg:grid-cols-2 xl:hidden">
          {dealColumns(2).map((column, col) => (
            <StackedCardList key={col} className="isolate">
              {column.map((account, index) => renderCard(account, index, `d${col}`))}
            </StackedCardList>
          ))}
        </div>
        <div className="hidden items-start gap-6 xl:grid xl:grid-cols-3">
          {dealColumns(3).map((column, col) => (
            <StackedCardList key={col} className="isolate">
              {column.map((account, index) => renderCard(account, index, `x${col}`))}
            </StackedCardList>
          ))}
        </div>

        {displayedAccounts.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Belum ada dompet. Tambahkan dompet pertama Anda!</p>
          </div>
        )}
      </div>

      {/* Dialogs */}
      <AccountFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleCreate}
        title="Tambah Dompet Baru"
      />

      {editingAccount && (
        <AccountFormDialog
          open={!!editingAccount}
          onClose={() => setEditingAccount(null)}
          onSubmit={handleUpdate}
          title="Ubah Dompet"
          defaultValues={editingAccount}
        />
      )}

      <UpdateBalanceDialog
        open={!!updateBalanceAccount}
        account={updateBalanceAccount}
        onClose={() => setUpdateBalanceAccount(null)}
        onUpdate={handleUpdateBalance}
      />

      <UpdateWalletBalanceDialog
        open={!!updateWalletBalanceAccount}
        account={updateWalletBalanceAccount}
        onClose={() => setUpdateWalletBalanceAccount(null)}
        onUpdate={handleUpdateWalletBalance}
      />
    </>
  );
}
