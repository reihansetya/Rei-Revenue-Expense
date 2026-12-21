import { sessionDraft } from "@/lib/session-draft";
import type { EntryType } from "@/lib/wallet-order";

export interface TransactionDraft {
  type: EntryType;
  amount: number;
  accountId: string;
  categoryId: string;
  date: string;
  description: string;
}

const store = sessionDraft<TransactionDraft>("transaction-form:draft", (d) => d.amount > 0);

export const readDraft = store.read;
export const saveDraft = store.save;
export const clearDraft = store.clear;
