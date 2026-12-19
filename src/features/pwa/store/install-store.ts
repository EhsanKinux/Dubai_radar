import { create } from "zustand";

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
  setPromptEvent: (event: BeforeInstallPromptEvent | null) => void;
};

export const useInstallStore = create<InstallState>((set) => ({
  promptEvent: null,
  setPromptEvent: (promptEvent) => set({ promptEvent }),
}));
