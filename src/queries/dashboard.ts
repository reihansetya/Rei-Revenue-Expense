import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getDashboardData } from "@/app/(dashboard)/actions";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  byCycle: (cycleStart?: string) => ["dashboard", cycleStart ?? "current"] as const,
};

// ─── Hooks ────────────────────────────────────────────────────────────────────

export function useDashboard(cycleStart?: string) {
  return useQuery({
    queryKey: dashboardKeys.byCycle(cycleStart),
    queryFn: () => getDashboardData(cycleStart),
    staleTime: 60 * 1000, // 1 menit
    // Keep showing the previous cycle while the next one loads, instead of flashing the skeleton
    placeholderData: keepPreviousData,
  });
}
