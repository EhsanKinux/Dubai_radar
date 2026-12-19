import { WifiOff } from "lucide-react";
import type { Metadata } from "next";

import { Button } from "@/components/ui/button";
import { routes } from "@/config/routes";
import { ReloadButton } from "@/features/pwa/components/reload-button";
import { messages } from "@/i18n";

export const metadata: Metadata = {
  title: messages.pwa.offlineTitle,
  robots: { index: false },
};

/**
 * Precached by the service worker and shown when a page load fails with no
 * saved copy. The URL in the address bar stays the one the visitor asked for,
 * so "Try again" reloads that page, not this one.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-safe pt-safe pb-safe text-center">
      <div className="grid size-16 place-items-center rounded-full border border-border bg-card">
        <WifiOff aria-hidden="true" className="size-7 text-muted-foreground" />
      </div>
      <h1 className="mt-6 font-display text-4xl text-balance text-foreground">
        {messages.pwa.offlineTitle}
      </h1>
      <p className="mt-3 text-pretty text-muted-foreground">{messages.pwa.offlineBody}</p>
      <div className="mt-8 grid w-full gap-3">
        <ReloadButton />
        {/* A plain link: a full page load lets the service worker answer. */}
        <Button asChild variant="ghost">
          <a href={routes.home}>{messages.common.goHome}</a>
        </Button>
      </div>
    </main>
  );
}
