import { cacheNames } from "@/shared/config/service-worker";
import { storageKeys } from "@/shared/config/storage-keys";
import { removeStorage } from "@/shared/lib/browser-storage";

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
 * cached pages, the buildings and homes they opened, and the saved list. Shared
 * reference data (buildings, regions, assets) stays. Call on sign-out.
 */
export async function clearPrivateData(): Promise<void> {
  removeStorage("local", storageKeys.recentBuildings);
  await clearPageCache();
  try {
    const [{ getDb }, { forgetSaved }] = await Promise.all([
      import("@/shared/db/app-db"),
      import("@/entities/saved/lib/sync"),
    ]);
    await Promise.all([getDb().viewedProperties.clear(), forgetSaved()]);
  } catch {
    // IndexedDB is unavailable; there is nothing stored to remove.
  }
}
