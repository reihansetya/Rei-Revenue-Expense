"use client";

import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHideNominal } from "@/components/providers/hide-nominal-provider";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { categoryTransactionsHref } from "@/lib/transactions";

interface CategoryData {
  id: string | null; // null = uncategorised ("Lainnya"), not linkable
  name: string;
  icon: string;
  color: string;
  total: number;
}

interface SpendingPieChartProps {
  data: CategoryData[];
  totalExpense: number;
  range: { start: string; end: string }; // payday cycle, for the links to the category's transactions
}

export function SpendingPieChart({
  data,
  totalExpense,
  range,
}: SpendingPieChartProps) {
  const { isHidden } = useHideNominal();
  // Transform data for recharts
  const chartData = data.map((item) => ({
    name: `${item.icon} ${item.name}`,
    value: item.total,
    color: item.color,
  }));

  // If no data, show placeholder
  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pengeluaran per Kategori</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center h-[250px] text-muted-foreground">
            Belum ada pengeluaran siklus ini
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pengeluaran per Kategori</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={250}>
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={2}
              dataKey="value"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value: any) =>
                isHidden
                  ? "Rp ••••••"
                  : new Intl.NumberFormat("id-ID", {
                      style: "currency",
                      currency: "IDR",
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    }).format(Number(value))
              }
              contentStyle={{
                backgroundColor: "var(--foreground)",
                color: "var(--background)",
                border: "none",
                borderRadius: "8px",
              }}
            />
            <Legend
              formatter={(value) => <span className="text-xs">{value}</span>}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* List breakdown: each category opens its transactions for this cycle */}
        <div className="mt-4 space-y-1">
          {data.slice(0, 5).map((item) => {
            const percentage =
              totalExpense > 0 ? (item.total / totalExpense) * 100 : 0;
            const row = (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="w-3 h-3 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="flex items-center gap-1 min-w-0">
                    <span>{item.icon}</span>
                    <span className="truncate">{item.name}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-muted-foreground text-xs">
                    {percentage.toFixed(0)}%
                  </span>
                  <FormattedCurrency
                    amount={item.total}
                    className="font-medium"
                  />
                  {item.id && (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              </>
            );
            const rowClass =
              "flex min-h-11 items-center justify-between gap-2 rounded-md px-2 -mx-2 text-sm";

            return item.id ? (
              <Link
                key={item.id}
                href={categoryTransactionsHref(item.id, range)}
                className={`${rowClass} transition-colors hover:bg-muted`}
              >
                {row}
              </Link>
            ) : (
              <div key="none" className={rowClass}>
                {row}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
