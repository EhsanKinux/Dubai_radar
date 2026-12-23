"use client";

import { usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { LogoMark } from "@/shared/brand/logo-mark";
import { isReadingPage } from "@/shared/config/routes";
import { useMediaQuery } from "@/shared/hooks/use-media-query";
import { messages } from "@/shared/i18n";
import { tick } from "@/shared/lib/haptics";
import { cn } from "@/shared/lib/utils";

import { useRefresh } from "../hooks/use-refresh";

/** The disc comes down slower than the finger, and lets go from here on. */
const RESISTANCE = 0.45;
const TRIGGER = 72;
const FARTHEST = 104;
/** Less than this is a finger resting, not a drag. */
const SLOP = 8;
/** A server that does not answer: the disc goes, the page stays as it is. */
const GIVE_UP_MS = 10_000;

/** Places with drags of their own, or where a pull means something else. */
const OWN_DRAG = "input, textarea, select, [role='slider'], dialog, nav";

/**
 * In the installed app, which has no reload button: pulling a page down at its
 * top asks for it again, with the radar as the sign of it. Tapping the open tab
 * there does the same, for whoever cannot drag. Reads the pathname: render
 * inside <Suspense>.
 */
export function PullToRefresh() {
  const pathname = usePathname();
  const active = useMediaQuery("(display-mode: standalone)") && isReadingPage(pathname);
  const { refreshing, refresh } = useRefresh();
  const [asked, setAsked] = useState(false);
  const discRef = useRef<HTMLDivElement>(null);
  const spinning = asked && refreshing;

  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(() => setAsked(false), GIVE_UP_MS);
    return () => window.clearTimeout(timer);
  }, [spinning]);

  const start = useEffectEvent(() => {
    // The offline banner already says why nothing would come.
    if (spinning || !navigator.onLine) return;
    setAsked(true);
    refresh();
  });

  useEffect(() => {
    const disc = discRef.current;
    if (!active || !disc) return;

    let from: { x: number; y: number } | null = null;
    let pull = 0;

    const move = (distance: number) => {
      if (distance >= TRIGGER && pull < TRIGGER) tick();
      pull = distance;
      disc.style.setProperty("--pull", String(distance / TRIGGER));
      disc.toggleAttribute("data-pulling", distance > 0);
    };
    const onStart = (event: TouchEvent) => {
      const atTop = window.scrollY <= 0 && event.touches.length === 1;
      from =
        atTop && !(event.target as Element).closest(OWN_DRAG)
          ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
          : null;
    };
    const onMove = (event: TouchEvent) => {
      if (!from) return;
      const down = event.touches[0].clientY - from.y;
      if (pull === 0) {
        const aside = Math.abs(event.touches[0].clientX - from.x);
        if (Math.max(Math.abs(down), aside) < SLOP) return;
        // Reading on, or a row that is moved sideways.
        if (down <= aside) {
          from = null;
          return;
        }
      }
      move(window.scrollY > 0 ? 0 : Math.min(FARTHEST, Math.max(0, down - SLOP) * RESISTANCE));
    };
    const onEnd = (event: TouchEvent) => {
      if (event.type === "touchend" && pull >= TRIGGER) start();
      from = null;
      move(0);
    };
    const onClick = (event: MouseEvent) => {
      const openTab = (event.target as Element).closest("nav a[aria-current='page']");
      if (openTab && window.scrollY <= 0) start();
    };

    // All passive: the page itself does not move, `overscroll-behavior` sees to that.
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    window.addEventListener("click", onClick);
    return () => {
      move(0);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
      window.removeEventListener("click", onClick);
    };
  }, [active]);

  if (!active) return null;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center">
      <div ref={discRef} data-spinning={spinning || undefined} className="pull-disc">
        <LogoMark className="size-7" />
        <div className={cn("radar-sweep absolute inset-0 rounded-full", spinning && "animate-radar-sweep")} />
      </div>
      {spinning ? <span className="sr-only">{messages.pwa.refreshing}</span> : null}
    </div>
  );
}
