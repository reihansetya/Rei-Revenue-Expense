import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { QuickAddButton, QuickAddProvider } from "@/components/layout/quick-add-button";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // One shared "Catat transaksi" drawer: the "+" button, the sidebar button and N open it
    <QuickAddProvider>
      <div className="flex min-h-screen w-full flex-col bg-muted/40 font-sans">
        <div className="flex flex-col sm:gap-4 sm:py-4 sm:pl-14 md:pl-0 md:flex-row">
          <Sidebar />
          {/* overflow-x-clip, not -hidden: "hidden" turns this into a scroll container,
              which breaks position: sticky for anything inside (Dompet's pinned summary) */}
          <div className="flex flex-col sm:gap-4 sm:py-0 w-full overflow-x-clip md:flex-1">
            <Header />
            {/* Bottom padding so the last items can scroll clear of the bottom nav and the floating "+".
                minmax(0,1fr): without it the grid column grows to fit the longest nowrap text
                (e.g. a long wallet name) and the page gets cut off on the right instead of truncating. */}
            <main className="grid grid-cols-[minmax(0,1fr)] flex-1 items-start gap-4 p-4 sm:px-6 sm:py-0 md:gap-8 pb-40 md:pb-24">
              {children}
            </main>
          </div>
        </div>
        <BottomNav />
        <QuickAddButton />
        <PWAInstallPrompt />
      </div>
    </QuickAddProvider>
  );
}
