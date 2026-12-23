"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Nominal } from "@/components/ui/formatted-currency";
import type { TransactionWithRelations } from "@/queries/transactions";
import { categoryLabel } from "./transaction-day-card";

/** Asked before every delete, from the list or the detail sheet. Render it beside the sheet,
 *  not inside: Base UI blanks a drawer while a dialog nested in it is open. */
export function DeleteTransactionDialog({
  transaction,
  open,
  onOpenChange,
  onConfirm,
}: {
  transaction: TransactionWithRelations | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: string) => void;
}) {
  if (!transaction) return null;
  const income = transaction.type === "income";

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus transaksi?</AlertDialogTitle>
          <AlertDialogDescription>
            {categoryLabel(transaction)}{" "}
            <Nominal value={Number(transaction.amount)} className="font-medium text-foreground" />{" "}
            akan dihapus permanen.
            {transaction.accounts && transaction.type !== "transfer" && (
              <>
                {" "}
                Saldo {transaction.accounts.name} akan {income ? "berkurang" : "bertambah"} sebesar
                nominal itu.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="max-md:h-11">Batal</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onConfirm(transaction.id)}
            className="bg-red-600 text-white hover:bg-red-700 max-md:h-11"
          >
            Hapus
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
