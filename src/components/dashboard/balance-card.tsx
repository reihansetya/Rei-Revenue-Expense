"use client";

import Link from "next/link";
import { Nominal } from "@/components/ui/formatted-currency";
import { cn } from "@/lib/utils";
import { Swatch } from "./beranda-card";

interface BalanceCardProps {
  total: number;
  cash: number;
  digital: number;
  investment: number;
}

// Total balance (Dana Teralokasi excluded) and its split into cash, digital and investments
export function BalanceCard({ total, cash, digital, investment }: BalanceCardProps) {
  const parts = [
    { key: "cash", label: "Cash", value: cash, fill: "bg-balance-cash", text: "" },
    { key: "digital", label: "Digital", value: digital, fill: "bg-balance-digital", text: "text-balance-digital-fg" },
    { key: "investment", label: "Investasi", value: investment, fill: "bg-flow-invest", text: "text-flow-invest-fg" },
  ];
  const positiveSum = parts.reduce((sum, p) => sum + Math.max(p.value, 0), 0);

  return (
    <section className="flex flex-col gap-3 rounded-[20px] border bg-card p-[18px] text-card-foreground">
      <div className="flex items-center justify-between">
        <h2 className="text-xs text-muted-foreground">Total saldo</h2>
        <Link
          href="/accounts"
          className="-my-3 -mr-2 flex min-h-11 items-center px-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
        >
          Dompet ›
        </Link>
      </div>
      <p className="text-[30px] font-extrabold leading-tight tracking-tight">
        <Nominal value={total} />
      </p>

      {positiveSum > 0 && (
        <div
          className="flex h-2.5 gap-[3px] overflow-hidden rounded-[5px]"
          role="img"
          aria-label={parts
            .map((p) => `${p.label} ${Math.round((Math.max(p.value, 0) / positiveSum) * 100)}%`)
            .join(", ")}
        >
          {parts
            .filter((p) => p.value > 0)
            .map((p) => (
              <div
                key={p.key}
                className={p.fill}
                // A small part stays visible as a sliver
                style={{ width: `${Math.max((p.value / positiveSum) * 100, 1.5)}%` }}
              />
            ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {parts.map((p) => (
          <div key={p.key} className="min-w-0 rounded-[14px] bg-background p-2.5">
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Swatch className={p.fill} />
              {p.label}
            </p>
            <p className={cn("mt-1 truncate text-sm font-bold", p.text)}>
              <Nominal value={p.value} format="short" />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
