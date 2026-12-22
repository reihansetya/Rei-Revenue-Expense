import { computeSafeToSpend } from "@/lib/safe-to-spend";
import { todayWIB } from "@/lib/utils";
import { useAccounts } from "@/queries/accounts";
import { useBills } from "@/queries/bills";
import { usePayday } from "@/queries/payday";

// Built from the accounts and bills caches, so it follows every balance or bill change
export function useSafeToSpend() {
  const { data: accounts, isLoading: accountsLoading } = useAccounts();
  const { data: bills, isLoading: billsLoading } = useBills();
  const { data: payday, isLoading: paydayLoading } = usePayday();

  const isLoading = accountsLoading || billsLoading || paydayLoading;
  const data = accounts && bills && payday ? computeSafeToSpend(accounts, bills, todayWIB(), payday) : undefined;

  return { data, isLoading };
}
