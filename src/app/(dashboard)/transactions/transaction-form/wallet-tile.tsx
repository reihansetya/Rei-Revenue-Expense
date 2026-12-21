"use client";

import { AccountLogo } from "@/components/account-logo";
import { cn } from "@/lib/utils";
import { walletInitials } from "@/lib/wallet-order";
import type { Account } from "@/types";

// Square tile for a wallet: its brand logo, or its initials on its own color.
// className sets size, corner radius and text size, e.g. "size-9 rounded-[10px] text-xs".
export function WalletTile({
  account,
  className,
}: {
  account: Pick<Account, "name" | "type" | "color">;
  className?: string;
}) {
  return (
    <AccountLogo
      name={account.name}
      type={account.type}
      className={className}
      fallback={
        <span
          aria-hidden
          className={cn(
            "flex shrink-0 items-center justify-center font-extrabold text-white",
            className,
          )}
          style={{ backgroundColor: account.color || "#525252" }}
        >
          {walletInitials(account.name, account.type)}
        </span>
      }
    />
  );
}
