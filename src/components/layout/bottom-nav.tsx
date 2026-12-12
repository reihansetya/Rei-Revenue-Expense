"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Home,
  ReceiptText,
  Wallet,
  ArrowRightLeft,
  TrendingUp,
  LayoutGrid,
  CalendarRange,
  CalendarClock,
  Tags,
  Settings,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const navigation = [
  { name: "Beranda", href: "/", icon: Home },
  { name: "Transaksi", href: "/transactions", icon: ReceiptText },
  { name: "Dompet", href: "/accounts", icon: Wallet, featured: true },
  { name: "Transfer", href: "/transfers", icon: ArrowRightLeft },
];

// Pages behind the "Lainnya" button (phones only; the desktop sidebar lists them all)
const morePages = [
  { name: "Investasi", href: "/investments", icon: TrendingUp },
  { name: "Siklus", href: "/cycles", icon: CalendarRange },
  { name: "Tagihan", href: "/bills", icon: CalendarClock },
  { name: "Kategori", href: "/categories", icon: Tags },
  { name: "Pengaturan", href: "/settings", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = morePages.some((page) => page.href === pathname);

  // z-40: below the z-50 form dialogs/overlays so it never covers their buttons, above the z-30 header
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden flex justify-center pointer-events-none"
    >
      <div className="relative w-full max-w-md mx-4 mb-4 pointer-events-auto">
        {/* Floating bar */}
        <div className="flex items-center justify-around h-16 rounded-2xl bg-background/80 backdrop-blur-xl border border-border/50 shadow-lg shadow-black/10 dark:shadow-black/30">
          {navigation.map((item) => {
            const isActive = pathname === item.href;

            if (item.featured) {
              // Placeholder space for the featured button
              return <div key={item.href} className="flex-1" />;
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 flex-1 h-full py-2 transition-colors",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-primary",
                )}
              >
                <item.icon className="h-5 w-5" />
                <span
                  className={cn("text-[10px]", isActive && "font-semibold")}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}

          {/* "Lainnya": opens a sheet with the remaining pages */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className={cn(
              "flex flex-col items-center justify-center gap-1 flex-1 h-full py-2 transition-colors",
              isMoreActive
                ? "text-primary"
                : "text-muted-foreground hover:text-primary",
            )}
          >
            <LayoutGrid className="h-5 w-5" />
            <span className={cn("text-[10px]", isMoreActive && "font-semibold")}>
              Lainnya
            </span>
          </button>
        </div>

        {/* Featured Dompet button - floating above */}
        {(() => {
          const featured = navigation.find((n) => n.featured)!;
          const isActive = pathname === featured.href;
          return (
            <Link
              href={featured.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "absolute left-1/2 -translate-x-1/2 -top-4 flex flex-col items-center gap-0.5 transition-all",
              )}
            >
              <div
                className={cn(
                  "flex items-center justify-center h-14 w-14 rounded-full shadow-lg transition-all",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-primary/30 scale-110"
                    : "bg-primary/90 text-primary-foreground hover:bg-primary hover:shadow-primary/25 hover:scale-105",
                )}
              >
                <featured.icon className="h-6 w-6" />
              </div>
              <span
                className={cn(
                  "text-[10px] mt-0.5 transition-colors",
                  isActive
                    ? "text-primary font-semibold"
                    : "text-muted-foreground",
                )}
              >
                {featured.name}
              </span>
            </Link>
          );
        })()}
      </div>
      <div className="h-[env(safe-area-inset-bottom)]" />

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader className="pb-0">
            <SheetTitle>Lainnya</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-3 gap-2 px-4">
            {morePages.map((page) => {
              const isActive = pathname === page.href;
              return (
                <Link
                  key={page.href}
                  href={page.href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-xs font-medium transition-colors",
                    isActive
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "hover:bg-muted",
                  )}
                >
                  <page.icon className="h-5 w-5" />
                  {page.name}
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
