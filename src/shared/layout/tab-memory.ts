import { useCallback, useLayoutEffect, useRef } from "react";
import { create } from "zustand";

import { isTabRoute } from "@/shared/config/routes";

interface TabMemoryState {
  /** Last URL (path and query) seen on each tab's screen, by tab root. */
  urls: Record<string, string>;
  remember: (tabRoot: string, url: string) => void;
}

/**
 * Where each tab was left, for this session. A native tab bar returns you to
 * the screen as you left it; here that means the same query string (search
 * filters, the map's camera, 2D or 3D). In memory only: a reload starts fresh.
 */
export const useTabMemory = create<TabMemoryState>((set) => ({
  urls: {},
  remember: (tabRoot, url) =>
    set((state) => (state.urls[tabRoot] === url ? state : { urls: { ...state.urls, [tabRoot]: url } })),
}));

/** How far down each tab's screen was left, by path. Nothing is drawn from it. */
const places = new Map<string, number>();

/** A screen that has not grown back to its old length by then stays where it is. */
const GROW_WITHIN_MS = 3000;

/** Scrolls there now, or as soon as the screen is long enough. A person who scrolls first wins. */
function scrollBackTo(place: number): () => void {
  const there = () => {
    window.scrollTo(0, place);
    return window.scrollY >= place - 1;
  };
  if (there()) return () => undefined;

  const taken = new AbortController();
  const stop = () => taken.abort();
  const grown = new ResizeObserver(() => there() && stop());
  grown.observe(document.body);
  const timer = window.setTimeout(stop, GROW_WITHIN_MS);
  for (const sign of ["wheel", "touchstart", "pointerdown", "keydown"]) {
    window.addEventListener(sign, stop, { passive: true, signal: taken.signal });
  }
  taken.signal.addEventListener("abort", () => {
    grown.disconnect();
    window.clearTimeout(timer);
  });
  return stop;
}

/**
 * Keeps how far each tab's screen is scrolled and goes back there when its tab
 * is tapped. The answer is what the tab bar calls on a tap; its links leave
 * the scrolling alone (`scroll={false}`). A page reached by another link starts
 * at the top, and the browser's Back puts its own place back.
 */
export function useTabPlaces(pathname: string): (tabRoot: string) => void {
  const tapped = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (!isTabRoute(pathname)) return;
    const stop = tapped.current === pathname ? scrollBackTo(places.get(pathname) ?? 0) : undefined;
    tapped.current = null;

    const note = () => places.set(pathname, window.scrollY);
    // Arriving without scrolling makes no scroll event.
    const arrived = window.requestAnimationFrame(note);
    window.addEventListener("scroll", note, { passive: true });
    return () => {
      stop?.();
      window.cancelAnimationFrame(arrived);
      window.removeEventListener("scroll", note);
    };
  }, [pathname]);

  return useCallback((tabRoot) => {
    tapped.current = tabRoot;
  }, []);
}
