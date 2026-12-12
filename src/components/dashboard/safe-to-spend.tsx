"use client";

import Link from "next/link";
import { ShieldCheck, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { Skeleton } from "@/components/ui/skeleton";
import { unpaidUntil } from "@/lib/bills";
import { addDays, daysBetween, formatDateId, getCycleRange } from "@/lib/cycle";
import { cn, todayWIB } from "@/lib/utils";
import { useAccounts } from "@/queries/accounts";
import { useBills } from "@/queries/bills";

// What can still be spent per day until payday: wallet money (investments excluded)
// minus bills that fall due before payday. Independent of the dashboard's selected month.
export function SafeToSpend() {
  const { data: accounts, isLoading: accountsLoading } = useAccounts();
  const { data: bills, isLoading: billsLoading } = useBills();

  if (accountsLoading || billsLoading) return <SafeToSpendSkeleton />;
  if (!accounts || !bills) return null;

  const today = todayWIB();
  const { end } = getCycleRange(today); // last day before payday (the 27th)
  const payday = addDays(end, 1);
  const days = daysBetween(today, payday); // today counts, payday itself does not

  const wallet = accounts
    .filter((a) => a.type !== "investment")
    .reduce((sum, a) => sum + Number(a.balance), 0);
  const dueBills = bills
    .map((bill) => unpaidUntil(bill, end))
    .filter((amount) => amount > 0);
  const billsTotal = dueBills.reduce((sum, amount) => sum + amount, 0);

  const left = wallet - billsTotal;
  const short = left < 0;
  const perDay = short ? 0 : Math.floor(left / days);
  const paydayLabel = days === 1 ? "Gajian besok" : `${days} hari lagi gajian (${formatDateId(payday, false)})`;

  return (
    <Card className={cn(short && "border-rose-500/40 bg-rose-500/5")}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Aman dibelanjakan</CardTitle>
        {short ? (
          <TriangleAlert className="h-4 w-4 text-rose-500" aria-hidden />
        ) : (
          <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden />
        )}
      </CardHeader>
      <CardContent className="space-y-1">
        {short ? (
          <p className="text-lg font-bold text-rose-600 dark:text-rose-400">
            Kurang <FormattedCurrency amount={-left} /> untuk tagihan sebelum gajian
          </p>
        ) : (
          <p className="text-2xl font-bold">
            <FormattedCurrency amount={perDay} />
            <span className="text-base font-medium text-muted-foreground"> / hari</span>
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {!short && (
            <>
              <FormattedCurrency amount={left} /> ·{" "}
            </>
          )}
          {paydayLabel}
        </p>
        <p className="text-xs text-muted-foreground">
          Saldo dompet <FormattedCurrency amount={wallet} />
          {dueBills.length > 0 && (
            <>
              {" "}
              −{" "}
              <Link href="/bills" className="underline-offset-2 hover:underline">
                tagihan <FormattedCurrency amount={billsTotal} /> ({dueBills.length} tagihan)
              </Link>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

export function SafeToSpendSkeleton() {
  return (
    <Card aria-busy="true">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-4 rounded-full" />
      </CardHeader>
      <CardContent className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-3 w-56" />
      </CardContent>
    </Card>
  );
}
