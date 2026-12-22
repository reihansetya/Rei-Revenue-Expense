import { computeSafeToSpend } from "@/lib/safe-to-spend";
import { todayWIB } from "@/lib/utils";
import { useAccounts } from "@/queries/accounts";
import { useBills } from "@/queries/bills";
import { usePayday } from "@/queries/payday";

// Built from the accounts and bills caches, so it follows every balance or bill change
export function useSafeToSpend() {
  const { data: accounts, isError: accountsError } = useAccounts();
  const { data: bills, isError: billsError } = useBills();
  const { data: payday, isError: paydayError } = usePayday();

  const data = accounts && bills && payday ? computeSafeToSpend(accounts, bills, todayWIB(), payday) : undefined;

  // Without data: failed if any part failed, otherwise still loading
  return { data, isError: !data && (accountsError || billsError || paydayError) };
}
