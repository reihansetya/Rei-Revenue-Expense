import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { savePayday } from "@/app/(dashboard)/settings/actions";
import { fetchData } from "@/lib/fetch-data";
import { cycleKeys } from "@/queries/cycles";
import { dashboardKeys } from "@/queries/dashboard";

export const paydayKeys = { all: ["payday"] as const };

export function usePayday() {
  return useQuery({
    queryKey: paydayKeys.all,
    queryFn: () => fetchData<number>("payday"),
    staleTime: 0, // another device may have changed it
  });
}

export function useSavePayday() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payday: number) => {
      const res = await savePayday(payday);
      if (!res.success) throw new Error(res.error);
    },
    onSuccess: (_data, payday) => {
      queryClient.setQueryData(paydayKeys.all, payday);
      // Every cycle has new dates now: drop the old ones instead of showing them while refetching
      queryClient.removeQueries({ queryKey: dashboardKeys.all });
      queryClient.removeQueries({ queryKey: cycleKeys.all });
      toast.success(`Tanggal gajian diganti ke tanggal ${payday}`);
    },
    onError: (error) => toast.error(error.message || "Gagal menyimpan tanggal gajian"),
  });
}
