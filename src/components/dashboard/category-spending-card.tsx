"use client";

import { useState } from "react";
import Link from "next/link";
import { Nominal } from "@/components/ui/formatted-currency";
import { categoryTransactionsHref } from "@/lib/transactions";
import { cn } from "@/lib/utils";
import { BerandaCard, BerandaCardHeader } from "./beranda-card";

interface CategorySpending {
  id: string | null;
  name: string;
  total: number;
}

interface CategorySpendingCardProps {
  /** Expense categories (Investasi excluded), largest first */
  data: CategorySpending[];
  totalExpense: number;
  investment: number;
  range: { start: string; end: string };
}

// Rank colors; the greens of the series palette are skipped because green means income here
const RANK_COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-4)", "var(--series-5)"];
const OTHER_COLOR = "var(--series-other)";
const TOP = RANK_COLORS.length;

type Row = { key: string; name: string; total: number; color: string; href?: string };

export function CategorySpendingCard({ data, totalExpense, investment, range }: CategorySpendingCardProps) {
  const [withInvestment, setWithInvestment] = useState(false);

  // Top 4 by rank colour, the rest grouped as "Lainnya" (unless only one would be left)
  const ranked = data.filter((c) => c.total > 0);
  const head = ranked.length > TOP + 1 ? ranked.slice(0, TOP) : ranked;
  const rest = ranked.slice(head.length);
  const rows: Row[] = head.map((c, i) => ({
    key: c.id ?? "none",
    name: c.name,
    total: c.total,
    color: RANK_COLORS[i] ?? OTHER_COLOR,
    href: c.id ? categoryTransactionsHref(c.id, range) : undefined,
  }));
  if (rest.length > 0) {
    rows.push({ key: "rest", name: "Lainnya", total: rest.reduce((s, c) => s + c.total, 0), color: OTHER_COLOR });
  }
  if (withInvestment && investment > 0) {
    rows.push({ key: "investasi", name: "Investasi", total: investment, color: "var(--flow-invest)" });
    // "Lainnya" stays last; everything else by size
    rows.sort((a, b) => (a.key === "rest" ? 1 : b.key === "rest" ? -1 : b.total - a.total));
  }

  const total = totalExpense + (withInvestment ? investment : 0);
  const pct = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);

  const toggleClass = (active: boolean) =>
    cn(
      "h-10 rounded-full px-3.5 text-xs transition-colors",
      active ? "bg-foreground font-semibold text-background" : "border text-foreground/80 hover:bg-muted",
    );

  return (
    <BerandaCard>
      <BerandaCardHeader title="Pengeluaran per kategori" href="/cycles" linkLabel="Semua" />

      <div className="flex gap-1.5" role="group" aria-label="Tampilan kategori">
        <button
          type="button"
          className={toggleClass(!withInvestment)}
          aria-pressed={!withInvestment}
          onClick={() => setWithInvestment(false)}
        >
          Pengeluaran
        </button>
        <button
          type="button"
          className={toggleClass(withInvestment)}
          aria-pressed={withInvestment}
          onClick={() => setWithInvestment(true)}
        >
          + Investasi
        </button>
      </div>

      <div>
        <p className="text-xs text-muted-foreground">
          {withInvestment ? "Total pengeluaran + investasi" : "Total pengeluaran"}
        </p>
        <p className="mt-0.5 text-[22px] font-bold">
          <Nominal value={total} />
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Belum ada pengeluaran di siklus ini</p>
      ) : (
        <ul className="-my-1 flex flex-col">
          {rows.map((row) => {
            const content = (
              <>
                <div className="flex items-center gap-2 text-[13px]">
                  <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: row.color }} />
                  <span className="min-w-0 flex-1 truncate">{row.name}</span>
                  <Nominal value={row.total} className="font-semibold" />
                  <span className="w-9 text-right tabular-nums text-muted-foreground">{pct(row.total)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct(row.total)}%`, background: row.color }}
                  />
                </div>
              </>
            );
            const rowClass = "-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-2";
            return (
              <li key={row.key}>
                {row.href ? (
                  <Link href={row.href} className={cn(rowClass, "transition-colors hover:bg-muted")}>
                    {content}
                  </Link>
                ) : (
                  <div className={rowClass}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!withInvestment && investment > 0 && (
        <p className="self-start rounded-lg bg-flow-invest-soft px-2.5 py-1.5 text-xs text-flow-invest-fg">
          Investasi <Nominal value={investment} /> · dihitung terpisah
        </p>
      )}
    </BerandaCard>
  );
}
