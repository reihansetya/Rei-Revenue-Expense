import type { EntryType } from "@/lib/wallet-order";

// Unsaved add-form input, kept when the sheet closes with an amount filled in, so
// closing by accident (backdrop tap, swipe) loses nothing and needs no "discard?" dialog.
// sessionStorage: survives navigation and reloads in this tab, gone when the tab closes.

const DRAFT_KEY = "transaction-form:draft";

export interface TransactionDraft {
  type: EntryType;
  amount: number;
  accountId: string;
  categoryId: string;
  date: string;
  description: string;
}

export function readDraft(): TransactionDraft | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
    return draft && draft.amount > 0 ? draft : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: TransactionDraft) {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore: storage unavailable
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore: storage unavailable
  }
}
