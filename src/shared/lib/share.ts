import { messages } from "@/shared/i18n";

import { showNotice } from "./notice";

/**
 * Passes on a page of the app: with the phone's own share sheet, on a computer
 * by copying the link. Someone without an account signs up first and then
 * lands on the page.
 */
export async function sharePage({ title, path }: { title: string; path: string }): Promise<void> {
  const url = new URL(path, window.location.origin).href;
  if ("share" in navigator && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (error) {
      // Closed without choosing anyone.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showNotice(messages.share.copied);
  } catch {
    showNotice(messages.share.failed);
  }
}
