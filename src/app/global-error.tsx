"use client";

import { CloudAlert } from "lucide-react";

import { defaultLocale, localeDirection, messages } from "@/shared/i18n";
import { StatusScreen } from "@/shared/layout/status-screen";

import { fontVariables } from "./fonts";
import "./globals.css";

/**
 * The frame of the app itself failed. This page takes its place, so it brings
 * its own <html> and uses nothing that needs the app's providers.
 */
export default function GlobalError() {
  return (
    <html lang={defaultLocale} dir={localeDirection[defaultLocale]} data-theme="dark" className={fontVariables}>
      <body className="antialiased">
        <title>{messages.failure.title}</title>
        <StatusScreen icon={CloudAlert} title={messages.failure.title} body={messages.failure.body} alert>
          <button
            type="button"
            className="h-12 rounded-full bg-primary px-6 font-semibold text-primary-foreground"
            onClick={() => window.location.reload()}
          >
            {messages.common.retry}
          </button>
        </StatusScreen>
      </body>
    </html>
  );
}
