"use client";

import { useState } from "react";
import { Account } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { NumericFormat } from "react-number-format";
import { GOLD_BRANDS } from "@/lib/gold";

const ACCOUNT_COLORS = [
  "#3B82F6",
  "#10B981",
  "#EF4444",
  "#F97316",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#6366F1",
];

interface AccountFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (formData: FormData) => Promise<void>;
  title: string;
  defaultValues?: Account;
}

export function AccountFormDialog({
  open,
  onClose,
  onSubmit,
  title,
  defaultValues,
}: AccountFormDialogProps) {
  const [loading, setLoading] = useState(false);
  const [selectedColor, setSelectedColor] = useState(
    defaultValues?.color || "#3B82F6",
  );
  const [type, setType] = useState<string>(defaultValues?.type || "bank");
  const [goldBrand, setGoldBrand] = useState<string>(
    defaultValues?.gold_brand || "none",
  );
  const isGold = type === "investment" && goldBrand !== "none";

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);

    // Clean up formatted balance (remove dots)
    const rawBalance = formData.get("balance") as string;
    if (rawBalance) {
      formData.set("balance", rawBalance.replace(/\./g, ""));
    }

    formData.set("color", selectedColor);
    await onSubmit(formData);
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-50 w-full max-w-md rounded-lg bg-background border p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">{title}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nama Dompet</Label>
            <Input
              id="name"
              name="name"
              placeholder="Contoh: BCA, GoPay, Cash"
              defaultValue={defaultValues?.name}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Tipe Dompet</Label>
            <Select
              name="type"
              value={type}
              onValueChange={(val) => setType(val || "bank")}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih tipe dompet" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bank">Rekening Bank</SelectItem>
                <SelectItem value="ewallet">E-Wallet</SelectItem>
                <SelectItem value="cash">Uang Tunai</SelectItem>
                <SelectItem value="investment">Investasi</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === "investment" && (
            <div className="space-y-2">
              <Label htmlFor="gold_brand">Jenis Emas</Label>
              <Select
                name="gold_brand"
                value={goldBrand}
                onValueChange={(val) => setGoldBrand(val || "none")}
              >
                <SelectTrigger>
                  <SelectValue>
                    {goldBrand === "none"
                      ? "Bukan emas"
                      : GOLD_BRANDS[goldBrand as keyof typeof GOLD_BRANDS]
                          .label}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Bukan emas</SelectItem>
                  {Object.entries(GOLD_BRANDS).map(([brand, { label }]) => (
                    <SelectItem key={brand} value={brand}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {isGold && (
            <div className="space-y-2">
              <Label htmlFor="gold_grams">Total Gram</Label>
              <NumericFormat
                id="gold_grams"
                name="gold_grams"
                customInput={Input}
                inputMode="decimal"
                decimalSeparator=","
                decimalScale={4}
                allowNegative={false}
                placeholder="Contoh: 1 atau 0,5"
                defaultValue={
                  defaultValues?.gold_grams
                    ? String(defaultValues.gold_grams).replace(".", ",")
                    : undefined
                }
                required
              />
              <p className="text-xs text-muted-foreground">
                Saldo dihitung otomatis dari gram × harga buyback setiap hari
                kerja.
              </p>
            </div>
          )}

          {!defaultValues && (
            <div className="space-y-2">
              <Label htmlFor="balance">
                {isGold ? "Modal (total harga beli)" : "Saldo Awal"}
              </Label>
              <NumericFormat
                id="balance"
                name="balance"
                customInput={Input}
                thousandSeparator="."
                decimalSeparator=","
                placeholder="50.000"
                allowNegative={false}
                required
              />
            </div>
          )}

          <label
            htmlFor="is_allocated"
            className="flex items-start gap-3 rounded-md border p-3 cursor-pointer"
          >
            <input
              id="is_allocated"
              name="is_allocated"
              type="checkbox"
              defaultChecked={defaultValues?.is_allocated ?? false}
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-medium">Dana Teralokasi</span>
              <span className="block text-xs text-muted-foreground">
                Saldo tidak dihitung di total. Cocok untuk uang yang sudah punya
                tujuan, mis. kontrakan.
              </span>
            </span>
          </label>

          <div className="space-y-2">
            <Label>Warna</Label>
            <div className="flex gap-2 flex-wrap">
              {ACCOUNT_COLORS.map((color) => (
                <Button
                  key={color}
                  type="button"
                  className={`h-8 w-8 rounded-full transition-all ${selectedColor === color ? "ring-2 ring-offset-2 ring-primary" : "hover:scale-110"}`}
                  style={{ backgroundColor: color }}
                  onClick={() => setSelectedColor(color)}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
