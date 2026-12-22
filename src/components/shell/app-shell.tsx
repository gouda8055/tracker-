"use client";

import { Suspense, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { appById, type AppId } from "@/lib/apps";
import { cn } from "@/lib/utils";
import { AppSwitcherButton, AppTile } from "./app-switcher";
import { RailAvatar } from "./user-card";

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
 * - desktop: floating white rail with the app switcher and the app's own menu (icon + label)
 * - phone: small top bar (switcher + app name) and the app's own white bottom bar
 * Apps never list each other in their menus; the switcher is the way between them.
 */
export function AppShell({ config, children }: { config: ShellConfig; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh md:gap-5 md:p-5">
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
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-32 md:px-4 md:pt-4 md:pb-8">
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

/**
 * Desktop: a floating white rail. Top: app switcher and this app's tile. Middle: the app's
 * own menu (icon + label; the current page is blue with a dot). Bottom: your account.
 */
function Sidebar({ config, pathname }: { config: ShellConfig; pathname: string }) {
  const app = appById(config.app);
  return (
    <aside className="sticky top-5 hidden h-[calc(100dvh-2.5rem)] w-[104px] shrink-0 flex-col items-center gap-2 overflow-y-auto rounded-[34px] bg-card py-5 md:flex">
      <AppSwitcherButton current={config.app} />
      <Link href={app.href} aria-label={`${app.name} home`} title={app.name} className="mt-1 grid min-h-11 place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
        <AppTile id={config.app} size="sm" />
      </Link>
      {config.sidebarExtra && <div className="flex flex-col items-center gap-2">{config.sidebarExtra}</div>}
      <span className="my-1 h-px w-10 bg-line" aria-hidden />
      <nav aria-label={app.name} className="flex flex-1 flex-col items-center gap-3">
        {config.groups.map((group, i) => (
          <ul key={group.label ?? i} aria-label={group.label} className="flex flex-col items-center gap-0.5">
            {group.items.map((item) => {
              const active = isItemActive(pathname, item);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    title={item.label}
                    className={cn(
                      "relative flex min-h-[62px] w-[88px] flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-xs leading-tight font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active ? "text-peri-ink" : "text-muted-foreground hover:bg-muted hover:text-ink",
                    )}
                  >
                    <Icon className="size-[22px]" aria-hidden />
                    <span className="line-clamp-2">{item.label}</span>
                    {active && <span className="absolute bottom-1 size-1.5 rounded-full bg-peri-ink" aria-hidden />}
                    {!!item.badge && (
                      <span
                        className="absolute top-1.5 right-5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brick px-1 text-[11px] font-bold text-white"
                        aria-label={`${item.badge} new`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>
      <RailAvatar />
    </aside>
  );
}

function Badge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="grid h-5.5 min-w-5.5 place-items-center rounded-full bg-brick px-1.5 text-xs font-bold text-white" aria-label={`${n} new`}>
      {n}
    </span>
  );
}

function MobileHeader({ config }: { config: ShellConfig }) {
  return (
    <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 bg-paper/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur md:hidden">
      <AppName id={config.app} className="flex-1 text-lg font-bold" />
      {config.headerRight}
      <AppSwitcherButton current={config.app} />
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
        className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-line bg-card px-1 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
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
          <SheetContent side="bottom" className="rounded-t-[28px] pb-[env(safe-area-inset-bottom)]">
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
                    className="flex min-h-14 items-center gap-3 rounded-full border border-line bg-card px-4 font-medium hover:bg-muted aria-[current=page]:border-espresso aria-[current=page]:bg-espresso aria-[current=page]:text-on-espresso"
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
    "relative flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
    // Active tab: blue + a dot underneath (not colour alone)
    active
      ? "text-peri-ink after:absolute after:bottom-0.5 after:size-1.5 after:rounded-full after:bg-peri-ink"
      : "text-muted-foreground hover:text-ink",
  );
}

function Tab({ item, active }: { item: ShellItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <li>
      <Link href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
        <span className="relative">
          <Icon className="size-[22px]" aria-hidden />
          {!!item.badge && (
            <span className="absolute -top-1.5 -right-2.5 grid h-4 min-w-4 place-items-center rounded-full bg-brick px-1 text-[10px] font-bold text-white">
              {item.badge}
            </span>
          )}
        </span>
        <span>{item.label}</span>
      </Link>
    </li>
  );
}
