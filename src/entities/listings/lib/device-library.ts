import { getDb } from "@/shared/db/app-db";

import { propertySchema } from "../schemas";
import type { Property } from "../types";

/**
 * Recently viewed homes, kept on this device only (docs/DECISIONS.md, ADR-002,
 * ADR-026) and cleared at sign-out. Saved ones are in `entities/saved`.
 * Browser-only.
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
