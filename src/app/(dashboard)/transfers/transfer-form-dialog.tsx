"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Account } from "@/types";
import { TransferFormSheet } from "./transfer-form-sheet";

interface TransferFormDialogProps {
  accounts: Account[];
}

// "Transfer Baru" button plus its sheet. The sheet's content mounts only while it is open,
// so rendering it here costs nothing until the button is pressed.
export function TransferFormDialog({ accounts }: TransferFormDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)} className="h-10 self-start sm:self-auto">
        <Plus className="size-4" aria-hidden />
        Transfer Baru
      </Button>
      <TransferFormSheet
        open={open}
        onClose={() => setOpen(false)}
        accounts={accounts}
        onResumeDraft={() => setOpen(true)}
      />
    </>
  );
}
