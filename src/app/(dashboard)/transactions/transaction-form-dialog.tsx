"use client";

// The add/edit transaction form lives in ./transaction-form/. This name stays for callers:
// adding goes through useQuickAdd() (one shared drawer, drafts, the N shortcut); the
// transactions list renders this directly to edit a transaction.
export {
  TransactionFormSheet as TransactionFormDialog,
  type TransactionFormSheetProps as TransactionFormDialogProps,
} from "./transaction-form/transaction-form-sheet";
