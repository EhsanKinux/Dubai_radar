"use client";

import { Heart, House, Radar, Search, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { LogoMark } from "@/components/brand/logo-mark";
import { GlassPlate } from "@/components/ui/glass";
import { LiquidGroup } from "@/components/ui/liquid-group";
import { routes } from "@/config/routes";
import { useMediaQuery } from "@/hooks/use-media-query";
import { messages } from "@/i18n";
import { liquidItem, liquidItemClass, liquidSelectedClass } from "@/lib/liquid";
import { cn } from "@/lib/utils";

import { useTabMemory } from "./tab-memory";

const copy = messages.nav;

interface Tab {
  href: string;
  label: string;
  icon: LucideIcon;
  /** The map is the product's signature screen, so its icon is always sand. */
  signature?: boolean;
}

const tabs: Tab[] = [
  { href: routes.home, label: copy.home, icon: House },
  { href: routes.search, label: copy.search, icon: Search },
  { href: routes.map, label: copy.map, icon: Radar, signature: true },
  { href: routes.saved, label: copy.saved, icon: Heart },
  { href: routes.profile, label: copy.profile, icon: UserRound },
];

function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return href === routes.home ? pathname === href : pathname.startsWith(href);
}

/**
 * Top-level navigation. A floating glass capsule at the bottom on phones and
 * tablets; from `lg` up the same five destinations stand in a column on the
 * start edge. A glass droplet marks the current tab and slides to the next
 * one (ADR-016). Each tab returns to where it was left (`tab-memory.ts`).
 */
export function TabBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urls = useTabMemory((state) => state.urls);
  const remember = useTabMemory((state) => state.remember);

  // Remember the query string of each tab's own screen, so returning to the
  // tab restores it (filters, camera) instead of starting over.
  useEffect(() => {
    const tab = tabs.find((item) => item.href === pathname);
    if (!tab) return;
    const query = searchParams.toString();
    remember(tab.href, query ? `${pathname}?${query}` : pathname);
  }, [pathname, searchParams, remember]);

  return <TabBarView pathname={pathname} hrefOf={(tab) => urls[tab.href] ?? tab.href} />;
}

/** Shown while the pathname is unknown (prerendering): no tab is active. */
export function TabBarFallback() {
  return <TabBarView pathname={null} hrefOf={(tab) => tab.href} />;
}

function TabBarView({
  pathname,
  hrefOf,
}: {
  pathname: string | null;
  hrefOf: (tab: Tab) => string;
}) {
  // Lets bottom-anchored overlays clear the bar (see globals.css). An effect
  // rather than a CSS `:has()` because a hidden route keeps its DOM.
  useEffect(() => {
    document.documentElement.dataset.tabbar = "";
    return () => {
      delete document.documentElement.dataset.tabbar;
    };
  }, []);

  // A tapped tab shows as current at once, so the droplet sets off with the
  // finger instead of waiting for the screen. It lapses as soon as the
  // pathname changes, whatever the navigation did.
  const [pending, setPending] = useState<{ href: string; from: string | null } | null>(null);
  const activeHref =
    pending && pending.from === pathname
      ? pending.href
      : tabs.find((tab) => isActive(pathname, tab.href))?.href;

  // The droplet can be dragged along the bar on phones; the rail is a column,
  // which Glassy's drag does not follow.
  const rail = useMediaQuery("(min-width: 64rem)");

  return (
    <nav
      aria-label={copy.label}
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-tabbar-inset",
        "lg:inset-y-0 lg:end-auto lg:flex lg:w-24 lg:flex-col lg:items-center lg:px-0 lg:py-6",
      )}
    >
      <Link
        href={routes.home}
        aria-label={messages.app.name}
        className="pointer-events-auto hidden size-11 place-items-center rounded-xl lg:grid"
      >
        <LogoMark className="size-9 text-primary" />
      </Link>

      {/* Glass (ADR-015, ADR-016): a floating capsule, Glassy UI's dock shelf,
          with one droplet under the current tab. */}
      <div className="pointer-events-auto relative isolate mx-auto max-w-md rounded-full lg:my-auto">
        <GlassPlate material="bar" />
        <LiquidGroup
          as="ul"
          draggable={!rail}
          className="grid h-(--tabbar-height) grid-cols-5 p-1 lg:h-auto lg:w-20 lg:grid-cols-1 lg:gap-1"
        >
          {tabs.map((tab) => (
            <li key={tab.href} className="flex">
              <TabLink
                tab={tab}
                href={hrefOf(tab)}
                active={tab.href === activeHref}
                onNavigate={() => setPending({ href: tab.href, from: pathname })}
              />
            </li>
          ))}
        </LiquidGroup>
      </div>
    </nav>
  );
}

function TabLink({
  tab,
  href,
  active,
  onNavigate,
}: {
  tab: Tab;
  href: string;
  active: boolean;
  onNavigate: () => void;
}) {
  const Icon = tab.icon;

  // Tapping the tab you are on scrolls its screen back to the top, as native
  // tab bars do.
  function handleClick(event: React.MouseEvent) {
    if (!active) {
      onNavigate();
      return;
    }
    if (window.scrollY === 0) return;
    event.preventDefault();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      {...liquidItem(active)}
      onClick={handleClick}
      className={cn(
        liquidItemClass,
        "group flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[0.6875rem] font-semibold transition-colors duration-200 select-none",
        "lg:aspect-square",
        active
          ? ["bg-white/80 text-primary shadow-sm dark:bg-white/12", liquidSelectedClass]
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "size-6 transition-transform duration-200 group-active:scale-90",
          // The map is the product's signature screen: its icon is always sand.
          tab.signature && "text-primary",
        )}
        strokeWidth={active ? 2.25 : 1.75}
      />
      {tab.label}
    </Link>
  );
}
