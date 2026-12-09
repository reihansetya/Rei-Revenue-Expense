"use client";

import { ClipboardCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { cn } from "@/lib/utils";
import type { CycleData } from "./actions";

function scoreLabel(score: number) {
  if (score >= 90) return { text: "Baik", className: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500" };
  if (score >= 75) return { text: "Cukup", className: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500" };
  return { text: "Perlu diperbaiki", className: "text-red-600 dark:text-red-400", bar: "bg-red-500" };
}

export function SignedCurrency({ amount, className }: { amount: number; className?: string }) {
  return (
    <FormattedCurrency
      amount={Math.abs(amount)}
      showSign={amount !== 0}
      sign={amount < 0 ? "-" : "+"}
      className={cn(
        amount < 0 && "text-red-600 dark:text-red-400",
        amount > 0 && "text-emerald-600 dark:text-emerald-400",
        className,
      )}
    />
  );
}

export function RecordingQuality({ quality }: { quality: CycleData["quality"] }) {
  const label = quality.score !== null ? scoreLabel(quality.score) : null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Kualitas Pencatatan</CardTitle>
        <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="grid gap-6">
        {/* Score */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-muted-foreground">Skor kelengkapan</span>
            {label && quality.score !== null ? (
              <span className={cn("text-sm font-semibold", label.className)}>{label.text}</span>
            ) : null}
          </div>
          <p className="text-3xl font-bold tabular-nums">
            {quality.score !== null ? `${quality.score.toFixed(1)}%` : "–"}
          </p>
          {label && quality.score !== null && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div className={cn("h-full rounded-full", label.bar)} style={{ width: `${quality.score}%` }} />
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Skor ini menunjukkan porsi pengeluaran yang tercatat langsung. Balancing muncul saat saldo di aplikasi
            disesuaikan dengan saldo sebenarnya, biasanya karena ada transaksi yang terlewat. Itu hal yang wajar;
            angka di bawah bisa membantu melihat dompet mana yang paling sering perlu dicek.
          </p>
        </div>

        {/* Balancing entries */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Balancing keluar</p>
            <FormattedCurrency amount={quality.balancingExpense} className="font-semibold" />
            <p className="text-xs text-muted-foreground">{quality.balancingExpenseCount} entri</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Balancing masuk</p>
            <FormattedCurrency amount={quality.balancingIncome} className="font-semibold" />
            <p className="text-xs text-muted-foreground">{quality.balancingIncomeCount} entri</p>
          </div>
        </div>

        {/* Per account */}
        <div className="space-y-2">
          <p className="text-sm font-medium">Balancing per dompet</p>
          {quality.accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada penyesuaian saldo di siklus ini.</p>
          ) : (
            <div className="divide-y rounded-lg border text-sm">
              <div className="grid grid-cols-[1fr_auto_auto] gap-3 px-3 py-2 text-xs text-muted-foreground">
                <span>Dompet</span>
                <span className="text-right">Entri</span>
                <span className="w-28 text-right">Net</span>
              </div>
              {quality.accounts.map((a) => (
                <div key={a.name} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 px-3 py-2">
                  <span className="min-w-0 truncate">{a.name}</span>
                  <span className="text-right tabular-nums text-muted-foreground">{a.count}</span>
                  <SignedCurrency amount={a.net} className="w-28 text-right" />
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            Negatif = ada pengeluaran yang belum tercatat. Positif = ada saldo masuk yang belum tercatat.
          </p>
        </div>

        {/* Empty days */}
        <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
          <span>Hari tanpa transaksi</span>
          <span className="font-semibold tabular-nums">
            {quality.emptyDays}
            <span className="font-normal text-muted-foreground"> / {quality.countedDays} hari</span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
