import { create } from "zustand";

import { installWay, type InstallWay } from "../lib/install-way";

/** Chromium's install prompt event. Not in the DOM lib typings. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    /** Set by the boot script if the event fires before hydration. */
    __drInstallPrompt?: BeforeInstallPromptEvent;
  }

  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

type InstallState = {
  /** Present while the browser is willing to show its install dialog. */
  promptEvent: BeforeInstallPromptEvent | null;
  /** The sheet about installing. What it says stays put while it closes. */
  sheet: { open: boolean; way: InstallWay; suggested: boolean };
};

export const useInstallStore = create<InstallState>(() => ({
  promptEvent: null,
  sheet: { open: false, way: "unavailable", suggested: false },
}));

export function setPromptEvent(promptEvent: BeforeInstallPromptEvent | null) {
  window.__drInstallPrompt = promptEvent ?? undefined;
  useInstallStore.setState({ promptEvent });
}

/** `suggested`: it came by itself, nobody asked for it. */
export function openInstallSheet({ suggested }: { suggested: boolean }) {
  useInstallStore.setState(({ promptEvent }) => ({
    sheet: { open: true, way: installWay(promptEvent !== null), suggested },
  }));
}

export function closeInstallSheet() {
  useInstallStore.setState(({ sheet }) => ({ sheet: { ...sheet, open: false } }));
}

/** Opens the browser's own dialog. Call it straight from a tap: browsers allow it only then. */
export async function promptInstall(): Promise<void> {
  const { promptEvent } = useInstallStore.getState();
  if (!promptEvent) return;
  // Good for one use, whatever the answer. After a "no" the browser sends a new one.
  setPromptEvent(null);
  await promptEvent.prompt();
}
