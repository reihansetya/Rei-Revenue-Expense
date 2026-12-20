import { computeSafeToSpend } from "@/lib/safe-to-spend";
import { todayWIB } from "@/lib/utils";
import { useAccounts } from "@/queries/accounts";
import { useBills } from "@/queries/bills";

// Built from the accounts and bills caches, so it follows every balance or bill change
export function useSafeToSpend() {
  const { data: accounts, isLoading: accountsLoading } = useAccounts();
  const { data: bills, isLoading: billsLoading } = useBills();

  const isLoading = accountsLoading || billsLoading;
  const data = accounts && bills ? computeSafeToSpend(accounts, bills, todayWIB()) : undefined;

  return { data, isLoading };
}
