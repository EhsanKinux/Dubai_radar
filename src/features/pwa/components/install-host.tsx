"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useSaved } from "@/entities/saved/hooks/use-saved";
import { isReadingPage } from "@/shared/config/routes";
import { isInstalledApp } from "@/shared/lib/installed-app";

import { cameBack, maySuggest, noteClosed, noteSuggested } from "../lib/install-timing";
import { canSuggest, installWay } from "../lib/install-way";
import { closeInstallSheet, openInstallSheet, useInstallStore } from "../store/install-store";
import type { InstallSheet } from "./install-sheet";

/** After a save: when the heart has filled. On coming back: when the page has been looked at. */
const AFTER_SAVE_MS = 1200;
const AFTER_ARRIVAL_MS = 4500;

/** Nothing else is on screen or being done that the sheet would come between. */
function isCalm(): boolean {
  return (
    document.visibilityState === "visible" &&
    navigator.onLine &&
    document.documentElement.dataset.splash === "done" &&
    !document.querySelector("dialog[open]") &&
    !document.activeElement?.matches("input, textarea, select")
  );
}

/**
 * Holds the sheet about installing, and opens it by itself after real use
 * (ADR-031): once someone has saved a building or a home, or has come back on
 * another day. Never over the map or a 3D model, never in the installed app, and
 * after it was closed not for 30 days. Reads the pathname: render inside
 * <Suspense>.
 */
export function InstallHost() {
  const pathname = usePathname();
  const { savedByHand, notice } = useSaved();
  const sheet = useInstallStore((state) => state.sheet);
  const canPrompt = useInstallStore((state) => state.promptEvent !== null);
  // The sheet's code comes when it is first needed. Without a connection nothing opens.
  const [Sheet, setSheet] = useState<typeof InstallSheet | null>(null);

  useEffect(() => {
    if (!sheet.open || Sheet) return;
    let stale = false;
    import("./install-sheet").then(
      (loaded) => {
        if (!stale) setSheet(() => loaded.InstallSheet);
      },
      () => closeInstallSheet(),
    );
    return () => {
      stale = true;
    };
  }, [sheet.open, Sheet]);

  useEffect(() => {
    const returned = cameBack();
    if (savedByHand === 0 && !returned) return;
    // A message about the list goes first.
    if (sheet.open || notice || !isReadingPage(pathname)) return;
    if (isInstalledApp() || !maySuggest() || !canSuggest(installWay(canPrompt))) return;
    const timer = window.setTimeout(
      () => {
        if (!isCalm()) return;
        noteSuggested();
        openInstallSheet({ suggested: true });
      },
      savedByHand > 0 ? AFTER_SAVE_MS : AFTER_ARRIVAL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [savedByHand, notice, pathname, canPrompt, sheet.open]);

  function close() {
    if (sheet.suggested) noteClosed();
    closeInstallSheet();
  }

  return Sheet ? <Sheet {...sheet} onClose={close} /> : null;
}
