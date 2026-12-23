"use client";

import { Download } from "lucide-react";

import { messages } from "@/shared/i18n";

import { openInstallSheet, promptInstall, useInstallStore } from "../store/install-store";

/** Installing, among the settings: always there, except in the installed app itself. */
export function InstallRow() {
  const canPrompt = useInstallStore((state) => state.promptEvent !== null);
  return (
    <li className="standalone:hidden">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => (canPrompt ? void promptInstall() : openInstallSheet({ suggested: false }))}
        className="flex min-h-16 w-full items-center justify-between gap-4 py-2 text-start font-semibold text-foreground transition-colors duration-200 hover:text-primary active:text-primary"
      >
        {messages.pwa.install.row}
        <Download aria-hidden="true" className="size-5 text-muted-foreground" />
      </button>
    </li>
  );
}
