import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "sonner";
import { getCycleData, getDailyTargets, saveDailyTargets } from "@/app/(dashboard)/cycles/actions";
import { DEFAULT_DAILY_TARGETS, type DailyTargets } from "@/lib/cycle";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const cycleKeys = {
  all: ["cycles"] as const,
  byStart: (start?: string) => ["cycles", start ?? "current"] as const,
  dailyTargets: ["daily-targets"] as const,
};

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useCycle(start?: string) {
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

// Targets used to live in each browser's localStorage; this key is only read to move them to the account once
const LEGACY_TARGETS_KEY = "expense-tracker-daily-targets";

function readLegacyTargets(): DailyTargets | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LEGACY_TARGETS_KEY) ?? "null");
    if (saved && Number.isInteger(saved.weekday) && Number.isInteger(saved.weekend)) {
      return { weekday: saved.weekday, weekend: saved.weekend };
    }
  } catch {
    // corrupt or unavailable storage: nothing to move
  }
  return null;
}

function clearLegacyTargets() {
  try {
    localStorage.removeItem(LEGACY_TARGETS_KEY);
  } catch {
    // ignore
  }
}

// Shared so the cycles page can start this fetch alongside the cycle data
export const dailyTargetsQueryOptions = {
  queryKey: cycleKeys.dailyTargets,
  queryFn: () => getDailyTargets(),
  staleTime: 0, // another device may have changed them
};

/**
 * Daily jajan targets stored on the account, so every device shows the same ones.
 * `targets` falls back to the defaults until loaded or if never set.
 * Use it in one component per page: it also moves this device's old targets to the account.
 */
export function useDailyTargets() {
  const queryClient = useQueryClient();
  const query = useQuery(dailyTargetsQueryOptions);

  const mutation = useMutation({
    mutationFn: async (next: DailyTargets) => {
      const res = await saveDailyTargets(next);
      if (!res.success) throw new Error(res.error);
    },
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: cycleKeys.dailyTargets });
      const previous = queryClient.getQueryData<DailyTargets | null>(cycleKeys.dailyTargets);
      queryClient.setQueryData(cycleKeys.dailyTargets, next);
      return { previous };
    },
    onError: (error, _next, context) => {
      queryClient.setQueryData(cycleKeys.dailyTargets, context?.previous ?? null);
      toast.error(error.message || "Gagal menyimpan target jajan");
    },
    onSuccess: () => clearLegacyTargets(),
  });

  // One-time move: the account has no targets yet but this device has old ones
  const { isSuccess, data } = query;
  const { mutate } = mutation;
  useEffect(() => {
    if (!isSuccess) return;
    const legacy = readLegacyTargets();
    if (!legacy) return;
    if (data) {
      clearLegacyTargets(); // the account already has targets; they win
      return;
    }
    mutate(legacy);
  }, [isSuccess, data, mutate]);

  return {
    targets: query.data ?? DEFAULT_DAILY_TARGETS,
    isLoading: query.isPending,
    save: (next: DailyTargets) =>
      mutation.mutate(next, { onSuccess: () => toast.success("Target jajan disimpan") }),
  };
}
