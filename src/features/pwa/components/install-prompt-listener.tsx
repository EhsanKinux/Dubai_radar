"use client";

import { useEffect } from "react";

import { storageKeys } from "@/shared/config/storage-keys";
import { messages } from "@/shared/i18n";
import { removeStorage, writeStorage } from "@/shared/lib/browser-storage";
import { showNotice } from "@/shared/lib/notice";

import { closeInstallSheet, setPromptEvent, type BeforeInstallPromptEvent } from "../store/install-store";

/**
 * Feeds the browser's install prompt into the install store. Mounted once in
 * the root providers; renders nothing.
 */
export function InstallPromptListener() {
  useEffect(() => {
    const onPrompt = (event: BeforeInstallPromptEvent) => {
      event.preventDefault();
      // It only offers this where the app is not installed (any more).
      removeStorage("local", storageKeys.installed);
      setPromptEvent(event);
    };
    const onInstalled = () => {
      writeStorage("local", storageKeys.installed, "1");
      setPromptEvent(null);
      closeInstallSheet();
      showNotice(messages.pwa.install.done);
    };

    // The boot script may have caught the event before hydration.
    if (window.__drInstallPrompt) onPrompt(window.__drInstallPrompt);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}
