import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getCycleData } from "@/app/(dashboard)/cycles/actions";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const cycleKeys = {
  all: ["cycles"] as const,
  byStart: (start: string) => ["cycles", start] as const,
};

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useCycle(start: string) {
  return useQuery({
    queryKey: cycleKeys.byStart(start),
    queryFn: async () => {
      const res = await getCycleData(start);
      if ("error" in res) throw new Error(res.error);
      return res.data;
    },
    // ponytail: refetch on every visit instead of adding cycleKeys to every mutation's invalidation list (one cheap RPC)
    staleTime: 0,
    placeholderData: keepPreviousData, // keep the old cycle on screen while the next one loads
  });
}
