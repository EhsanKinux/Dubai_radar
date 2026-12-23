import { WifiOff } from "lucide-react";
import type { Metadata } from "next";

import { ReloadButton } from "@/features/pwa/components/reload-button";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { StatusScreen } from "@/shared/layout/status-screen";
import { Button } from "@/shared/ui/button";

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
    <StatusScreen icon={WifiOff} title={messages.pwa.offlineTitle} body={messages.pwa.offlineBody}>
      <ReloadButton />
      {/* A plain link: a full page load lets the service worker answer. */}
      <Button asChild variant="ghost">
        <a href={routes.home}>{messages.common.goHome}</a>
      </Button>
    </StatusScreen>
  );
}
