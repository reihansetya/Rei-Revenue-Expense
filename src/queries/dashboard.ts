import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { DashboardData } from "@/lib/dashboard-data";
import { fetchData } from "@/lib/fetch-data";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  byCycle: (cycleStart?: string) => ["dashboard", cycleStart ?? "current"] as const,
};

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useDashboard(cycleStart?: string) {
  return useQuery({
    queryKey: dashboardKeys.byCycle(cycleStart),
    queryFn: () => fetchData<DashboardData>("dashboard", { date: cycleStart }),
    staleTime: 60 * 1000, // 1 menit
    // Keep showing the previous cycle while the next one loads, instead of flashing the skeleton
    placeholderData: keepPreviousData,
  });
}
