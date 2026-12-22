import { unpaidUntil } from "@/lib/bills";
import { addDays, daysBetween, getCycleRange } from "@/lib/cycle";
import { splitAccounts, sumBalance } from "@/lib/utils";
import type { Account, Bill } from "@/types";

export interface SafeToSpend {
  /** Wallet money: cash + bank + e-wallet, without investments and Dana Teralokasi */
  wallet: number;
  /** Unpaid bills that fall due before payday */
  billsTotal: number;
  billsCount: number;
  /** wallet − billsTotal (negative = short) */
  left: number;
  /** Days until payday: today counts, payday itself does not */
  daysLeft: number;
  /** What can be spent per day until payday; 0 when short */
  perDay: number;
  short: boolean;
  payday: string;
}

// Always about the running cycle, whatever cycle the page shows
export function computeSafeToSpend(
  accounts: Pick<Account, "type" | "balance" | "is_allocated">[],
  bills: Bill[],
  today: string,
  payday: number,
): SafeToSpend {
  const { end } = getCycleRange(today, payday); // last day before payday
  const nextPayday = addDays(end, 1);
  const daysLeft = daysBetween(today, nextPayday);

  const wallet = sumBalance(splitAccounts(accounts).wallet);
  const dueBills = bills.map((bill) => unpaidUntil(bill, end)).filter((amount) => amount > 0);
  const billsTotal = dueBills.reduce((sum, amount) => sum + amount, 0);

  const left = wallet - billsTotal;
  const short = left < 0;

  return {
    wallet,
    billsTotal,
    billsCount: dueBills.length,
    left,
    daysLeft,
    perDay: short ? 0 : Math.floor(left / daysLeft),
    short,
    payday: nextPayday,
  };
}
