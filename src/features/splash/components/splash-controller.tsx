"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

import { routes } from "@/shared/config/routes";
import { storageKeys } from "@/shared/config/storage-keys";
import { writeStorage } from "@/shared/lib/browser-storage";

/** Long enough for one radar sweep to register, short enough not to nag. */
const MIN_VISIBLE_MS = 1600;
const MIN_VISIBLE_REDUCED_MOTION_MS = 700;
/** Matches the `leaving` transition in globals.css. */
const LEAVE_MS = 500;

/**
 * Dismisses the splash and runs the first-visit gate. The boot script has
 * already decided, before paint, whether the splash shows (`data-splash`) and
 * whether this visitor should see the introduction (`data-gate`).
 *
 * State lives on <html>, not in React: the splash markup is static server
 * output and must not re-render or mismatch during hydration.
 */
export function SplashController() {
  const pathname = usePathname();
  const router = useRouter();
  const minTimeElapsed = useRef(false);
  const pathnameRef = useRef(pathname);

  const dismissWhenReady = useCallback(() => {
    const root = document.documentElement;
    if (root.dataset.splash === "done" || root.dataset.splash === "leaving") return;
    if (!minTimeElapsed.current) return;
    // First-time visitors stay behind the splash until the introduction has
    // replaced the home page underneath it.
    if (root.dataset.gate === "onboarding" && pathnameRef.current !== routes.welcome) return;

    delete root.dataset.gate;
    root.dataset.splash = "leaving";
    writeStorage("session", storageKeys.splashSeen, "1");
    window.setTimeout(() => {
      root.dataset.splash = "done";
    }, LEAVE_MS);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.splash === "done") return;

    if (root.dataset.gate === "onboarding") router.replace(routes.welcome);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minVisible = reducedMotion ? MIN_VISIBLE_REDUCED_MOTION_MS : MIN_VISIBLE_MS;
    // The splash has been on screen since first paint, well before hydration.
    const remaining = Math.max(0, minVisible - performance.now());

    const timer = window.setTimeout(() => {
      minTimeElapsed.current = true;
      dismissWhenReady();
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [router, dismissWhenReady]);

  useEffect(() => {
    pathnameRef.current = pathname;
    dismissWhenReady();
  }, [pathname, dismissWhenReady]);

  return null;
}
