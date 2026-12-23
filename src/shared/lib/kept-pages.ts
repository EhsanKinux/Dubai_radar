import { cacheNames } from "@/shared/config/service-worker";

/** A copy this young is good enough: the next visit renews an older one. */
const RENEW_AFTER_MS = 60 * 60 * 1000;

/**
 * React's mark in the HTML for a part that failed on the server, with the number
 * that the error page shows. (Parts left to the browser have the mark without one.)
 */
const FAILED_PART = /\$RX\("[^"]*","\d|data-dgst="\d/;

/**
 * Whether a page is worth keeping. When the backend fails, the frame of the page
 * is already on its way, so our error page arrives as a good answer (200). It must
 * not take the place of an older copy that shows something.
 */
export async function isWorthKeeping(page: Response): Promise<boolean> {
  return page.ok && !FAILED_PART.test(await page.clone().text());
}

/**
 * Keeps a copy of a page that was opened inside the app, for a start without
 * a connection (ADR-029). The service worker sees whole page loads only, and
 * moving between tabs is not one.
 */
export async function keepPage(path: string): Promise<void> {
  // Only the service worker reads the copies. On a first visit it is still
  // being set up; in development there is none, and this waits for nothing.
  if (!("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.ready;
  try {
    // Opened before the page is asked for: if the person signs out meanwhile,
    // the copy goes into the cache that was just deleted, where nobody finds it.
    const pages = await caches.open(cacheNames.pages);
    const kept = await pages.match(path);
    if (kept && Date.now() - Date.parse(kept.headers.get("date") ?? "") < RENEW_AFTER_MS) return;

    const page = await fetch(path);
    // Sent elsewhere: the session has ended, so the old copy of its page goes too.
    if (page.redirected) await pages.delete(path);
    else if (await isWorthKeeping(page)) await pages.put(path, page);
  } catch {
    // No connection, or no room on the device: the older copy stays.
  }
}
