"use client";

import { Suspense, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { appById, type AppId } from "@/lib/apps";
import { cn } from "@/lib/utils";
import { AppSwitcherButton, AppTile } from "./app-switcher";
import { UserCard } from "./user-card";

export type ShellItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Only highlight on this exact address (for an app's home tab) */
  exact?: boolean;
  /** Small number shown next to the item */
  badge?: number;
};

export type ShellConfig = {
  app: AppId;
  /** Desktop sidebar groups */
  groups: { label?: string; items: ShellItem[] }[];
  /** Phone bottom bar: up to 4 tabs (5 when there is no center button) */
  tabs: ShellItem[];
  /** Phone "More" sheet (adds a More tab when given) */
  more?: ShellItem[];
  /** Phone: round button in the middle of the bottom bar */
  center?: ReactNode;
  /** Desktop: extra things under the app name (e.g. Add button, search) */
  sidebarExtra?: ReactNode;
  /** Phone: buttons on the right of the top bar */
  headerRight?: ReactNode;
};

export function isItemActive(pathname: string, item: Pick<ShellItem, "href" | "exact">) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/**
 * The frame around every page of an app:
 * - desktop: cream sidebar with the app switcher, the app's name and its own menu
 * - phone: small top bar (switcher + app name) and the app's own bottom bar
 * Apps never list each other in their menus; the switcher is the way between them.
 */
export function AppShell({ config, children }: { config: ShellConfig; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 min-h-11 rounded-lg bg-card px-4 py-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Suspense fallback={<Sidebar config={config} pathname="" />}>
        <SidebarWithPath config={config} />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader config={config} />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 md:px-8 md:pt-10 md:pb-12">
          {children}
        </main>
      </div>
      <Suspense fallback={<BottomBar config={config} pathname="" />}>
        <BottomBarWithPath config={config} />
      </Suspense>
    </div>
  );
}

function AppName({ id, className }: { id: AppId; className?: string }) {
  const app = appById(id);
  return (
    <Link href={app.href} className={cn("flex min-h-11 min-w-0 items-center gap-2 font-extrabold text-ink", className)}>
      <AppTile id={id} size="sm" />
      <span className="truncate">{app.name}</span>
    </Link>
  );
}

function SidebarWithPath({ config }: { config: ShellConfig }) {
  return <Sidebar config={config} pathname={usePathname()} />;
}

function Sidebar({ config, pathname }: { config: ShellConfig; pathname: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-5 overflow-y-auto border-r border-line bg-linear-to-b from-cream to-cream-deep px-4 py-5 md:flex">
      <div className="flex items-center gap-2.5">
        <AppSwitcherButton current={config.app} />
        <AppName id={config.app} className="text-xl" />
      </div>
      {config.sidebarExtra}
      <nav aria-label={appById(config.app).name} className="flex flex-1 flex-col gap-5">
        {config.groups.map((group, i) => (
          <div key={group.label ?? i}>
            {group.label && (
              <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group.label}</p>
            )}
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active = isItemActive(pathname, item);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] focus-visible:outline-2 focus-visible:outline-ring",
                        active ? "bg-espresso/10 font-bold text-ink" : "font-medium text-ink hover:bg-espresso/6",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      <span className="flex-1">{item.label}</span>
                      <Badge n={item.badge} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <UserCard />
    </aside>
  );
}

function Badge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-amber px-1.5 text-xs font-bold text-ink" aria-label={`${n} new`}>
      {n}
    </span>
  );
}

function MobileHeader({ config }: { config: ShellConfig }) {
  return (
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-line bg-paper/95 px-3 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
      <AppSwitcherButton current={config.app} />
      <AppName id={config.app} className="flex-1 text-lg" />
      {config.headerRight}
    </header>
  );
}

function BottomBarWithPath({ config }: { config: ShellConfig }) {
  return <BottomBar config={config} pathname={usePathname()} />;
}

function BottomBar({ config, pathname }: { config: ShellConfig; pathname: string }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const more = config.more ?? [];
  const moreActive = more.some((m) => isItemActive(pathname, m));
  const half = Math.ceil(config.tabs.length / 2);
  const left = config.center ? config.tabs.slice(0, half) : config.tabs;
  const right = config.center ? config.tabs.slice(half) : [];
  const count = config.tabs.length + (config.center ? 1 : 0) + (more.length ? 1 : 0);

  return (
    <>
      <nav
        aria-label={`${appById(config.app).name} menu`}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid items-stretch" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}>
          {left.map((t) => (
            <Tab key={t.href} item={t} active={isItemActive(pathname, t)} />
          ))}
          {config.center && <li className="flex items-center justify-center">{config.center}</li>}
          {right.map((t) => (
            <Tab key={t.href} item={t} active={isItemActive(pathname, t)} />
          ))}
          {more.length > 0 && (
            <li>
              <button type="button" onClick={() => setMoreOpen(true)} aria-current={moreActive ? "page" : undefined} className={tabClass(moreActive)}>
                <MoreHorizontal className="size-5" aria-hidden />
                <span>More</span>
              </button>
            </li>
          )}
        </ul>
      </nav>
      {more.length > 0 && (
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
            <SheetHeader>
              <SheetTitle className="text-xl">More</SheetTitle>
            </SheetHeader>
            <ul className="grid gap-2 px-4 pb-4">
              {more.map(({ href, label, icon: Icon, badge, exact }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={isItemActive(pathname, { href, exact }) ? "page" : undefined}
                    className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-card px-3 font-medium hover:bg-muted aria-[current=page]:border-terracotta aria-[current=page]:bg-cream aria-[current=page]:font-bold"
                  >
                    <Icon className="size-5" aria-hidden />
                    <span className="flex-1">{label}</span>
                    <Badge n={badge} />
                  </Link>
                </li>
              ))}
            </ul>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

function tabClass(active: boolean) {
  return cn(
    "relative flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    // Active tab: darker colour + bold + a bar on top (not colour alone)
    active
      ? "font-bold text-ink before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:rounded-full before:bg-espresso"
      : "text-muted-foreground hover:text-ink",
  );
}

function Tab({ item, active }: { item: ShellItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <Link href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
        <span className="relative">
          <Icon className="size-5" aria-hidden />
          {!!item.badge && (
            <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 text-[10px] font-bold text-ink">
              {item.badge}
            </span>
          )}
        </span>
        <span>{item.label}</span>
      </Link>
    </li>
  );
}
