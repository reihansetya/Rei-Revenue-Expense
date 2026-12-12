"use client";

import { useRef, useState } from "react";
import { Account, Category } from "@/types";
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
import Link from "next/link";
import { Dialog, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialogContent } from "@/components/ui/responsive-dialog";
import { cn, todayWIB } from "@/lib/utils";
import {
  useCreateTransaction,
  useUpdateTransaction,
  TransactionWithRelations,
} from "@/queries/transactions";

interface TransactionFormDialogProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  // Set to edit this transaction; left out to add a new one.
  // The form reads it only on mount, so render with key={transaction.id}.
  transaction?: TransactionWithRelations;
}

// Last used account and category per type, so daily entries need fewer taps.
// Per-browser convenience only: storage can be empty or blocked, and stale IDs are ignored.
const LAST_USED_KEY = "transaction-form:last-used";
type LastUsed = { accountId?: string; categoryIds?: Record<string, string> };

function readLastUsed(): LastUsed {
  try {
    return JSON.parse(localStorage.getItem(LAST_USED_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveLastUsed(value: LastUsed) {
  try {
    localStorage.setItem(LAST_USED_KEY, JSON.stringify(value));
  } catch {
    // ignore: storage unavailable
  }
}

export function TransactionFormDialog({
  open,
  onClose,
  accounts,
  categories,
  transaction,
}: TransactionFormDialogProps) {
  const isEdit = !!transaction;
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const [selectedType, setSelectedType] = useState<string>(
    () => transaction?.type ?? "expense",
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() =>
    transaction ? (transaction.category_id ?? "") : (readLastUsed().categoryIds?.expense ?? ""),
  );
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() =>
    transaction ? (transaction.account_id ?? "") : (readLastUsed().accountId ?? ""),
  );
  const [date, setDate] = useState(() => transaction?.date ?? todayWIB());
  // Bumped after "Simpan & tambah lagi" to remount (clear) amount and note
  const [formKey, setFormKey] = useState(0);
  // The dialog focuses the amount first, so the numeric keypad opens right away
  const amountRef = useRef<HTMLInputElement>(null);

  const filteredCategories = categories.filter((c) => c.type === selectedType);

  // Only IDs that still exist are used (a remembered account may have been deleted)
  const selectedCategory = filteredCategories.find(
    (c) => c.id === selectedCategoryId,
  );
  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);

  function resetForm() {
    const lastUsed = readLastUsed();
    setSelectedType("expense");
    setSelectedCategoryId(lastUsed.categoryIds?.expense ?? "");
    setSelectedAccountId(lastUsed.accountId ?? "");
    setDate(todayWIB());
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  function handleTypeChange(type: string) {
    setSelectedType(type);
    setSelectedCategoryId(readLastUsed().categoryIds?.[type] ?? "");
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const addAnother = submitter?.getAttribute("name") === "add-another";
    const formData = new FormData(e.currentTarget);

    // Clean up the formatted amount (e.g., "1.500.000" -> "1500000")
    const rawAmount = formData.get("amount") as string;
    if (rawAmount) {
      formData.set("amount", rawAmount.replace(/\./g, ""));
    }

    formData.set("type", selectedType);
    formData.set("category_id", selectedCategory?.id ?? "");
    formData.set("account_id", selectedAccount?.id ?? "");

    // Success/error toasts and cache invalidation are handled by the mutation hooks
    if (transaction) {
      // Editing an old entry is not a hint for the next one, so "last used" is left alone
      updateMutation.mutate(
        { id: transaction.id, formData },
        { onSuccess: () => onClose() },
      );
      return;
    }

    createMutation.mutate(formData, {
      onSuccess: () => {
        const lastUsed = readLastUsed();
        saveLastUsed({
          accountId: selectedAccount?.id ?? lastUsed.accountId,
          categoryIds: {
            ...lastUsed.categoryIds,
            ...(selectedCategory && { [selectedType]: selectedCategory.id }),
          },
        });

        if (addAnother) {
          // Keep type, category, account and date; clear amount and note
          setFormKey((key) => key + 1);
        } else {
          resetForm();
          onClose();
        }
      },
    });
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    // Bottom sheet on phones, centered dialog on desktop; Escape / outside tap close it
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <ResponsiveDialogContent initialFocus={amountRef}>
        <DialogTitle className="text-lg font-semibold">
          {isEdit ? "Edit Transaksi" : "Tambah Transaksi"}
        </DialogTitle>
        <form key={formKey} onSubmit={handleSubmit} className="space-y-4">
          {/* Type Selector */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant={selectedType === "expense" ? "default" : "outline"}
              className={`flex-1 ${selectedType === "expense" ? "bg-rose-500 hover:bg-rose-600 text-white" : ""}`}
              onClick={() => handleTypeChange("expense")}
            >
              Pengeluaran
            </Button>
            <Button
              type="button"
              variant={selectedType === "income" ? "default" : "outline"}
              className={`flex-1 ${selectedType === "income" ? "bg-emerald-500 hover:bg-emerald-600 text-white" : ""}`}
              onClick={() => handleTypeChange("income")}
            >
              Pemasukan
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Jumlah (Rp)</Label>
            {/* inputMode opens the numeric keypad on phones */}
            <NumericFormat
              id="amount"
              name="amount"
              customInput={Input}
              inputMode="numeric"
              getInputRef={amountRef}
              // Re-focuses after "Simpan & tambah lagi" remounts the form
              autoFocus
              thousandSeparator="."
              decimalSeparator=","
              placeholder="50.000"
              defaultValue={transaction ? Number(transaction.amount) : undefined}
              allowNegative={false}
              required
            />
          </div>

          {/* Kategori: one tap on a chip; tapping the selected chip clears it (category is optional) */}
          <div className="space-y-2">
            <Label id="category-label">Kategori</Label>
            {filteredCategories.length > 0 ? (
              <div
                role="radiogroup"
                aria-labelledby="category-label"
                className="grid grid-cols-4 gap-2"
              >
                {filteredCategories.map((cat) => {
                  const isSelected = cat.id === selectedCategory?.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() =>
                        setSelectedCategoryId(isSelected ? "" : cat.id)
                      }
                      className={cn(
                        "flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSelected
                          ? "border-transparent ring-2"
                          : "hover:bg-muted",
                      )}
                      style={
                        isSelected
                          ? {
                              backgroundColor: `${cat.color}20`,
                              ["--tw-ring-color" as string]: cat.color,
                            }
                          : undefined
                      }
                    >
                      <span className="text-xl leading-none">{cat.icon}</span>
                      <span
                        className={cn(
                          "w-full truncate text-center text-[11px] leading-tight",
                          isSelected ? "font-semibold" : "text-muted-foreground",
                        )}
                      >
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Belum ada kategori{" "}
                {selectedType === "income" ? "pemasukan" : "pengeluaran"}.{" "}
                <Link href="/categories" className="text-primary underline">
                  Tambah di halaman Kategori
                </Link>
              </p>
            )}
          </div>

          {/* Akun — controlled, tidak pakai name di Select */}
          <div className="space-y-2">
            <Label>Dompet</Label>
            <Select
              value={selectedAccount?.id ?? ""}
              onValueChange={(val) => setSelectedAccountId(val || "")}
            >
              <SelectTrigger>
                <SelectValue placeholder="Pilih dompet">
                  {selectedAccount ? selectedAccount.name : "Pilih dompet"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {accounts.map((acc) => (
                  <SelectItem key={acc.id} value={acc.id}>
                    {acc.name}
                  </SelectItem>
                ))}
                {accounts.length === 0 && (
                  <SelectItem value="none" disabled>
                    Belum ada dompet
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Tanggal</Label>
            <Input
              id="date"
              name="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Catatan (opsional)</Label>
            <Input
              id="description"
              name="description"
              placeholder="Makan siang, belanja, dll"
              defaultValue={transaction?.description ?? ""}
            />
          </div>

          {/* Phone: two big buttons at the bottom (close with the X or a tap outside).
              Desktop: Batal / tambah lagi / Simpan on the right. */}
          <div className="grid grid-cols-2 gap-2 pt-2 md:flex md:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              className="hidden md:inline-flex"
            >
              Batal
            </Button>
            {!isEdit && (
              <Button
                type="submit"
                name="add-another"
                variant="secondary"
                disabled={isSaving}
                className="h-11 md:h-9"
              >
                Simpan & tambah lagi
              </Button>
            )}
            <Button
              type="submit"
              disabled={isSaving}
              className={cn("h-11 md:h-9", isEdit && "col-span-2")}
            >
              {isSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </form>
      </ResponsiveDialogContent>
    </Dialog>
  );
}
