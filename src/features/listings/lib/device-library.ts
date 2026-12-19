import { getDb } from "@/lib/db/app-db";

import { propertySchema } from "../schemas";
import type { Property } from "../types";

/**
 * Saved and recently viewed homes, kept on this device in IndexedDB so they
 * are available offline (docs/DECISIONS.md, ADR-002). Browser-only.
 *
 * There is no account sync yet: sign-out clears both lists
 * (`clearPrivateData`), and the backend will become the source of truth for
 * saved homes when it exists.
 */

/** How many recently viewed homes are kept. */
const viewedLimit = 12;

/** Snapshots from older builds may not match today's shape; drop those. */
function readSnapshots(rows: { snapshot: unknown }[]): Property[] {
  return rows.flatMap((row) => {
    const parsed = propertySchema.safeParse(row.snapshot);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function listSaved(): Promise<Property[]> {
  const rows = await getDb().savedProperties.orderBy("savedAt").reverse().toArray();
  return readSnapshots(rows);
}

/** Saves the home, or removes it if it was already saved. Returns the new state. */
export async function toggleSaved(property: Property): Promise<boolean> {
  const db = getDb();
  const existing = await db.savedProperties.get(property.id);
  if (existing) {
    await db.savedProperties.delete(property.id);
    return false;
  }
  await db.savedProperties.put({ id: property.id, snapshot: property, savedAt: Date.now() });
  return true;
}

export async function listViewed(): Promise<Property[]> {
  const rows = await getDb().viewedProperties.orderBy("viewedAt").reverse().toArray();
  return readSnapshots(rows);
}

export async function recordViewed(property: Property): Promise<void> {
  const db = getDb();
  await db.viewedProperties.put({ id: property.id, snapshot: property, viewedAt: Date.now() });

  const stale = await db.viewedProperties
    .orderBy("viewedAt")
    .reverse()
    .offset(viewedLimit)
    .primaryKeys();
  if (stale.length > 0) await db.viewedProperties.bulkDelete(stale);
}
