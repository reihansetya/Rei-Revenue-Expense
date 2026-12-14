"use client";

import { useState } from "react";
import { Account } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Plus,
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
import { splitAccounts, sumBalance } from "@/lib/utils";
import { AccountFormDialog } from "./account-form-dialog";
import { UpdateBalanceDialog } from "./update-balance-dialog";
import { UpdateWalletBalanceDialog } from "./update-wallet-balance-dialog";
import { toast } from "sonner";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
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

  const filterTabs: { key: FilterType; label: string }[] = [
    { key: "all", label: "Semua" },
    { key: "wallet", label: "Dompet" },
    { key: "investment", label: "Investasi" },
    ...(hasAllocated
      ? [{ key: "allocated" as const, label: "Teralokasi" }]
      : []),
  ];

  return (
    <>
      {/* Balance Summary */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3">
        {/* Total Saldo — full width mobile, 1 col desktop */}
        <Card className="col-span-2 md:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Saldo</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <FormattedCurrency
              amount={totalBalance}
              className="text-2xl font-bold text-foreground"
            />
            <p className="text-xs text-muted-foreground">
              {hasAllocated ? "Tanpa dana teralokasi" : "Semua akun"}
            </p>
          </CardContent>
        </Card>
        {/* Dompet — full width mobile, 1 col desktop */}
        <Card className="col-span-2 md:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Dompet</CardTitle>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </CardHeader>
          <CardContent>
            <FormattedCurrency
              amount={walletBalance}
              className="text-2xl font-bold text-foreground"
            />
            <p className="text-xs text-muted-foreground">Cash + Digital</p>
          </CardContent>
        </Card>
        {/* Dompet Cash — selalu setengah (col-span-1) */}
        <Card className="col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-xs font-medium">Dompet Cash</CardTitle>
            <Banknote className="h-4 w-4 text-green-400 shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <FormattedCurrency
              amount={cashBalance}
              className="text-base md:text-xl font-bold text-foreground truncate"
            />
            <p className="text-xs text-muted-foreground">
              {cashAccounts.length} akun tunai
            </p>
          </CardContent>
        </Card>
        {/* Dompet Digital — selalu setengah (col-span-1) */}
        <Card className="col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 px-4 pt-4">
            <CardTitle className="text-xs font-medium">Dompet Digital</CardTitle>
            <Smartphone className="h-4 w-4 text-blue-400 shrink-0" />
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <FormattedCurrency
              amount={digitalBalance}
              className="text-base md:text-xl font-bold text-foreground truncate"
            />
            <p className="text-xs text-muted-foreground">
              {digitalAccounts.length} Bank & E-Wallet
            </p>
          </CardContent>
        </Card>
        {/* Investasi — full width mobile, 1 col desktop */}
        <Card className="col-span-2 md:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Investasi</CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-400" />
          </CardHeader>
          <CardContent>
            <FormattedCurrency
              amount={investmentBalance}
              className="text-2xl font-bold text-foreground"
            />
            <p className="text-xs text-muted-foreground">
              {investmentAccounts.length} akun investasi
            </p>
          </CardContent>
        </Card>
        {/* Dana Teralokasi — only when an account is flagged; outside every total above */}
        {hasAllocated && (
          <Card className="col-span-2 md:col-span-1">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Dana Teralokasi</CardTitle>
              <Lock className="h-4 w-4 text-amber-400" />
            </CardHeader>
            <CardContent>
              <FormattedCurrency
                amount={allocatedBalance}
                className="text-2xl font-bold text-foreground"
              />
              <p className="text-xs text-muted-foreground">
                {allocatedAccounts.length} akun · tidak dihitung di total
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Header + Filter + Add Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeFilter === tab.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <Button onClick={() => setDialogOpen(true)} size="sm">
          <Plus className="h-4 w-4 mr-1" />
          Tambah Dompet
        </Button>
      </div>

      {/* Account cards, stacked wallet-style; tap one to open its actions */}
      <StackedCardList className="md:max-w-2xl">
        {displayedAccounts.map((account, index) => {
          const isExpanded = expandedId === account.id;
          // Gold balances come from the daily price sync, so they have no balance update
          const canUpdateInvestment = account.type === "investment" && !account.gold_brand;

          return (
            <StackedCard
              key={account.id}
              id={account.id}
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
        })}
      </StackedCardList>

      {displayedAccounts.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
          <p>Belum ada dompet. Tambahkan dompet pertama Anda!</p>
        </div>
      )}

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
