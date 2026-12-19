import { cacheNames } from "./constants";

/**
 * Drops cached page HTML. Call when the signed-in identity changes so an
 * offline visit can't show the previous state of the page.
 */
export async function clearPageCache(): Promise<void> {
  try {
    if ("caches" in window) await caches.delete(cacheNames.pages);
  } catch {
    // Cache Storage is unavailable (private window, blocked site data).
  }
}

/**
 * Removes everything on this device that belongs to the signed-in person:
 * cached pages plus their viewed and saved homes. Shared reference data
 * (buildings, regions, assets) stays. Call on sign-out.
 */
export async function clearPrivateData(): Promise<void> {
  await clearPageCache();
  try {
    const { getDb } = await import("@/lib/db/app-db");
    const db = getDb();
    await Promise.all([db.viewedProperties.clear(), db.savedProperties.clear()]);
  } catch {
    // IndexedDB is unavailable; there is nothing stored to remove.
  }
}
