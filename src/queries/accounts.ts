import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createAccount,
  updateAccount,
  deleteAccount,
  updateInvestmentBalance,
  updateWalletBalance,
} from "@/app/(dashboard)/accounts/actions";
import type { AssetHistory } from "@/lib/asset-history";
import { fetchData } from "@/lib/fetch-data";
import { sumBalance } from "@/lib/utils";
import { Account } from "@/types";
import { toast } from "sonner";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const accountKeys = {
  all: ["accounts"] as const,
  // Inside ["accounts"]: whatever changes a balance also refetches the history
  history: ["accounts", "history"] as const,
  // When each wallet was last used (useAccountLastUsed). Outside ["accounts"], so balance
  // changes don't refetch it; everything that adds or removes a transaction invalidates it.
  lastUsed: ["account-last-used"] as const,
};

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useAccounts() {
  return useQuery({
    queryKey: accountKeys.all,
    queryFn: () => fetchData<Account[]>("accounts"),
    staleTime: 5 * 60 * 1000, // 5 menit
  });
}

/**
 * Daily asset totals. The last day is always the sum of the balances on screen, so the chart
 * and the wallets below it can't disagree while one of the two is still refetching.
 */
export function useAssetHistory({ enabled = true } = {}) {
  const accounts = useAccounts().data;
  return useQuery({
    queryKey: accountKeys.history,
    queryFn: () => fetchData<AssetHistory>("asset-history"),
    staleTime: 60 * 1000, // 1 menit
    enabled,
    select: (history) => {
      if (!accounts || history.all.length === 0) return history;
      return {
        ...history,
        all: [...history.all.slice(0, -1), sumBalance(accounts)],
        free: [...history.free.slice(0, -1), sumBalance(accounts.filter((a) => !a.is_allocated))],
      };
    },
  });
}

export function useCreateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      const result = await createAccount(formData);
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      toast.success("Dompet berhasil ditambahkan", { duration: 1500 });
      queryClient.invalidateQueries({ queryKey: accountKeys.all });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal menambahkan dompet");
    },
  });
}

export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, formData }: { id: string; formData: FormData }) => {
      const result = await updateAccount(id, formData);
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      toast.success("Dompet berhasil diupdate", { duration: 1500 });
      queryClient.invalidateQueries({ queryKey: accountKeys.all });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal mengupdate dompet");
    },
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const result = await deleteAccount(id);
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: accountKeys.all });

      const previousAccounts = queryClient.getQueryData<Account[]>(accountKeys.all);

      // Optimistic delete
      queryClient.setQueryData<Account[]>(accountKeys.all, (old) =>
        old?.filter((a) => a.id !== id) ?? []
      );

      return { previousAccounts };
    },
    onError: (_err, _id, context) => {
      if (context?.previousAccounts) {
        queryClient.setQueryData(accountKeys.all, context.previousAccounts);
      }
      toast.error("Gagal menghapus dompet");
    },
    onSuccess: () => {
      toast.success("Dompet berhasil dihapus", { duration: 1500 });
      queryClient.invalidateQueries({ queryKey: accountKeys.history });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useUpdateInvestmentBalance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      accountId,
      newBalance,
      notes,
    }: {
      accountId: string;
      newBalance: number;
      notes?: string;
    }) => {
      const result = await updateInvestmentBalance(accountId, newBalance, notes);
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      toast.success("Saldo investasi berhasil diupdate", { duration: 1500 });
      queryClient.invalidateQueries({ queryKey: accountKeys.all });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal mengupdate saldo investasi");
    },
  });
}

export function useUpdateWalletBalance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      accountId,
      newBalance,
      notes,
    }: {
      accountId: string;
      newBalance: number;
      notes?: string;
    }) => {
      const result = await updateWalletBalance(accountId, newBalance, notes);
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: (data) => {
      if (data && 'noChange' in data && data.noChange) {
        toast.info("Saldo tidak berubah", { duration: 1500 });
        return;
      }
      toast.success("Saldo berhasil diperbarui", { duration: 1500 });
      queryClient.invalidateQueries({ queryKey: accountKeys.all });
      queryClient.invalidateQueries({ queryKey: accountKeys.lastUsed }); // adds a Balancing transaction
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal memperbarui saldo dompet");
    },
  });
}
