"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { Coins, TrendingUp, TrendingDown, Minus, Pencil } from "lucide-react";
import { NumericFormat } from "react-number-format";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { GOLD_BRANDS, parseGrams } from "@/lib/gold";
import { updateGoldHolding } from "./actions";
import type { Account, GoldPrice } from "@/types";

export interface GoldHolding {
  account: Account;
  grams: number;
  invested: number;
  // grams x latest buyback; falls back to the stored balance while no price exists
  value: number;
  gainLoss: number;
  gainLossPct: number;
}

// Live valuation: shows the real P/L right away instead of waiting for the next sync
export function toGoldHolding(
  account: Account,
  invested: number,
  prices: GoldPrice[],
): GoldHolding {
  const grams = Number(account.gold_grams);
  const price = prices.find((p) => p.brand === account.gold_brand);
  const value = price ? Math.round(grams * price.buyback_price) : Number(account.balance);
  const gainLoss = value - invested;
  return {
    account,
    grams,
    invested,
    value,
    gainLoss,
    gainLossPct: invested > 0 ? (gainLoss / invested) * 100 : 0,
  };
}

const formatGrams = (grams: number) =>
  grams.toLocaleString("id-ID", { maximumFractionDigits: 4 });

const formatPct = (pct: number) =>
  `${pct > 0 ? "+" : ""}${pct.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;

// Sign, arrow and color together, so gain/loss never relies on color alone
function GainLoss({ amount, pct, size = "sm" }: { amount: number; pct: number; size?: "sm" | "lg" }) {
  const Icon = amount === 0 ? Minus : amount > 0 ? TrendingUp : TrendingDown;
  const color =
    amount === 0 ? "text-muted-foreground" : amount > 0 ? "text-emerald-600" : "text-red-600";
  return (
    <div className={`flex flex-wrap items-center gap-x-1 ${color} ${size === "lg" ? "text-base font-bold" : "text-xs font-medium"}`}>
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <Icon className={`shrink-0 ${size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"}`} />
        <FormattedCurrency amount={Math.abs(amount)} showSign sign={amount < 0 ? "-" : "+"} />
      </span>
      <span className="whitespace-nowrap">({formatPct(pct)})</span>
    </div>
  );
}

// Correct a typo in grams or capital without touching transfers
function EditGoldDialog({ holding, onClose }: { holding: GoldHolding | null; onClose: () => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!holding) return;
    const formData = new FormData(e.currentTarget);
    const grams = parseGrams(formData.get("grams"));
    const invested = Number(String(formData.get("invested") ?? "").replace(/\./g, ""));
    if (grams === null || !Number.isFinite(invested)) {
      toast.error("Isi gram dan modal dengan benar");
      return;
    }

    setSaving(true);
    const result = await updateGoldHolding(holding.account.id, grams, invested);
    setSaving(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Data emas berhasil diperbarui", { duration: 1500 });
    onClose();
    router.refresh();
  }

  return (
    <Dialog open={!!holding} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Koreksi {holding?.account.name}</DialogTitle>
          <DialogDescription>
            Perbaiki salah ketik gram atau modal. Untuk pembelian baru, gunakan Transfer ke akun ini.
          </DialogDescription>
        </DialogHeader>
        {holding && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="grams">Total Gram</Label>
              <NumericFormat
                id="grams"
                name="grams"
                customInput={Input}
                inputMode="decimal"
                decimalSeparator=","
                decimalScale={4}
                allowNegative={false}
                defaultValue={String(holding.grams).replace(".", ",")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invested">Modal (total harga beli)</Label>
              <NumericFormat
                id="invested"
                name="invested"
                customInput={Input}
                inputMode="numeric"
                thousandSeparator="."
                decimalSeparator=","
                decimalScale={0}
                allowNegative={false}
                defaultValue={Math.round(holding.invested)}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function GoldHoldings({
  holdings,
  prices,
}: {
  holdings: GoldHolding[];
  prices: GoldPrice[];
}) {
  const totalGrams = holdings.reduce((sum, h) => sum + h.grams, 0);
  const totalValue = holdings.reduce((sum, h) => sum + h.value, 0);
  const totalInvested = holdings.reduce((sum, h) => sum + h.invested, 0);
  const totalGainLoss = totalValue - totalInvested;
  const latestDate = prices.map((p) => p.price_date).sort().at(-1);
  const [editing, setEditing] = useState<GoldHolding | null>(null);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Coins className="h-4 w-4 text-amber-500" />
          Emas
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Nilai dihitung dari harga buyback (harga jual kembali), yaitu uang yang Anda terima
          jika emas dijual hari ini.
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Totals: value first, then P/L, then grams */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-3 rounded-lg bg-amber-500/5 border border-amber-500/20 p-3">
          <div className="min-w-0 col-span-2 sm:col-span-1">
            <p className="text-xs text-muted-foreground">Nilai sekarang</p>
            <FormattedCurrency amount={totalValue} className="text-xl sm:text-lg font-bold block truncate" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Untung / Rugi</p>
            <GainLoss
              amount={totalGainLoss}
              pct={totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0}
              size="lg"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Total emas</p>
            <p className="text-lg font-bold tabular-nums">{formatGrams(totalGrams)} gr</p>
          </div>
        </div>

        {/* Holdings */}
        <div className="space-y-2">
          {holdings.map((h) => {
            const brand = h.account.gold_brand ? GOLD_BRANDS[h.account.gold_brand] : null;
            const avgPrice = h.grams > 0 ? h.invested / h.grams : 0;
            return (
              <div
                key={h.account.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="font-medium truncate min-w-0">{h.account.name}</p>
                    {brand && (
                      <span className="shrink-0 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {brand.label}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatGrams(h.grams)} gr · modal <FormattedCurrency amount={h.invested} />
                  </p>
                  {avgPrice > 0 && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Rata-rata <FormattedCurrency amount={Math.round(avgPrice)} />/gr
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-0 pt-2 sm:pt-0">
                  <div className="flex flex-col sm:items-end gap-0.5">
                    <FormattedCurrency amount={h.value} className="font-bold" />
                    <GainLoss amount={h.gainLoss} pct={h.gainLossPct} />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 md:h-8 md:w-8 shrink-0"
                    onClick={() => setEditing(h)}
                    aria-label={`Koreksi ${h.account.name}`}
                    title="Koreksi gram / modal"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Reference prices */}
        <div className="rounded-lg border border-dashed p-3 space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Harga per gram
            {latestDate &&
              ` · update ${format(new Date(latestDate), "d MMM yyyy", { locale: id })}`}
          </p>
          {prices.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Harga belum tersedia. Sinkron otomatis tiap hari kerja pukul 12.00 WIB.
            </p>
          ) : (
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-xs tabular-nums">
              <span />
              <span className="text-right text-muted-foreground">Beli</span>
              <span className="text-right text-muted-foreground">Buyback</span>
              {prices.map((p) => (
                <div key={p.brand} className="contents">
                  <span className="font-medium min-w-0">{GOLD_BRANDS[p.brand].label}</span>
                  <FormattedCurrency amount={p.sell_price} className="text-right text-muted-foreground" />
                  <FormattedCurrency amount={p.buyback_price} className="text-right font-medium" />
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
      <EditGoldDialog holding={editing} onClose={() => setEditing(null)} />
    </Card>
  );
}
