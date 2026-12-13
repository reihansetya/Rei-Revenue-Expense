"use client";

import { useEffect, useRef, useState } from "react";
import { Settings2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  type PieSectorShapeProps,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NumericFormat } from "react-number-format";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { useHideNominal } from "@/components/providers/hide-nominal-provider";
import {
  dayNameId,
  formatDateId,
  isWeekend,
  targetFor,
  type DailyTargets,
} from "@/lib/cycle";
import { cn } from "@/lib/utils";
import { useDailyTargets } from "@/queries/cycles";
import type { CycleData } from "./actions";

const INCOME = "#10B981";
const EXPENSE = "#EF4444";

function shortRupiah(amount: number) {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}jt`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(0)}rb`;
  return amount.toString();
}

const tooltipStyle = {
  backgroundColor: "var(--foreground)",
  color: "var(--background)",
  border: "none",
  borderRadius: "8px",
  fontSize: 12,
};

function useChartFormatters() {
  const { isHidden } = useHideNominal();
  return {
    axis: (v: number) => (isHidden ? "•" : shortRupiah(v)),
    tooltip: (v: unknown) => (isHidden ? "Rp ••••••" : `Rp ${Number(v).toLocaleString("id-ID")}`),
  };
}

export function HistoryChart({ data }: { data: CycleData["history"] }) {
  const fmt = useChartFormatters();
  const hasData = data.some((d) => d.income > 0 || d.expense > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">6 Siklus Terakhir</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex h-62.5 items-center justify-center text-sm text-muted-foreground">
            Belum ada data transaksi
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} className="text-muted-foreground" />
              <YAxis tickFormatter={fmt.axis} tick={{ fontSize: 11 }} className="text-muted-foreground" />
              <Tooltip
                cursor={{ fill: "transparent" }}
                formatter={(v) => [fmt.tooltip(v)]}
                labelFormatter={(label) => data.find((d) => d.label === label)?.fullLabel ?? label}
                contentStyle={tooltipStyle}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="income" name="Pemasukan" fill={INCOME} radius={[4, 4, 0, 0]}>
                {data.map((d) => (
                  <Cell key={d.start} fillOpacity={d.selected ? 1 : 0.35} />
                ))}
              </Bar>
              <Bar dataKey="expense" name="Pengeluaran" fill={EXPENSE} radius={[4, 4, 0, 0]}>
                {data.map((d) => (
                  <Cell key={d.start} fillOpacity={d.selected ? 1 : 0.35} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

const MAX_SLICES = 6; // one per --series-N colour; everything after shares --series-other
const OTHER_COLOR = "var(--series-other)";
const sliceColor = (index: number) => (index < MAX_SLICES ? `var(--series-${index + 1})` : OTHER_COLOR);

type Breakdown = CycleData["categories"];
type Mode = "expense" | "income";

export function BreakdownList({
  groupLabel,
  cycleStart,
  expense,
  income,
  totalExpense,
  totalIncome,
}: {
  groupLabel: string;
  cycleStart: string;
  expense: Breakdown;
  income: Breakdown;
  totalExpense: number;
  totalIncome: number;
}) {
  const [mode, setMode] = useState<Mode>("expense");
  const isIncome = mode === "income";
  const data = isIncome ? income : expense;
  const total = isIncome ? totalIncome : totalExpense;
  const noun = isIncome ? "pemasukan" : "pengeluaran";
  const max = Math.max(...data.map((c) => c.total), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {isIncome ? "Pemasukan" : "Pengeluaran"} per {groupLabel}
        </CardTitle>
        <p className="text-xs text-muted-foreground">Perubahan dibanding siklus sebelumnya</p>
        <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} className="mt-2">
          <TabsList className="w-full">
            <TabsTrigger value="expense">Pengeluaran</TabsTrigger>
            <TabsTrigger value="income">Pemasukan</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="grid gap-4">
        {data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Belum ada {noun} di siklus ini</p>
        ) : (
          <>
            {/* the key drops the selected slice when the cycle or the mode changes */}
            <BreakdownDonut key={`${cycleStart}-${mode}`} data={data} total={total} label={`Total ${noun}`} />
            {data.map((c, i) => (
              <div key={c.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: sliceColor(i) }} />
                    <span className="truncate">{c.name}</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <FormattedCurrency amount={c.total} className="text-muted-foreground" />
                    <ChangeBadge pct={c.changePct} goodWhen={isIncome ? "up" : "down"} />
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(c.total / max) * 100}%` }} />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {total > 0 ? `${((c.total / total) * 100).toFixed(0)}% dari ${noun}` : ""}
                </p>
              </div>
            ))}
          </>
        )}
      </CardContent>
    </Card>
  );
}

// Donut with the total in the middle; tapping a slice shows that slice there instead
function BreakdownDonut({ data, total, label }: { data: Breakdown; total: number; label: string }) {
  const [selected, setSelected] = useState<number | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  const rest = data.slice(MAX_SLICES);
  const slices = data.slice(0, MAX_SLICES).map((c, i) => ({ name: c.name, value: c.total, fill: sliceColor(i) }));
  if (rest.length > 0) {
    slices.push({
      name: `Lain-lain (${rest.length})`,
      value: rest.reduce((sum, c) => sum + c.total, 0),
      fill: OTHER_COLOR,
    });
  }
  // may point past the end after a refetch returns fewer slices
  const active = selected === null ? undefined : slices[selected];

  // A tap anywhere but on a slice goes back to the total
  useEffect(() => {
    if (selected === null) return;
    const reset = (e: PointerEvent) => {
      const target = e.target as Element;
      if (chartRef.current?.contains(target) && target.closest(".recharts-sector")) return;
      setSelected(null);
    };
    document.addEventListener("pointerdown", reset);
    return () => document.removeEventListener("pointerdown", reset);
  }, [selected]);

  return (
    <div ref={chartRef} className="relative h-52.5">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius={72}
            outerRadius={100}
            startAngle={90}
            endAngle={-270}
            stroke="var(--card)"
            strokeWidth={2}
            isAnimationActive={false}
            onClick={(_, index) => setSelected((s) => (s === index ? null : index))}
            shape={(props: PieSectorShapeProps) => (
              <Sector
                {...props}
                className="cursor-pointer outline-none"
                fillOpacity={!active || selected === props.index ? 1 : 0.3}
              />
            )}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="max-w-32 truncate text-[11px] text-muted-foreground">{active?.name ?? label}</span>
        <FormattedCurrency amount={active?.value ?? total} className="text-base font-semibold" />
        {active && total > 0 && (
          <span className="text-[11px] text-muted-foreground">{((active.value / total) * 100).toFixed(0)}%</span>
        )}
      </div>
    </div>
  );
}

export function ChangeBadge({ pct, goodWhen = "down" }: { pct: number | null; goodWhen?: "up" | "down" }) {
  if (pct === null) {
    return <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">baru</span>;
  }
  const up = pct > 0;
  const good = up === (goodWhen === "up");
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-[11px] tabular-nums",
        good ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400",
      )}
    >
      {up ? "▲" : "▼"} {Math.abs(pct).toFixed(0)}%
    </span>
  );
}


// Same input as the transaction amount field: numeric keypad on phones, "200.000" formatting.
// 0 is shown as an empty field, otherwise clearing the field leaves a "0" that typed digits append to.
function TargetInput({ id, value, onChange }: { id: string; value: number; onChange: (v: number) => void }) {
  return (
    <NumericFormat
      id={id}
      customInput={Input}
      inputMode="numeric"
      thousandSeparator="."
      decimalSeparator=","
      decimalScale={0}
      allowNegative={false}
      placeholder="100.000"
      value={value || ""}
      onValueChange={({ floatValue }) => onChange(floatValue ?? 0)}
    />
  );
}

function TargetDialog({
  open,
  onClose,
  targets,
  onSave,
  totalDays,
  weekendDays,
}: {
  open: boolean;
  onClose: () => void;
  targets: DailyTargets;
  onSave: (t: DailyTargets) => void;
  totalDays: number;
  weekendDays: number;
}) {
  // Draft so the chart doesn't jump on every keystroke; only applied on "Simpan"
  const [draft, setDraft] = useState(targets);
  const cycleTotal = draft.weekday * (totalDays - weekendDays) + draft.weekend * weekendDays;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Target jajan harian</DialogTitle>
          <DialogDescription>Di luar Tagihan dan Investasi. Tersimpan di akun, sama di semua perangkat.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="target-weekday">Senin–Jumat</Label>
            <TargetInput id="target-weekday" value={draft.weekday} onChange={(v) => setDraft({ ...draft, weekday: v })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="target-weekend">Sabtu–Minggu</Label>
            <TargetInput id="target-weekend" value={draft.weekend} onChange={(v) => setDraft({ ...draft, weekend: v })} />
          </div>
        </div>
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          Total jatah siklus ini ({totalDays} hari, {weekendDays} akhir pekan):{" "}
          <FormattedCurrency amount={cycleTotal} className="font-semibold text-foreground" />
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DailyJajanChart({
  data,
  elapsedDays,
  isCurrent,
}: {
  data: CycleData["daily"];
  elapsedDays: number;
  isCurrent: boolean;
}) {
  const fmt = useChartFormatters();
  const { targets, save, isLoading: targetsLoading } = useDailyTargets();
  const [editing, setEditing] = useState(false);

  // Wait for the account's targets so the default ones never flash first
  if (targetsLoading) {
    return (
      <Card aria-busy="true">
        <CardHeader>
          <CardTitle className="text-base">Jajan Harian</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[200px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const rows = data.map((d) => ({ ...d, target: targetFor(d.date, targets), weekend: isWeekend(d.date) }));
  const elapsed = rows.slice(0, elapsedDays);
  const spent = elapsed.reduce((s, d) => s + d.jajan, 0);
  const allowance = elapsed.reduce((s, d) => s + d.target, 0);
  const overDays = elapsed.filter((d) => d.jajan > d.target).length;
  const isOver = spent > allowance;
  const hasData = rows.some((d) => d.jajan > 0);
  const today = isCurrent ? elapsed.at(-1) : undefined;

  // One big purchase (e.g. furniture) would flatten every other bar: cap the scale at 3x the highest target
  const maxTarget = Math.max(targets.weekday, targets.weekend);
  const yCap = maxTarget * 3;
  const isCapped = maxTarget > 0 && rows.some((d) => d.jajan > yCap);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Jajan Harian</CardTitle>
        <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
          <Settings2 className="h-4 w-4" />
          Target
        </Button>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Today at a glance (running cycle only) */}
        {today && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Hari ini · {dayNameId(today.date)}</p>
              <FormattedCurrency amount={today.jajan} className="text-xl font-bold" />
              <p className="text-xs text-muted-foreground">
                dari target <FormattedCurrency amount={today.target} />
              </p>
            </div>
            <StatusPill over={today.jajan > today.target} amount={Math.abs(today.target - today.jajan)} />
          </div>
        )}

        {/* Allowance so far */}
        <div className="space-y-2">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">{isCurrent ? "Jajan sampai hari ini" : "Jajan siklus ini"}</p>
              <p className="text-sm">
                <FormattedCurrency amount={spent} className="font-semibold" />
                <span className="text-muted-foreground">
                  {" "}
                  / <FormattedCurrency amount={allowance} />
                </span>
              </p>
            </div>
            <StatusPill over={isOver} amount={Math.abs(allowance - spent)} />
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className={cn("h-full rounded-full", isOver ? "bg-red-500" : "bg-emerald-500")}
              style={{ width: `${allowance > 0 ? Math.min(spent / allowance, 1) * 100 : 0}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {overDays} dari {elapsed.length} hari lewat target
          </p>
        </div>

        {!hasData ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            Belum ada pengeluaran jajan di siklus ini
          </div>
        ) : (
          <div className="space-y-2">
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={rows} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} minTickGap={8} className="text-muted-foreground" />
                <YAxis
                  tickFormatter={fmt.axis}
                  tick={{ fontSize: 10 }}
                  className="text-muted-foreground"
                  domain={isCapped ? [0, yCap] : [0, "auto"]}
                  allowDataOverflow={isCapped}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                  formatter={(v, name) => [fmt.tooltip(v), name]}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as (typeof rows)[number] | undefined;
                    return row ? `${dayNameId(row.date)}, ${formatDateId(row.date)}` : "";
                  }}
                  contentStyle={tooltipStyle}
                />
                <Bar dataKey="jajan" name="Jajan" radius={[3, 3, 0, 0]}>
                  {rows.map((d) => (
                    <Cell key={d.date} fill={d.jajan > d.target ? EXPENSE : INCOME} />
                  ))}
                </Bar>
                <Line
                  type="step"
                  dataKey="target"
                  name="Target"
                  stroke="var(--muted-foreground)"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: INCOME }} /> Sesuai target
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: EXPENSE }} /> Lewat target
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 border-t-2 border-dashed border-muted-foreground" /> Target
              </span>
              {isCapped && <span>Batang yang mentok di atas: lihat nilai di tooltip</span>}
            </div>
          </div>
        )}
      </CardContent>

      {editing && (
        <TargetDialog
          open
          onClose={() => setEditing(false)}
          targets={targets}
          onSave={save}
          totalDays={rows.length}
          weekendDays={rows.filter((d) => d.weekend).length}
        />
      )}
    </Card>
  );
}

function StatusPill({ over, amount }: { over: boolean; amount: number }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
        over
          ? "bg-red-500/10 text-red-600 dark:text-red-400"
          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      )}
    >
      {over ? "Lewat " : "Sisa "}
      <FormattedCurrency amount={amount} />
    </span>
  );
}
