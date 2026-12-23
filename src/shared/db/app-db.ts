import Dexie, { type EntityTable } from "dexie";

/**
 * On-device database (IndexedDB via Dexie) for the parts of the product that
 * must work offline. The app as a whole is NOT offline-first; only these are:
 *
 * - homes the visitor has opened        -> `viewedProperties`
 * - buildings and homes they saved      -> `savedItems`, `savedChanges`
 * - building information                -> `buildings`
 * - selected images and 3D models       -> `assets` (index only, see below)
 * - regional geo data they downloaded   -> `regions`
 *
 * Binary payloads (images, GLB, 3D Tiles, vector tiles) live in Cache Storage,
 * which is built for Request/Response pairs and streams. `assets` and
 * `regions` only index what was stored so it can be listed, sized and evicted.
 *
 * Snapshots are typed `unknown` until the API contract exists; they will be
 * replaced by the Orval-generated types, validated with Zod on read.
 */
export interface ViewedProperty {
  id: string;
  snapshot: unknown;
  /** Epoch milliseconds. */
  viewedAt: number;
}

/** This device's copy of the saved list; the account holds the real one (ADR-026). */
export interface SavedRow {
  /** `building:<slug>` or `home:<id>`. */
  key: string;
  item: unknown;
  /** Epoch milliseconds. */
  savedAt: number;
}

/** The last thing done with a building or home that the account has not seen yet. */
export interface SavedChangeRow {
  key: string;
  kind: "building" | "home";
  id: string;
  action: "save" | "remove";
  /** Epoch milliseconds, by this device's clock. */
  at: number;
}

/** Whose list is on this device; no row while it belongs to no account yet. */
export interface SavedOwner {
  id: "owner";
  accountId: string;
}

export interface CachedBuilding {
  id: string;
  snapshot: unknown;
  cachedAt: number;
}

export interface CachedAsset {
  /** Request URL, which is also the Cache Storage key. */
  url: string;
  kind: "image" | "model";
  /** Property or building the asset belongs to. */
  ownerId: string;
  bytes: number;
  cachedAt: number;
}

export interface DownloadedRegion {
  id: string;
  name: string;
  bytes: number;
  downloadedAt: number;
}

/** A home as version 1 kept it, in the shape of version 2. Checked on read. */
function savedHomeFrom(id: string, snapshot: unknown) {
  const home = (snapshot ?? {}) as Record<string, unknown>;
  const { areaName, purpose, price, bedrooms, bathrooms, sizeSqft } = home;
  return { kind: "home", id, name: home.title, areaName, purpose, price, bedrooms, bathrooms, sizeSqft, listed: true };
}

class AppDatabase extends Dexie {
  viewedProperties!: EntityTable<ViewedProperty, "id">;
  savedItems!: EntityTable<SavedRow, "key">;
  savedChanges!: EntityTable<SavedChangeRow, "key">;
  savedOwner!: EntityTable<SavedOwner, "id">;
  buildings!: EntityTable<CachedBuilding, "id">;
  assets!: EntityTable<CachedAsset, "url">;
  regions!: EntityTable<DownloadedRegion, "id">;

  constructor() {
    super("dubai-radar");

    // Only indexed fields are listed. Never edit a published version; add
    // `this.version(2)` with an `upgrade()` instead.
    this.version(1).stores({
      viewedProperties: "id, viewedAt",
      savedProperties: "id, savedAt",
      buildings: "id, cachedAt",
      assets: "url, kind, ownerId, cachedAt",
      regions: "id, downloadedAt",
    });

    // Phase 6 (ADR-026): one list for buildings and homes, with the changes
    // still to send. Homes saved before go into it and join the account.
    this.version(2)
      .stores({
        savedProperties: null,
        savedItems: "key, savedAt",
        savedChanges: "key, at",
        savedOwner: "id",
      })
      .upgrade(async (tx) => {
        const old: { id: string; snapshot: unknown; savedAt: number }[] = await tx.table("savedProperties").toArray();
        for (const { id, snapshot, savedAt } of old) {
          const key = `home:${id}`;
          await tx.table("savedItems").put({ key, item: savedHomeFrom(id, snapshot), savedAt });
          await tx.table("savedChanges").put({ key, kind: "home", id, action: "save", at: savedAt });
        }
      });
  }
}

let db: AppDatabase | undefined;

/**
 * Lazily opens the database. Browser-only: call from effects, event handlers
 * or query functions, never during render or on the server.
 */
export function getDb(): AppDatabase {
  if (typeof indexedDB === "undefined") {
    throw new Error("The on-device database is only available in the browser.");
  }
  db ??= new AppDatabase();
  return db;
}
