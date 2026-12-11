import Link from "next/link";
import { Sidebar } from "@/components/shell/sidebar";
import { BottomNav } from "@/components/shell/bottom-nav";
import { SearchButton, SearchDialog } from "@/features/search/search-dialog";

/**
 * The frame around every main page:
 * - desktop: sidebar on the left
 * - phone: small title bar on top, navigation bar at the bottom
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 min-h-11 rounded-lg bg-card px-4 py-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
          <Link href="/" className="flex min-h-11 items-center font-heading text-xl font-semibold text-ink">
            Tracker
          </Link>
          <SearchButton compact />
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 md:px-8 md:pt-10 md:pb-12">
          {children}
        </main>
      </div>
      <BottomNav />
      <SearchDialog />
    </div>
  );
}
