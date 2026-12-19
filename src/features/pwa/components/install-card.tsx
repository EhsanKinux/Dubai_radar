"use client";

import { Download, X } from "lucide-react";
import { useState } from "react";

import { LogoMark } from "@/components/brand/logo-mark";
import { Button } from "@/components/ui/button";
import { storageKeys } from "@/config/storage-keys";
import { useHydrated } from "@/hooks/use-hydrated";
import { messages } from "@/i18n";
import { readStorage, writeStorage } from "@/lib/browser-storage";
import { cn } from "@/lib/utils";

import { installDismissalMs } from "../lib/constants";
import { useInstallStore } from "../store/install-store";

type Platform = { standalone: boolean; iosSafari: boolean; recentlyDismissed: boolean };

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; touch support tells them apart.
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
  // Only Safari can add to the home screen from the share sheet.
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true);
  const dismissedAt = Number(readStorage("local", storageKeys.installDismissedAt));
  const recentlyDismissed = dismissedAt > 0 && Date.now() - dismissedAt < installDismissalMs;

  return { standalone, iosSafari: ios && safari, recentlyDismissed };
}

/**
 * Suggests installing the app. Shows the native dialog where the browser
 * offers one, and Add to Home Screen steps on iOS Safari, which has none.
 */
export function InstallCard({ className }: { className?: string }) {
  // Everything this card depends on is browser-only state.
  const hydrated = useHydrated();
  return hydrated ? <InstallCardContent className={className} /> : null;
}

function InstallCardContent({ className }: { className?: string }) {
  const promptEvent = useInstallStore((state) => state.promptEvent);
  const setPromptEvent = useInstallStore((state) => state.setPromptEvent);
  const [platform] = useState(detectPlatform);
  const [dismissed, setDismissed] = useState(platform.recentlyDismissed);

  const canInstall = promptEvent !== null || platform.iosSafari;
  if (platform.standalone || dismissed || !canInstall) return null;

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    await promptEvent.userChoice;
    // The event is single-use whatever the visitor chose.
    window.__drInstallPrompt = undefined;
    setPromptEvent(null);
  }

  function dismiss() {
    writeStorage("local", storageKeys.installDismissedAt, String(Date.now()));
    setDismissed(true);
  }

  return (
    <section
      aria-labelledby="install-card-title"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-border bg-card p-4",
        className,
      )}
    >
      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-night ring-1 ring-brand-sand/25">
        <LogoMark className="size-7" />
      </div>

      <div className="min-w-0 flex-1">
        <h2 id="install-card-title" className="font-semibold text-foreground">
          {messages.pwa.installTitle}
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">
          {promptEvent ? messages.pwa.installBody : messages.pwa.installIosBody}
        </p>
        {promptEvent ? (
          <Button type="button" size="sm" className="mt-3" onClick={install}>
            <Download />
            {messages.pwa.installAction}
          </Button>
        ) : null}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="-me-2 -mt-2 text-muted-foreground"
        aria-label={messages.pwa.installDismiss}
        onClick={dismiss}
      >
        <X />
      </Button>
    </section>
  );
}
