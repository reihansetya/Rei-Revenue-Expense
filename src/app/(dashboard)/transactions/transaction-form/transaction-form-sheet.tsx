"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Check, ChevronRight, MoreHorizontal, Star, X } from "lucide-react";
import { NumericFormat } from "react-number-format";
import { toast } from "sonner";
import { Drawer, DrawerClose, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Nominal } from "@/components/ui/formatted-currency";
import { useIsDesktop } from "@/hooks/use-media-query";
import { addDays } from "@/lib/cycle";
import { MINUS, formatRupiah } from "@/lib/format";
import type { FrequentTransaction } from "@/lib/transaction-habits";
import { cn, todayWIB } from "@/lib/utils";
import {
  TOP_CARD_COUNT,
  canAutoSelect,
  entryDateLabel,
  groupWallets,
  lastUsedLabel,
  unusedLabel,
  type EntryType,
  type LastUsedByType,
} from "@/lib/wallet-order";
import { useCategoryUsage } from "@/queries/categories";
import {
  useAccountLastUsed,
  useCreateTransaction,
  useFavoriteTransactions,
  useUpdateTransaction,
  type TransactionWithRelations,
} from "@/queries/transactions";
import type { Account, Category } from "@/types";
import { clearDraft, readDraft, saveDraft } from "./draft";
import { FavoritesList } from "./favorites-list";
import { Kbd } from "@/components/ui/kbd";
import { FieldLabel } from "./form-ui";
import { WalletPicker } from "./wallet-picker";
import { WalletTile } from "./wallet-tile";

export interface TransactionFormSheetProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  // Set to edit this transaction; left out to add a new one
  transaction?: TransactionWithRelations;
  // "Lanjutkan" on the "Draft disimpan" toast: reopen the add form
  onResumeDraft?: () => void;
}

type CloseReason = string;
interface FormBodyHandle {
  // false: the close was used to leave the wallet/favorites view instead
  requestClose: (reason: CloseReason) => boolean;
}

// Bottom sheet on phones (swipe down, backdrop, ×), side drawer on desktop (also Esc).
// The form body mounts each time the drawer opens, so every opening starts fresh.
export function TransactionFormSheet({
  open,
  onClose,
  accounts,
  categories,
  transaction,
  onResumeDraft,
}: TransactionFormSheetProps) {
  const isDesktop = useIsDesktop();
  const bodyRef = useRef<FormBodyHandle>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  function handleOpenChange(next: boolean, details: { reason: CloseReason }) {
    if (next) return;
    if (bodyRef.current && !bodyRef.current.requestClose(details.reason)) return;
    onClose();
  }

  return (
    <Drawer
      open={open}
      onOpenChange={handleOpenChange}
      swipeDirection={isDesktop ? "right" : "down"}
    >
      <DrawerContent
        initialFocus={amountRef}
        overlayClassName="bg-black/55 supports-backdrop-filter:backdrop-blur-none md:bg-black/45"
        className={cn(
          "border-border/80 bg-popover",
          "data-[swipe-direction=down]:rounded-t-3xl",
          "data-[swipe-direction=right]:w-120 data-[swipe-direction=right]:max-w-full data-[swipe-direction=right]:rounded-none",
        )}
      >
        <FormBody
          // Another row opened while the last one is still animating out starts clean
          key={transaction?.id ?? "new"}
          ref={bodyRef}
          amountRef={amountRef}
          isDesktop={isDesktop}
          onClose={onClose}
          accounts={accounts}
          categories={categories}
          transaction={transaction}
          onResumeDraft={onResumeDraft}
        />
      </DrawerContent>
    </Drawer>
  );
}

// ─── Last used category per type (per browser) ───────────────────────────────

// Per-browser convenience only: storage can be empty or blocked, and stale IDs are ignored.
// (accountId from older versions is ignored: wallets now follow "terakhir dipakai".)
const LAST_USED_KEY = "transaction-form:last-used";
type LastUsed = { categoryIds?: Record<string, string> };

function readLastUsed(): LastUsed {
  try {
    return JSON.parse(localStorage.getItem(LAST_USED_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveLastCategory(type: EntryType, categoryId: string) {
  try {
    const lastUsed = readLastUsed();
    localStorage.setItem(
      LAST_USED_KEY,
      JSON.stringify({ ...lastUsed, categoryIds: { ...lastUsed.categoryIds, [type]: categoryId } }),
    );
  } catch {
    // ignore: storage unavailable
  }
}

// ─── Form body ───────────────────────────────────────────────────────────────

const QUICK_AMOUNTS = [
  { label: "+5rb", aria: "Tambah 5 ribu", apply: (n: number) => n + 5_000 },
  { label: "+10rb", aria: "Tambah 10 ribu", apply: (n: number) => n + 10_000 },
  { label: "+50rb", aria: "Tambah 50 ribu", apply: (n: number) => n + 50_000 },
  { label: "+100rb", aria: "Tambah 100 ribu", apply: (n: number) => n + 100_000 },
  { label: "000", aria: "Kali seribu (tambah tiga nol)", apply: (n: number) => n * 1_000 },
];

const CATEGORY_PREVIEW = 8;

type View = "form" | "wallet" | "favorites";

interface Initial {
  type: EntryType;
  amount: number;
  accountId: string;
  // A wallet the user (or a draft/edit/favorite) chose: kept when the type toggles
  walletTouched: boolean;
  categoryId: string;
  date: string;
  description: string;
}

function initialState(transaction: TransactionWithRelations | undefined): Initial {
  if (transaction) {
    return {
      type: transaction.type === "income" ? "income" : "expense",
      amount: Number(transaction.amount),
      accountId: transaction.account_id ?? "",
      walletTouched: true,
      categoryId: transaction.category_id ?? "",
      date: transaction.date,
      description: transaction.description ?? "",
    };
  }
  const draft = readDraft();
  if (draft) return { ...draft, walletTouched: !!draft.accountId };
  return {
    type: "expense",
    amount: 0,
    accountId: "",
    walletTouched: false,
    categoryId: readLastUsed().categoryIds?.expense ?? "",
    date: todayWIB(),
    description: "",
  };
}

function FormBody({
  ref,
  amountRef,
  isDesktop,
  onClose,
  accounts,
  categories,
  transaction,
  onResumeDraft,
}: Omit<TransactionFormSheetProps, "open"> & {
  ref: React.Ref<FormBodyHandle>;
  amountRef: React.RefObject<HTMLInputElement | null>;
  isDesktop: boolean;
}) {
  const isEdit = !!transaction;
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const { data: favorites = [] } = useFavoriteTransactions(!isEdit);
  const { data: usage = {} } = useCategoryUsage();

  const [initial] = useState(() => initialState(transaction));
  const [type, setType] = useState<EntryType>(initial.type);
  const [amount, setAmount] = useState(initial.amount);
  const [accountId, setAccountId] = useState(initial.accountId);
  const [walletTouched, setWalletTouched] = useState(initial.walletTouched);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [date, setDate] = useState(initial.date);
  const [description, setDescription] = useState(initial.description);
  const [view, setView] = useState<View>("form");
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Saved (or closed by the parent after saving): closing must not keep a draft
  const savedRef = useRef(false);
  // Blocks a second submit fired before React re-renders with isPending
  const submittingRef = useRef(false);
  const allWalletsRef = useRef<HTMLButtonElement>(null);
  const walletRowRef = useRef<HTMLDivElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  // Wallet order is read once per opening and then frozen: saving ("Simpan & catat lagi")
  // must not reshuffle the cards under the user's thumb. undefined = still loading.
  const lastUsedQuery = useAccountLastUsed();
  const [snapshot, setSnapshot] = useState<LastUsedByType | null | undefined>(undefined);
  if (snapshot === undefined && !lastUsedQuery.isPending) {
    setSnapshot(lastUsedQuery.data ?? null);
  }
  const lastUsed = snapshot?.[type] ?? null;
  const groups = groupWallets(accounts, lastUsed, type);

  // The chosen wallet when it is still valid for this type (the edited transaction's own
  // wallet always is), otherwise the wallet last used for this type
  const chosen = accounts.find((a) => a.id === accountId);
  const keepChosen =
    !!chosen && (canAutoSelect(chosen, type) || chosen.id === transaction?.account_id);
  const selectedAccount = keepChosen
    ? chosen
    : snapshot !== undefined
      ? accounts.find((a) => a.id === groups.defaultId)
      : undefined;

  let walletCards = groups.topCards;
  if (selectedAccount && !walletCards.some((a) => a.id === selectedAccount.id)) {
    // Picked from "Semua": shown in the last card so the choice stays visible
    walletCards = [...walletCards.slice(0, TOP_CARD_COUNT - 1), selectedAccount];
  }
  const listedCount =
    groups.recent.length +
    groups.unused.length +
    groups.investment.length +
    (type === "income" ? groups.allocated.length : 0);
  const moreWallets = Math.max(listedCount - walletCards.length, 0);

  // Most used (last 90 days) first; ties keep the alphabetical order (sort is stable)
  const typeCategories = categories
    .filter((c) => c.type === type)
    .sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));
  const selectedCategory = typeCategories.find((c) => c.id === categoryId);
  let visibleCategories = typeCategories;
  if (!showAllCategories && typeCategories.length > CATEGORY_PREVIEW) {
    visibleCategories = typeCategories.slice(0, CATEGORY_PREVIEW);
    if (selectedCategory && !visibleCategories.includes(selectedCategory)) {
      visibleCategories = [...visibleCategories.slice(0, CATEGORY_PREVIEW - 1), selectedCategory];
    }
  }

  const today = todayWIB();
  const yesterday = addDays(today, -1);
  const isCustomDate = date !== today && date !== yesterday;

  const isSaving = createMutation.isPending || updateMutation.isPending;

  // Phone: scroll the card row (only sideways) so the selected wallet is fully visible
  const selectedWalletId = selectedAccount?.id;
  useEffect(() => {
    const row = walletRowRef.current;
    const card = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (isDesktop || !row || !card) return;
    const r = row.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    if (c.right > r.right) row.scrollBy({ left: c.right - r.right + 8, behavior: "smooth" });
    else if (c.left < r.left) row.scrollBy({ left: c.left - r.left - 8, behavior: "smooth" });
  }, [selectedWalletId, isDesktop]);
  const expense = type === "expense";

  useImperativeHandle(ref, () => ({
    requestClose(reason) {
      // Backdrop, swipe and Esc first leave the wallet/favorites view; × closes everything
      if (view !== "form" && reason !== "close-press") {
        setView("form");
        return false;
      }
      if (!isEdit && !savedRef.current) {
        if (amount > 0) {
          saveDraft({
            type,
            amount,
            accountId: walletTouched ? (selectedAccount?.id ?? "") : "",
            categoryId: selectedCategory?.id ?? "",
            date,
            description,
          });
          toast("Draft disimpan", {
            duration: 5000,
            action: onResumeDraft ? { label: "Lanjutkan", onClick: onResumeDraft } : undefined,
          });
        } else {
          clearDraft();
        }
      }
      return true;
    },
  }));

  function changeType(next: EntryType) {
    if (next === type) return;
    setType(next);
    setCategoryId(readLastUsed().categoryIds?.[next] ?? "");
    // Not chosen by hand: follow the wallet last used for the new type
    if (!walletTouched) setAccountId("");
  }

  function pickWallet(id: string) {
    setAccountId(id);
    setWalletTouched(true);
  }

  function closePanel() {
    setView("form");
    // Back on the form: focus where the panel was opened from
    if (isDesktop) requestAnimationFrame(() => allWalletsRef.current?.focus());
  }

  // Fills everything but the date (stays as chosen, today by default); the user still taps Simpan
  function applyFavorite(favorite: FrequentTransaction) {
    setType(favorite.type);
    setCategoryId(favorite.categoryId ?? "");
    const favAccount = accounts.find((a) => a.id === favorite.accountId);
    // A deleted wallet, or allocated money for an expense, falls back to the usual default
    if (canAutoSelect(favAccount, favorite.type)) pickWallet(favAccount!.id);
    setAmount(favorite.amount);
    setDescription(favorite.description);
    setView("form");
  }

  function openDatePicker() {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
      input.click();
    }
  }

  function submit(addAnother: boolean) {
    if (submittingRef.current || isSaving) return;
    if (!(amount > 0)) {
      toast.error("Isi jumlah dulu");
      amountRef.current?.focus();
      return;
    }

    const formData = new FormData();
    formData.set("type", type);
    formData.set("amount", String(amount));
    formData.set("description", description.trim());
    formData.set("date", date);
    formData.set("account_id", selectedAccount?.id ?? "");
    formData.set("category_id", selectedCategory?.id ?? "");

    submittingRef.current = true;
    const done = () => {
      submittingRef.current = false;
    };

    // Success/error toasts and cache invalidation are handled by the mutation hooks
    if (transaction) {
      updateMutation.mutate(
        { id: transaction.id, formData },
        {
          onSuccess: () => {
            savedRef.current = true;
            onClose();
          },
          onSettled: done,
        },
      );
      return;
    }

    createMutation.mutate(formData, {
      onSuccess: () => {
        if (selectedCategory) saveLastCategory(type, selectedCategory.id);
        clearDraft();
        if (addAnother) {
          // Keep type, wallet, category and date; clear amount and note
          setAmount(0);
          setDescription("");
          amountRef.current?.focus();
        } else {
          savedRef.current = true;
          onClose();
        }
      },
      onSettled: done,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (view !== "form") return;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submit(false);
      return;
    }
    // Alt+1..3 picks a wallet card (e.code: Option+digit types a symbol on a Mac)
    const digit = /^Digit([1-3])$/.exec(e.code);
    if (e.altKey && digit) {
      const card = walletCards[Number(digit[1]) - 1];
      if (card) {
        e.preventDefault();
        pickWallet(card.id);
      }
    }
  }

  // ─── Pieces ────────────────────────────────────────────────────────────────

  const typeToggle = (
    <div className="grid flex-1 grid-cols-2 gap-1 rounded-[14px] border bg-background/60 p-1">
      {(["expense", "income"] as const).map((t) => {
        const active = type === t;
        return (
          <button
            key={t}
            type="button"
            aria-pressed={active}
            onClick={() => changeType(t)}
            className={cn(
              "h-10 min-w-0 truncate rounded-[10px] px-1 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-9",
              active
                ? cn("font-bold text-white", t === "expense" ? "bg-rose-500" : "bg-emerald-600")
                : "font-medium text-muted-foreground hover:text-foreground",
            )}
          >
            {t === "expense" ? `${MINUS} Pengeluaran` : "+ Pemasukan"}
          </button>
        );
      })}
    </div>
  );

  const showFavorites = !isEdit && favorites.length > 0;
  // Compact, beside the type toggle (phone and desktop): saves a whole row on short phones
  const favoritesButton = showFavorites && (
    <button
      type="button"
      onClick={() => setView("favorites")}
      aria-label={`Pilih dari favorit, ${favorites.length} tersimpan`}
      className="flex h-12.5 shrink-0 items-center gap-2 rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-3 text-[13px] font-semibold text-amber-700 transition-colors hover:bg-amber-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-11.5 md:px-3.5 dark:text-amber-200"
    >
      <Star className="size-4.5 shrink-0 text-amber-400" aria-hidden />
      {/* Narrow phones: star and count only, so "Pengeluaran" keeps its room */}
      <span className="max-[389px]:hidden">Favorit</span>
      <span className="text-xs font-medium text-muted-foreground">{favorites.length}</span>
    </button>
  );

  const amountField = (
    <div>
      <FieldLabel htmlFor="amount">Jumlah</FieldLabel>
      <div
        className={cn(
          "flex items-baseline gap-2 rounded-[14px] border-[1.5px] bg-background/60 px-3.5 py-2 transition-colors",
          expense
            ? "focus-within:border-rose-500 [&_input]:caret-rose-500"
            : "focus-within:border-emerald-500 [&_input]:caret-emerald-500",
        )}
      >
        <span className="text-[15px] font-bold text-muted-foreground" aria-hidden>
          Rp
        </span>
        <NumericFormat
          id="amount"
          getInputRef={amountRef}
          inputMode="numeric"
          autoComplete="off"
          thousandSeparator="."
          decimalSeparator=","
          decimalScale={0}
          allowNegative={false}
          placeholder="0"
          value={amount > 0 ? amount : ""}
          onValueChange={({ floatValue }) => setAmount(floatValue ?? 0)}
          className="h-8.5 w-full min-w-0 bg-transparent text-[26px] leading-[1.3] font-extrabold tracking-[-0.6px] tabular-nums outline-none placeholder:text-muted-foreground/50"
        />
      </div>
      <div className="mt-1.5 flex gap-1.5">
        {QUICK_AMOUNTS.map((q) => (
          <button
            key={q.label}
            type="button"
            aria-label={q.aria}
            // Keep focus (and the phone keyboard) on the amount
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => setAmount((n) => q.apply(n))}
            className="h-8 flex-1 rounded-[9px] border bg-muted/50 text-xs font-semibold text-foreground/85 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {q.label}
          </button>
        ))}
      </div>
    </div>
  );

  const walletLoading = snapshot === undefined && !keepChosen;
  const walletField = (
    <div>
      <FieldLabel
        id="wallet-label"
        right={
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            urut terakhir dipakai
            {isDesktop && <Kbd>Alt 1–3</Kbd>}
          </span>
        }
      >
        Dompet
      </FieldLabel>
      <div
        role="group"
        aria-labelledby="wallet-label"
        className={cn("gap-2", isDesktop ? "grid grid-cols-4 pt-1.5" : "flex")}
      >
        {/* Phone: the cards scroll sideways, "Semua" stays pinned on the right so it is
            never pushed off screen by wide cards. display:contents on desktop keeps the grid */}
        <div
          ref={walletRowRef}
          className={
            isDesktop
              ? "contents"
              : "flex min-w-0 flex-1 gap-2 overflow-x-auto pt-1.5 pr-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          }
        >
          {walletLoading
            ? Array.from({ length: TOP_CARD_COUNT }, (_, i) => (
                <div
                  key={i}
                  aria-hidden
                  className={cn(
                    "h-19 shrink-0 animate-pulse rounded-2xl bg-muted",
                    isDesktop ? "h-20" : "w-23.5",
                  )}
                />
              ))
            : walletCards.map((account, i) => {
                const isSelected = account.id === selectedAccount?.id;
                const at = lastUsed?.[account.id];
                return (
                  <button
                    key={account.id}
                    type="button"
                    aria-pressed={isSelected}
                    aria-keyshortcuts={isDesktop ? `Alt+${i + 1}` : undefined}
                    onClick={() => pickWallet(account.id)}
                    className={cn(
                      "relative flex shrink-0 flex-col justify-between rounded-2xl border-[1.5px] p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      // Phone: as wide as the name needs (within limits); the row scrolls sideways
                      isDesktop ? "h-20 min-w-0" : "h-19 max-w-38 min-w-23.5",
                      isSelected
                        ? "border-emerald-500 bg-emerald-500/12"
                        : "border-border bg-muted/50 hover:bg-muted",
                    )}
                  >
                    {isSelected && (
                      <span className="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-emerald-500 text-emerald-950">
                        <Check className="size-3" strokeWidth={3.5} aria-hidden />
                      </span>
                    )}
                    <span className="flex min-w-0 items-center gap-1.5">
                      <WalletTile account={account} className="size-6.5 rounded-lg text-[10px]" />
                      <span className="truncate text-[13px] font-semibold">{account.name}</span>
                    </span>
                    <span className="min-w-0">
                      <Nominal
                        value={Number(account.balance)}
                        format="rupiah-short"
                        className="block truncate text-xs font-semibold"
                      />
                      <span className="block truncate text-[10px] text-muted-foreground">
                        {at ? lastUsedLabel(at) : unusedLabel(account.created_at, "short")}
                      </span>
                    </span>
                  </button>
                );
              })}
        </div>
        {!walletLoading && (
          <button
            ref={allWalletsRef}
            type="button"
            onClick={() => setView("wallet")}
            aria-label={`Semua dompet, ${moreWallets} lainnya`}
            className={cn(
              "flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-muted-foreground/40 text-xs font-semibold text-foreground/85 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isDesktop ? "h-20" : "mt-1.5 h-19 w-16.5",
            )}
          >
            <MoreHorizontal className="size-4.5" aria-hidden />
            Semua
          </button>
        )}
      </div>
    </div>
  );

  const categoryField = (
    <div>
      <FieldLabel
        id="category-label"
        right={
          typeCategories.length > CATEGORY_PREVIEW && (
            <button
              type="button"
              onClick={() => setShowAllCategories((v) => !v)}
              aria-expanded={showAllCategories}
              className="-my-2 flex h-8 items-center text-xs text-muted-foreground hover:text-foreground"
            >
              {showAllCategories ? "Lebih sedikit" : "Semua kategori"}
              <ChevronRight
                className={cn("size-3.5 transition-transform", showAllCategories && "-rotate-90")}
                aria-hidden
              />
            </button>
          )
        }
      >
        Kategori
      </FieldLabel>
      {typeCategories.length > 0 ? (
        <div role="group" aria-labelledby="category-label" className="grid grid-cols-4 gap-2">
          {visibleCategories.map((cat) => {
            const isSelected = cat.id === selectedCategory?.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={isSelected}
                // Tapping the selected one clears it (category is optional)
                onClick={() => setCategoryId(isSelected ? "" : cat.id)}
                className={cn(
                  "flex h-18 min-w-0 flex-col items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] px-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "font-semibold text-foreground"
                    : "border-border bg-muted/50 font-medium text-foreground/80 hover:bg-muted",
                  isDesktop && "h-16",
                )}
                style={
                  isSelected
                    ? { borderColor: cat.color, backgroundColor: `${cat.color}1f` }
                    : undefined
                }
              >
                <span className="text-xl leading-none" aria-hidden>
                  {cat.icon}
                </span>
                <span className="w-full truncate text-center">{cat.name}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Belum ada kategori {expense ? "pengeluaran" : "pemasukan"}.{" "}
          <Link href="/categories" className="text-primary underline">
            Tambah di halaman Kategori
          </Link>
        </p>
      )}
    </div>
  );

  const chipClass = (active: boolean) =>
    cn(
      "h-11 rounded-xl text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-10",
      active
        ? "border-[1.5px] border-foreground bg-foreground font-bold text-background"
        : "border bg-muted/50 text-foreground/85 hover:bg-muted",
    );

  const dateField = (
    <div className="min-w-0">
      <FieldLabel id="date-label">Tanggal</FieldLabel>
      <div role="group" aria-labelledby="date-label" className="flex gap-1.5">
        <button
          type="button"
          aria-pressed={date === today}
          onClick={() => setDate(today)}
          className={cn(chipClass(date === today), "flex-1")}
        >
          Hari ini
        </button>
        <button
          type="button"
          aria-pressed={date === yesterday}
          onClick={() => setDate(yesterday)}
          className={cn(chipClass(date === yesterday), "flex-1")}
        >
          Kemarin
        </button>
        <button
          type="button"
          aria-pressed={isCustomDate}
          aria-label={isCustomDate ? `Tanggal ${entryDateLabel(date, today)}, ganti` : "Pilih tanggal"}
          onClick={openDatePicker}
          className={cn(
            chipClass(isCustomDate),
            "flex items-center justify-center gap-1.5",
            isDesktop && !isCustomDate ? "w-10 shrink-0" : "flex-[1.3] px-2",
          )}
        >
          <CalendarDays
            className={cn("size-3.75 shrink-0", !isCustomDate && "text-muted-foreground")}
            aria-hidden
          />
          {(!isDesktop || isCustomDate) && (
            <span className="truncate">
              {isCustomDate ? entryDateLabel(date, today) : "Pilih tanggal"}
            </span>
          )}
        </button>
        <input
          ref={dateInputRef}
          type="date"
          tabIndex={-1}
          aria-hidden
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="pointer-events-none absolute size-px opacity-0"
        />
      </div>
    </div>
  );

  const noteField = (
    <div className="min-w-0">
      <FieldLabel
        htmlFor="description"
        right={<span className="text-[11px] text-muted-foreground">opsional</span>}
      >
        Catatan
      </FieldLabel>
      <input
        id="description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder={isDesktop ? "Makan siang di kantor" : "Contoh: makan siang di kantor"}
        autoComplete="off"
        className="h-12 w-full rounded-xl border bg-muted/50 px-3.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/30 md:h-10 md:text-sm"
      />
    </div>
  );

  const summary = (
    <p aria-live="polite" className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      {selectedAccount && (
        <WalletTile account={selectedAccount} className="size-5 rounded-md text-[8px]" />
      )}
      <span className="min-w-0">
        {amount > 0 ? (
          <>
            <span className={cn("font-bold", expense ? "text-rose-400" : "text-emerald-500")}>
              {expense ? MINUS : "+"}
              {formatRupiah(amount)}
            </span>{" "}
            {selectedAccount
              ? `${expense ? "dari" : "ke"} ${selectedAccount.name}`
              : "tanpa dompet"}{" "}
            · {selectedCategory?.name ?? "Tanpa kategori"} · {entryDateLabel(date, today)}
          </>
        ) : (
          "Isi jumlah dulu"
        )}
      </span>
    </p>
  );

  const footer = (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-2.5 border-t bg-popover pt-3",
        isDesktop ? "px-6 pb-5" : "px-4 pb-[calc(22px+env(safe-area-inset-bottom))]",
      )}
    >
      {summary}
      <div
        className={cn(
          "grid gap-2",
          isEdit ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]",
        )}
      >
        {!isEdit && (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => submit(true)}
            className="h-12.5 rounded-[14px] border text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 md:h-11.5"
          >
            Simpan & catat lagi
          </button>
        )}
        <button
          type="submit"
          disabled={isSaving}
          aria-keyshortcuts={isDesktop ? "Control+Enter" : undefined}
          className="flex h-12.5 items-center justify-center gap-2 rounded-[14px] bg-foreground text-[15px] font-bold text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover disabled:opacity-50 md:h-11.5"
        >
          {isSaving ? "Menyimpan..." : "Simpan"}
          {isDesktop && !isSaving && (
            <Kbd className="border-background/20 bg-background/10 text-background/70">Ctrl ↵</Kbd>
          )}
        </button>
      </div>
    </div>
  );

  // ─── Layout ────────────────────────────────────────────────────────────────

  const wallets = (variant: "sheet" | "palette") => (
    <WalletPicker
      variant={variant}
      accounts={accounts}
      lastUsed={lastUsed}
      type={type}
      selectedId={selectedAccount?.id ?? ""}
      onPick={(id) => {
        pickWallet(id);
        closePanel();
      }}
      onBack={closePanel}
    />
  );
  const favoritesPanel = (variant: "sheet" | "palette") => (
    <FavoritesList
      variant={variant}
      favorites={favorites}
      categories={categories}
      accounts={accounts}
      onPick={(fav) => {
        applyFavorite(fav);
        if (isDesktop) requestAnimationFrame(() => amountRef.current?.focus());
      }}
      onBack={closePanel}
    />
  );

  // Phones: the wallet/favorites list replaces the form inside the same (shorter) sheet
  if (!isDesktop && view !== "form") {
    return (
      <div className="flex max-h-[69vh] min-h-0 flex-col">
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/40" />
        <DrawerTitle className="sr-only">
          {view === "wallet" ? "Pilih dompet" : "Transaksi favorit"}
        </DrawerTitle>
        {view === "wallet" ? wallets("sheet") : favoritesPanel("sheet")}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      onKeyDown={handleKeyDown}
      className={cn("flex min-h-0 flex-col", isDesktop ? "h-full" : "max-h-[77vh]")}
    >
      {!isDesktop && (
        <div aria-hidden className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/40" />
      )}
      <div
        className={cn(
          "flex shrink-0 items-start justify-between gap-3",
          isDesktop ? "px-6 pt-5 pb-3" : "px-4 pt-2 pb-1",
        )}
      >
        <div className={cn("min-w-0", !isDesktop && "pt-2.5")}>
          <DrawerTitle className="text-lg font-bold text-foreground">
            {isEdit ? "Edit transaksi" : "Catat transaksi"}
          </DrawerTitle>
          {isDesktop && (
            <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
              {!isEdit && (
                <>
                  <Kbd>N</Kbd> buka ·{" "}
                </>
              )}
              <Kbd>Esc</Kbd> tutup · <Kbd>Ctrl ↵</Kbd> simpan
            </p>
          )}
        </div>
        <DrawerClose
          aria-label="Tutup"
          className={cn(
            "flex shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isDesktop ? "size-10 rounded-xl border" : "-mr-1.5 size-11 rounded-full",
          )}
        >
          <X className="size-5" aria-hidden />
        </DrawerClose>
      </div>

      <div
        className={cn(
          // shrink-0: in an overflowing flex column the fields would otherwise be squeezed
          "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain *:shrink-0",
          isDesktop ? "gap-5 px-6 pt-1 pb-6" : "gap-4 px-4 pt-1 pb-6",
        )}
      >
        <div className="flex gap-2">
          {typeToggle}
          {favoritesButton}
        </div>
        {amountField}
        {walletField}
        {categoryField}
        {isDesktop ? (
          <div className="grid grid-cols-2 gap-4">
            {dateField}
            {noteField}
          </div>
        ) : (
          <>
            {dateField}
            {noteField}
          </>
        )}
      </div>

      {footer}

      {/* Desktop: the wallet/favorites list floats beside the drawer, the form stays visible.
          Absolute to the drawer popup (the nearest positioned box), so it isn't clipped */}
      {isDesktop && view !== "form" && (
        <div
          role="dialog"
          aria-label={view === "wallet" ? "Pilih dompet" : "Transaksi favorit"}
          className="absolute right-[calc(100%+12px)] bottom-14 flex max-h-[calc(100dvh-7rem)] w-97.5 flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl shadow-black/40"
          style={{ height: view === "wallet" ? 552 : undefined }}
        >
          {view === "wallet" ? wallets("palette") : favoritesPanel("palette")}
        </div>
      )}
    </form>
  );
}
