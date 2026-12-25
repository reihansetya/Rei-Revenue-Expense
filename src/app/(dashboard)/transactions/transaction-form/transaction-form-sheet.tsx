"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, MoreHorizontal, Star } from "lucide-react";
import { toast } from "sonner";
import {
  AmountField,
  DateField,
  EntryDrawer,
  NoteField,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SidePanel,
  type QuickAmount,
} from "@/components/entry-form/fields";
import { FieldLabel } from "@/components/entry-form/form-ui";
import { WalletTile } from "@/components/entry-form/wallet-tile";
import { Nominal } from "@/components/ui/formatted-currency";
import { useIsDesktop } from "@/hooks/use-media-query";
import { MINUS, formatRupiah } from "@/lib/format";
import type { FrequentTransaction } from "@/lib/transaction-habits";
import { cn, todayWIB } from "@/lib/utils";
import {
  TOP_CARD_COUNT,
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
import { WalletPicker } from "./wallet-picker";

export type LoadState = "loading" | "error" | "ready";

/** What a new transaction starts with when it is added for a given day */
export interface EntryPreset {
  date: string;
  type: EntryType;
  categoryId?: string;
}

export interface TransactionFormSheetProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  // Whether the lists above are really loaded; an empty list only means "none" when ready
  accountsState?: LoadState;
  categoriesState?: LoadState;
  // Load the lists that failed again
  onRetry?: () => void;
  // Set to edit this transaction; left out to add a new one
  transaction?: TransactionWithRelations;
  // Only when adding
  preset?: EntryPreset;
  // "Lanjutkan" on the "Draft disimpan" toast: reopen the add form
  onResumeDraft?: () => void;
}

type CloseReason = string;
interface FormBodyHandle {
  // false: the close was used to leave the wallet/favorites view instead
  requestClose: (reason: CloseReason) => boolean;
}

// Bottom sheet on phones, side drawer on desktop (see EntryDrawer)
export function TransactionFormSheet({
  open,
  onClose,
  accounts,
  categories,
  accountsState,
  categoriesState,
  onRetry,
  transaction,
  preset,
  onResumeDraft,
}: TransactionFormSheetProps) {
  const isDesktop = useIsDesktop();
  const bodyRef = useRef<FormBodyHandle>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  function handleCloseRequest(reason: CloseReason) {
    if (bodyRef.current && !bodyRef.current.requestClose(reason)) return;
    onClose();
  }

  return (
    <EntryDrawer
      open={open}
      isDesktop={isDesktop}
      initialFocus={amountRef}
      onCloseRequest={handleCloseRequest}
    >
      <FormBody
        // Another row or day opened while the last one is still animating out starts clean
        key={transaction?.id ?? (preset ? `new:${preset.date}:${preset.type}:${preset.categoryId}` : "new")}
        ref={bodyRef}
        amountRef={amountRef}
        isDesktop={isDesktop}
        onClose={onClose}
        accounts={accounts}
        categories={categories}
        accountsState={accountsState}
        categoriesState={categoriesState}
        onRetry={onRetry}
        transaction={transaction}
        preset={preset}
        onResumeDraft={onResumeDraft}
      />
    </EntryDrawer>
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

const QUICK_AMOUNTS: QuickAmount[] = [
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
  // The form continues the stored draft, or may replace it. False when it was opened for a day
  // the draft is not about: that draft then stays for the "+" button.
  ownsDraft: boolean;
}

function initialState(
  transaction: TransactionWithRelations | undefined,
  preset: EntryPreset | undefined,
): Initial {
  if (transaction) {
    return {
      type: transaction.type === "income" ? "income" : "expense",
      amount: Number(transaction.amount),
      accountId: transaction.account_id ?? "",
      walletTouched: true,
      categoryId: transaction.category_id ?? "",
      date: transaction.date,
      description: transaction.description ?? "",
      ownsDraft: false,
    };
  }
  const draft = readDraft();
  // A draft about something else must not end up on the day (and tab) the user asked for
  const draftFits =
    !preset ||
    (draft?.date === preset.date &&
      draft.type === preset.type &&
      (!preset.categoryId || draft.categoryId === preset.categoryId));
  if (draft && draftFits) return { ...draft, walletTouched: !!draft.accountId, ownsDraft: true };
  const type = preset?.type ?? "expense";
  return {
    type,
    amount: 0,
    accountId: "",
    walletTouched: false,
    categoryId: preset?.categoryId ?? readLastUsed().categoryIds?.[type] ?? "",
    date: preset?.date ?? todayWIB(),
    description: "",
    ownsDraft: !draft,
  };
}

function FormBody({
  ref,
  amountRef,
  isDesktop,
  onClose,
  accounts,
  categories,
  accountsState = "ready",
  categoriesState = "ready",
  onRetry,
  transaction,
  preset,
  onResumeDraft,
}: Omit<TransactionFormSheetProps, "open"> & {
  ref: React.Ref<FormBodyHandle>;
  amountRef: React.RefObject<HTMLInputElement | null>;
  isDesktop: boolean;
}) {
  const isEdit = !!transaction;
  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const { data: favorites = [], isPending: favoritesLoading } = useFavoriteTransactions(!isEdit);
  const { data: usage = {}, isPending: usageLoading } = useCategoryUsage();

  const [initial] = useState(() => initialState(transaction, preset));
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

  // Wallet order is read once per opening and then frozen: saving ("Simpan & catat lagi")
  // must not reshuffle the cards under the user's thumb. A refresh already on its way (just
  // saved, or back from another app) is waited for, so the order is never the old one.
  // undefined = still loading, null = could not be read (order by balance, no labels).
  const lastUsedQuery = useAccountLastUsed();
  const [snapshot, setSnapshot] = useState<LastUsedByType | null | undefined>(undefined);
  if (snapshot === undefined && !lastUsedQuery.isPending && !lastUsedQuery.isFetching) {
    setSnapshot(lastUsedQuery.data ?? null);
  }
  const lastUsed = snapshot?.[type] ?? null;
  const groups = groupWallets(accounts, lastUsed, type);
  const walletLoading = accountsState === "loading" || snapshot === undefined;
  // The usage counts order the tiles: waiting for them keeps the tiles from changing places
  const categoriesLoading =
    categoriesState === "loading" || (categoriesState === "ready" && usageLoading);

  // The chosen wallet, otherwise the one last used for this type (never an allocated one:
  // that money is only used when picked by hand)
  const selectedAccount =
    accounts.find((a) => a.id === accountId) ??
    (snapshot !== undefined ? accounts.find((a) => a.id === groups.defaultId) : undefined);

  let walletCards = groups.topCards;
  if (selectedAccount && !walletCards.some((a) => a.id === selectedAccount.id)) {
    // Picked from "Semua": shown in the last card so the choice stays visible
    walletCards = [...walletCards.slice(0, TOP_CARD_COUNT - 1), selectedAccount];
  }
  const listedCount =
    groups.recent.length +
    groups.unused.length +
    groups.investment.length +
    groups.allocated.length;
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
        } else if (initial.ownsDraft) {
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
    // A deleted wallet falls back to the usual default
    if (favAccount) pickWallet(favAccount.id);
    setAmount(favorite.amount);
    setDescription(favorite.description);
    setView("form");
  }

  function submit(addAnother: boolean) {
    if (submittingRef.current || isSaving) return;
    // Without this a quick save would be stored without its wallet or category
    if (walletLoading || accountsState === "error" || categoriesLoading) {
      toast.error("Data dompet dan kategori belum siap, coba sebentar lagi");
      return;
    }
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
        if (initial.ownsDraft) clearDraft();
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

  // Compact, beside the type toggle (phone and desktop): saves a whole row on short phones.
  // Always there, with a fixed-width count, so the toggle never changes size while loading
  const favoritesButton = !isEdit && (
    <button
      type="button"
      onClick={() => setView("favorites")}
      aria-label={
        favoritesLoading ? "Pilih dari favorit" : `Pilih dari favorit, ${favorites.length} tersimpan`
      }
      className="flex h-12.5 shrink-0 items-center gap-2 rounded-[14px] border border-amber-500/30 bg-amber-500/10 px-3 text-[13px] font-semibold text-amber-700 transition-colors hover:bg-amber-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-11.5 md:px-3.5 dark:text-amber-200"
    >
      <Star className="size-4.5 shrink-0 text-amber-400" aria-hidden />
      {/* Narrow phones: star and count only, so "Pengeluaran" keeps its room */}
      <span className="max-[389px]:hidden">Favorit</span>
      <span className="flex w-2 justify-center text-xs font-medium text-muted-foreground tabular-nums">
        {favoritesLoading ? (
          <span aria-hidden className="h-3 w-2 animate-pulse rounded-sm bg-muted-foreground/30" />
        ) : (
          favorites.length
        )}
      </span>
    </button>
  );

  const amountField = (
    <AmountField
      inputRef={amountRef}
      value={amount}
      onChange={setAmount}
      accent={expense ? "rose" : "emerald"}
      quickAmounts={QUICK_AMOUNTS}
    />
  );

  const loadError = (what: string) => (
    <p className="text-sm text-muted-foreground">
      Gagal memuat {what}.{" "}
      <button type="button" onClick={onRetry} className="text-primary underline">
        Coba lagi
      </button>
    </p>
  );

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
      {accountsState === "error" && loadError("dompet")}
      <div
        role="group"
        aria-labelledby="wallet-label"
        aria-busy={walletLoading}
        className={cn("gap-2", accountsState === "error" ? "hidden" : isDesktop ? "grid grid-cols-4 pt-1.5" : "flex")}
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
                    "h-21 shrink-0 animate-pulse rounded-2xl bg-muted",
                    !isDesktop && "flex-[1_0_--spacing(23.5)]",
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
                      "relative flex h-21 shrink-0 flex-col justify-between rounded-2xl border-[1.5px] p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      // Phone: equal cards that fill the row, wider if the name needs it (within
                      // limits, see the name); when they do not fit the row scrolls sideways
                      isDesktop ? "min-w-0" : "min-w-max flex-[1_0_--spacing(23.5)]",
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
                      <span className={cn("truncate text-[13px] font-semibold", !isDesktop && "max-w-24.5")}>
                        {account.name}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <Nominal
                        value={Number(account.balance)}
                        format="rupiah-short"
                        className="block truncate text-xs leading-tight font-semibold"
                      />
                      <span className="block truncate text-[10px] leading-tight text-muted-foreground">
                        {at
                          ? lastUsedLabel(at)
                          : // Unknown is not "belum dipakai": keep the line, say nothing
                            lastUsed
                            ? unusedLabel(account.created_at, "short")
                            : "\u00a0"}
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
              "flex h-21 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-muted-foreground/40 text-xs font-semibold text-foreground/85 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              !isDesktop && "mt-1.5 w-16.5",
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
          !categoriesLoading &&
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
      {categoriesLoading ? (
        <div aria-busy="true" aria-label="Memuat kategori" className="grid grid-cols-4 gap-2">
          {Array.from({ length: CATEGORY_PREVIEW }, (_, i) => (
            <div
              key={i}
              aria-hidden
              className={cn("h-18 animate-pulse rounded-[14px] bg-muted", isDesktop && "h-16")}
            />
          ))}
        </div>
      ) : categoriesState === "error" ? (
        loadError("kategori")
      ) : typeCategories.length > 0 ? (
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

  const dateField = <DateField value={date} onChange={setDate} isDesktop={isDesktop} />;
  const noteField = (
    <NoteField
      value={description}
      onChange={setDescription}
      placeholder={isDesktop ? "Makan siang di kantor" : "Contoh: makan siang di kantor"}
    />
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
    <SheetFooter
      isDesktop={isDesktop}
      summary={summary}
      isSaving={isSaving}
      secondaryLabel={isEdit ? undefined : "Simpan & catat lagi"}
      onSecondary={() => submit(true)}
    />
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
      loading={favoritesLoading}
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
      <SheetPanel title={view === "wallet" ? "Pilih dompet" : "Transaksi favorit"}>
        {view === "wallet" ? wallets("sheet") : favoritesPanel("sheet")}
      </SheetPanel>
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
      <SheetHeader
        title={isEdit ? "Edit transaksi" : "Catat transaksi"}
        isDesktop={isDesktop}
        hints={
          <>
            {!isEdit && (
              <>
                <Kbd>N</Kbd> buka ·{" "}
              </>
            )}
            <Kbd>Esc</Kbd> tutup · <Kbd>Ctrl ↵</Kbd> simpan
          </>
        }
      />

      <SheetBody isDesktop={isDesktop}>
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
      </SheetBody>

      {footer}

      {/* Desktop: the wallet/favorites list floats beside the drawer, the form stays visible */}
      {isDesktop && view !== "form" && (
        <SidePanel
          label={view === "wallet" ? "Pilih dompet" : "Transaksi favorit"}
          height={view === "wallet" ? 552 : undefined}
        >
          {view === "wallet" ? wallets("palette") : favoritesPanel("palette")}
        </SidePanel>
      )}
    </form>
  );
}
