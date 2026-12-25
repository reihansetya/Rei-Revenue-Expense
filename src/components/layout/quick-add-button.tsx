"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { TransactionFormDialog } from "@/app/(dashboard)/transactions/transaction-form-dialog";
import type {
  EntryPreset,
  LoadState,
} from "@/app/(dashboard)/transactions/transaction-form/transaction-form-sheet";
import { useAccounts } from "@/queries/accounts";
import { useCategories, useCategoryUsage } from "@/queries/categories";
import { useAccountLastUsed, useFavoriteTransactions } from "@/queries/transactions";

// One "Catat transaksi" drawer for the whole dashboard: the floating "+" on phones, the
// sidebar button and the N key on desktop, the Transaksi page's add button and the
// "Lanjutkan" on a saved draft all open this same drawer.

interface QuickAddContextValue {
  // Takes nothing: buttons pass it straight to onClick
  open: () => void;
  // Date and type already filled in ("Catat untuk 9 Des" on the calendar)
  openFor: (preset: EntryPreset) => void;
}

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd(): QuickAddContextValue {
  const context = useContext(QuickAddContext);
  if (!context) throw new Error("useQuickAdd must be used within QuickAddProvider");
  return context;
}

// Typing in a field, or a key with a modifier, is never the shortcut
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

// Lets the page's own requests go first, then loads the form's data so it opens ready
const PRELOAD_DELAY_MS = 1000;

export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  // Replaced on the next opening, not on closing: the form keeps it while it animates out
  const [preset, setPreset] = useState<EntryPreset>();
  // Mounting the (closed) drawer loads its data
  const [preload, setPreload] = useState(false);

  function open() {
    setPreset(undefined);
    setIsOpen(true);
  }

  function openFor(next: EntryPreset) {
    setPreset(next);
    setIsOpen(true);
  }

  useEffect(() => {
    const timer = setTimeout(() => setPreload(true), PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  function closeForm() {
    setPreload(true); // opened before the preload: stay mounted for the closing animation
    setIsOpen(false);
  }

  // N opens the form (desktop), unless another dialog is open or a field has focus
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "n" || e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      setPreset(undefined);
      setIsOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <QuickAddContext.Provider value={{ open, openFor }}>
      {children}
      {(preload || isOpen) && (
        <QuickAddDrawer open={isOpen} preset={preset} onClose={closeForm} onResume={open} />
      )}
    </QuickAddContext.Provider>
  );
}

const loadState = (query: { data: unknown; isError: boolean }): LoadState =>
  query.data ? "ready" : query.isError ? "error" : "loading";

function QuickAddDrawer({
  open,
  preset,
  onClose,
  onResume,
}: {
  open: boolean;
  preset: EntryPreset | undefined;
  onClose: () => void;
  onResume: () => void;
}) {
  const accounts = useAccounts();
  const categories = useCategories();
  // Read by the form itself; kept loaded here so it doesn't wait for them when opened
  useCategoryUsage();
  useFavoriteTransactions();
  useAccountLastUsed();

  return (
    <TransactionFormDialog
      open={open}
      preset={preset}
      onClose={onClose}
      accounts={accounts.data ?? []}
      categories={categories.data ?? []}
      accountsState={loadState(accounts)}
      categoriesState={loadState(categories)}
      onRetry={() => {
        if (accounts.isError) accounts.refetch();
        if (categories.isError) categories.refetch();
      }}
      onResumeDraft={onResume}
    />
  );
}

// Floating "+" on phones, just above the bottom nav (which keeps Dompet in the center).
// Desktop uses the sidebar button instead.
export function QuickAddButton() {
  const { open } = useQuickAdd();
  const pathname = usePathname();
  // Transaksi has its own "+" at the top; there and on the list of asset changes it would
  // cover the amounts
  if (pathname === "/transactions" || pathname === "/accounts/history") return null;
  return (
    <button
      type="button"
      onClick={open}
      aria-label="Catat transaksi"
      className="fixed right-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/20 transition-transform hover:scale-105 active:scale-95 md:hidden"
    >
      <Plus className="h-6 w-6" />
    </button>
  );
}
