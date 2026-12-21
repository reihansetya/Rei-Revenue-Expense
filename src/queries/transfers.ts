import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createTransfer, getTransferHistory } from "@/app/(dashboard)/transfers/actions";
import { accountKeys } from "@/queries/accounts";

export const transferKeys = {
  history: ["transfer-history"] as const,
};

// Recent routes and per-wallet last use for the transfer form. Fetched fresh each time the
// form opens; the form snapshots the first answer so saving doesn't reshuffle it mid-entry.
export function useTransferHistory(enabled = true) {
  return useQuery({
    queryKey: transferKeys.history,
    queryFn: () => getTransferHistory(),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    enabled,
  });
}

// The transfers page itself refreshes through revalidatePath in the server action
export function useCreateTransfer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      const result = await createTransfer(formData);
      if (result?.error) throw new Error(result.error);
      return result;
    },
    onSuccess: () => {
      toast.success("Transfer berhasil disimpan", { duration: 1500 });
      queryClient.invalidateQueries({ queryKey: accountKeys.all }); // both balances changed
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: transferKeys.history });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Gagal menyimpan transfer", { closeButton: true });
    },
  });
}
