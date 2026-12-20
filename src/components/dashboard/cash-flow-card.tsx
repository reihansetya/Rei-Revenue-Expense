"use client";

import { Nominal } from "@/components/ui/formatted-currency";
import { cn } from "@/lib/utils";
import { BerandaCard, BerandaCardHeader, Swatch } from "./beranda-card";

interface CashFlowCardProps {
  income: number;
  expense: number;
  investment: number;
  net: number;
  isCurrent: boolean;
}

function summary(income: number, outflow: number, net: number, isCurrent: boolean) {
  const period = isCurrent ? "siklus ini" : "siklus itu";
  if (income === 0 && outflow === 0) return `Belum ada transaksi ${period}.`;
  if (income === 0) return `Belum ada pemasukan ${period}.`;
  if (net >= 0) return `Pemasukan masih lebih besar dari pengeluaran + investasi ${period}.`;
  // Over by at most 5% of income counts as "slightly"
  return -net <= income * 0.05
    ? `Pengeluaran + investasi sedikit melebihi pemasukan ${period}.`
    : `Pengeluaran + investasi melebihi pemasukan ${period}.`;
}

// Money in vs money out for the cycle, both bars on one scale so their lengths compare directly
export function CashFlowCard({ income, expense, investment, net, isCurrent }: CashFlowCardProps) {
  const outflow = expense + investment;
  const scale = Math.max(income, outflow, 1);
  const pct = (value: number) => `${(value / scale) * 100}%`;

  const figures = [
    { label: "Masuk", value: income, fill: "bg-flow-in", text: "text-flow-in-fg" },
    { label: "Keluar", value: expense, fill: "bg-flow-out", text: "text-flow-out-fg" },
    { label: "Investasi", value: investment, fill: "bg-flow-invest", text: "text-flow-invest-fg" },
  ];

  return (
    <BerandaCard>
      <BerandaCardHeader
        title={isCurrent ? "Arus uang siklus ini" : "Arus uang siklus"}
        aside={
          <Nominal
            value={net}
            signed
            className={cn("text-[13px] font-bold", net < 0 ? "text-flow-out-fg" : "text-flow-in-fg")}
          />
        }
      />

      <div
        className="flex flex-col gap-1.5"
        role="img"
        aria-label="Perbandingan pemasukan dengan pengeluaran ditambah investasi, pada skala yang sama"
      >
        <div className="h-3.5 rounded bg-flow-in" style={{ width: pct(income) }} />
        <div className="flex gap-0.5" style={{ width: pct(outflow) }}>
          {expense > 0 && (
            <div
              className={cn("h-3.5 rounded-l bg-flow-out", investment === 0 && "rounded-r")}
              style={{ width: `${(expense / Math.max(outflow, 1)) * 100}%` }}
            />
          )}
          {investment > 0 && (
            <div
              className={cn("h-3.5 rounded-r bg-flow-invest", expense === 0 && "rounded-l")}
              style={{ width: `${(investment / outflow) * 100}%` }}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-xs">
        {figures.map((f) => (
          <div key={f.label} className="min-w-0">
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <Swatch className={f.fill} />
              {f.label}
            </p>
            <p className={cn("mt-1 truncate font-semibold", f.text)}>
              <Nominal value={f.value} format="number" />
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">{summary(income, outflow, net, isCurrent)}</p>
    </BerandaCard>
  );
}
