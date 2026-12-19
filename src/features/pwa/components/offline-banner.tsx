"use client";

import { WifiOff, X } from "lucide-react";
import { useOffline } from "next/offline";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { GlassPlate } from "@/components/ui/glass";
import { messages } from "@/i18n";

/** How long the connection must hold before the banner goes away. */
const reconnectSettleMs = 3000;

/**
 * `useOffline()` flips back to online each time Next.js retries a held
 * request, so on a dead connection it flickers about once a second. This
 * reports offline at once but waits for the connection to hold before
 * reporting online again.
 */
function useSettledOffline(): boolean {
  const isOffline = useOffline();
  const [lingering, setLingering] = useState(false);

  if (isOffline && !lingering) setLingering(true);

  useEffect(() => {
    if (isOffline || !lingering) return;
    const timer = setTimeout(() => setLingering(false), reconnectSettleMs);
    return () => clearTimeout(timer);
  }, [isOffline, lingering]);

  return isOffline || lingering;
}

/**
 * Tells the visitor why taps are not responding. Next.js keeps navigations
 * and Server Actions pending while offline and retries them on reconnect
 * (`experimental.useOffline`), so the copy promises exactly that.
 *
 * It floats over the top of the screen, so it can be dismissed; it comes back
 * the next time the connection drops.
 */
export function OfflineBanner() {
  const isOffline = useSettledOffline();
  const [dismissed, setDismissed] = useState(false);

  // Back online: forget the dismissal so the next drop is announced again.
  if (!isOffline && dismissed) setDismissed(false);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-safe z-50 flex justify-center px-safe"
    >
      {isOffline && !dismissed ? (
        <div className="pointer-events-auto relative isolate flex max-w-md animate-rise-glass items-start gap-2.5 rounded-2xl py-1.5 ps-4 pe-1.5 text-sm text-foreground">
          <GlassPlate material="overlay" />
          <WifiOff aria-hidden="true" className="mt-3 size-4 shrink-0 text-muted-foreground" />
          <p className="py-2.5 text-pretty">{messages.pwa.offlineBanner}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground"
            aria-label={messages.common.close}
            onClick={() => setDismissed(true)}
          >
            <X />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
