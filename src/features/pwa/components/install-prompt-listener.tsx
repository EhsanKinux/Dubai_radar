"use client";

import { useEffect } from "react";

import { useInstallStore, type BeforeInstallPromptEvent } from "../store/install-store";

/**
 * Feeds the browser's install prompt into the install store. Mounted once in
 * the root providers; renders nothing.
 */
export function InstallPromptListener() {
  useEffect(() => {
    const { setPromptEvent } = useInstallStore.getState();

    // The boot script may have caught the event before hydration.
    if (window.__drInstallPrompt) setPromptEvent(window.__drInstallPrompt);

    const onPrompt = (event: BeforeInstallPromptEvent) => {
      event.preventDefault();
      setPromptEvent(event);
    };
    const onInstalled = () => {
      window.__drInstallPrompt = undefined;
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}
