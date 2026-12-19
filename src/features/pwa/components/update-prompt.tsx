"use client";

import { useSerwist } from "@serwist/turbopack/react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { GlassPlate } from "@/components/ui/glass";
import { messages } from "@/i18n";

/**
 * A new service worker waits instead of taking over mid-session (that would
 * swap build assets under a running page). This lets the visitor choose when
 * to switch; the page reloads once the new worker is in control.
 */
export function UpdatePrompt() {
  const { serwist } = useSerwist();
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    if (!serwist) return;
    const onWaiting = () => setUpdateReady(true);
    serwist.addEventListener("waiting", onWaiting);

    // A worker that finished installing on an earlier visit is already
    // waiting, and its event can fire before this listener is attached.
    // (With no controller there is nothing to update from: first install.)
    let cancelled = false;
    void navigator.serviceWorker.getRegistration().then((registration) => {
      if (!cancelled && registration?.waiting && navigator.serviceWorker.controller) {
        setUpdateReady(true);
      }
    });

    return () => {
      cancelled = true;
      serwist.removeEventListener("waiting", onWaiting);
    };
  }, [serwist]);

  if (!serwist || !updateReady) return null;

  function applyUpdate() {
    if (!serwist) return;
    serwist.addEventListener("controlling", () => window.location.reload());
    serwist.messageSkipWaiting();
  }

  return (
    <div
      role="status"
      // `--overlay-bottom` lifts it above the tab bar where there is one.
      className="pointer-events-none fixed inset-x-0 bottom-[var(--overlay-bottom,0px)] z-50 flex justify-center px-safe pb-safe sm:justify-end"
    >
      <div className="pointer-events-auto relative isolate flex w-full max-w-md animate-rise-glass items-center justify-between gap-4 rounded-2xl py-2.5 ps-4 pe-2.5">
        <GlassPlate material="overlay" />
        <p className="text-sm font-medium text-foreground">{messages.pwa.updateTitle}</p>
        <Button type="button" size="sm" onClick={applyUpdate}>
          {messages.pwa.updateAction}
        </Button>
      </div>
    </div>
  );
}
