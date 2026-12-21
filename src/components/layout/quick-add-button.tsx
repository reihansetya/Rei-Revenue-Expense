"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { TransactionFormDialog } from "@/app/(dashboard)/transactions/transaction-form-dialog";
import { useAccounts } from "@/queries/accounts";
import { useCategories } from "@/queries/categories";

// One "Catat transaksi" drawer for the whole dashboard: the floating "+" on phones, the
// sidebar button and the N key on desktop, the Transaksi page's add button and the
// "Lanjutkan" on a saved draft all open this same drawer.

interface QuickAddContextValue {
  open: () => void;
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

export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  // The form needs accounts/categories: fetched once it is first opened, then cached
  const [used, setUsed] = useState(false);

  function open() {
    setUsed(true);
    setIsOpen(true);
  }

  // N opens the form (desktop), unless another dialog is open or a field has focus
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== "n" || e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      e.preventDefault();
      setUsed(true);
      setIsOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <QuickAddContext.Provider value={{ open }}>
      {children}
      {used && <QuickAddDrawer open={isOpen} onClose={() => setIsOpen(false)} onResume={open} />}
    </QuickAddContext.Provider>
  );
}

function QuickAddDrawer({
  open,
  onClose,
  onResume,
}: {
  open: boolean;
  onClose: () => void;
  onResume: () => void;
}) {
  const { data: accounts = [] } = useAccounts();
  const { data: categories = [] } = useCategories();

  return (
    <TransactionFormDialog
      open={open}
      onClose={onClose}
      accounts={accounts}
      categories={categories}
      onResumeDraft={onResume}
    />
  );
}

// Floating "+" on phones, just above the bottom nav (which keeps Dompet in the center).
// Desktop uses the sidebar button instead.
export function QuickAddButton() {
  const { open } = useQuickAdd();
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
