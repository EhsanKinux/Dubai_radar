"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

import { routes } from "@/shared/config/routes";
import { isInstalledApp } from "@/shared/lib/installed-app";

import { useRefresh } from "../hooks/use-refresh";

/** Not in TypeScript's DOM types yet. */
interface LaunchQueueLike {
  setConsumer(consumer: (launch: { targetURL?: string }) => void): void;
}

/** Out of sight this long, the app looks for newer data and a newer version of itself. */
const STALE_AFTER_MS = 60 * 60 * 1000;
/** The launch that opened this page is reported too, right after we ask. */
const OWN_LAUNCH_MS = 1000;

/** Asks the browser not to clear the saved list when the device runs out of space. */
async function keepStorage(): Promise<void> {
  // Firefox asks the person, for something they cannot judge.
  if (!navigator.storage?.persist || navigator.userAgent.includes("Firefox")) return;
  if (!(await navigator.storage.persisted())) await navigator.storage.persist();
}

/**
 * What only the installed app needs. It stays open for days and has no address
 * bar or reload button, so it refreshes when someone comes back to it after a
 * while, and a tap on one of its shortcuts opens in the window that is already
 * there (`launch_handler` in the manifest).
 */
export function InstalledApp() {
  const router = useRouter();
  const { refresh } = useRefresh();

  const open = useEffectEvent((address: string) => {
    const { origin, pathname, search } = new URL(address);
    const wanted = pathname + search;
    // The icon itself only brings the app back, wherever it was left.
    if (origin !== window.location.origin || wanted === routes.home) return;
    // A path that begins like this is read as the name of another website.
    if (wanted.startsWith("//")) return;
    if (wanted !== window.location.pathname + window.location.search) router.push(wanted);
  });

  const comeBack = useEffectEvent(() => {
    if (!navigator.onLine) return;
    refresh();
    // A newer worker then waits for "A new version is ready" (`UpdatePrompt`).
    void navigator.serviceWorker?.getRegistration().then((registration) => registration?.update());
  });

  useEffect(() => {
    if (!isInstalledApp()) return;
    keepStorage().catch(() => undefined);

    const askedAt = performance.now();
    (window as { launchQueue?: LaunchQueueLike }).launchQueue?.setConsumer(({ targetURL }) => {
      if (targetURL && performance.now() - askedAt > OWN_LAUNCH_MS) open(targetURL);
    });

    let leftAt = Date.now();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leftAt = Date.now();
      else if (Date.now() - leftAt > STALE_AFTER_MS) comeBack();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return null;
}
