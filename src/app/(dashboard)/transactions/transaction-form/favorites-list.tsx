"use client";

import { ChevronLeft } from "lucide-react";
import { FormattedCurrency } from "@/components/ui/formatted-currency";
import { cn } from "@/lib/utils";
import type { FrequentTransaction } from "@/lib/transaction-habits";
import type { Account, Category } from "@/types";

// Transactions recorded often lately. Like the wallet picker: a view inside the sheet on
// phones, a panel beside the drawer on desktop. Picking one fills the form; the user still
// taps Simpan.
export function FavoritesList({
  variant,
  favorites,
  loading,
  categories,
  accounts,
  onPick,
  onBack,
}: {
  variant: "sheet" | "palette";
  favorites: FrequentTransaction[];
  loading: boolean;
  categories: Category[];
  accounts: Account[];
  onPick: (favorite: FrequentTransaction) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={cn(
          "flex shrink-0 items-center gap-1",
          variant === "sheet" ? "px-2 pt-1.5 pb-1" : "px-4 pt-3 pb-1",
        )}
      >
        {variant === "sheet" && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke form"
            className="flex size-11 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h2 className={cn("font-bold", variant === "sheet" ? "text-lg" : "text-base")}>
            Transaksi favorit
          </h2>
          <p className="text-xs text-muted-foreground">
            Sering kamu catat dalam 90 hari terakhir
          </p>
        </div>
      </div>
      {loading ? (
        <div aria-busy="true" aria-label="Memuat favorit" className="flex flex-col gap-2 px-4 py-2 pb-4">
          {[0, 1, 2].map((i) => (
            <div key={i} aria-hidden className="h-12 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : favorites.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Belum ada favorit</p>
          <p className="mt-1 text-xs">
            Transaksi dengan catatan dan jumlah yang sama akan muncul di sini setelah dicatat 2 kali
          </p>
        </div>
      ) : null}
      <ul
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain py-1",
          variant === "sheet" ? "pb-[env(safe-area-inset-bottom)]" : "px-2 pb-2",
        )}
      >
        {favorites.map((fav) => {
          const category = categories.find((c) => c.id === fav.categoryId);
          const account = accounts.find((a) => a.id === fav.accountId);
          const meta = [category?.name ?? "Tanpa kategori", account?.name, `${fav.count}× dicatat`]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={`${fav.type}|${fav.description}|${fav.amount}|${fav.categoryId ?? ""}`}>
              <button
                type="button"
                onClick={() => onPick(fav)}
                className={cn(
                  "flex w-full items-center gap-3 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
                  variant === "sheet" ? "min-h-15 px-4 py-2" : "min-h-12 rounded-xl px-2.5 py-1.5",
                )}
              >
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-[10px] text-base"
                  style={{ backgroundColor: `${category?.color ?? "#6B7280"}26` }}
                  aria-hidden
                >
                  {category?.icon ?? (fav.type === "income" ? "💰" : "💸")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{fav.description}</span>
                  <span className="block truncate text-xs text-muted-foreground">{meta}</span>
                </span>
                <FormattedCurrency
                  amount={fav.amount}
                  showSign
                  sign={fav.type === "income" ? "+" : "-"}
                  className={cn(
                    "shrink-0 text-sm font-bold",
                    fav.type === "income" ? "text-emerald-500" : "text-rose-500",
                  )}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
