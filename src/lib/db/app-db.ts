import Dexie, { type EntityTable } from "dexie";

/**
 * On-device database (IndexedDB via Dexie) for the parts of the product that
 * must work offline. The app as a whole is NOT offline-first; only these are:
 *
 * - homes the visitor has opened        -> `viewedProperties`
 * - homes they saved                    -> `savedProperties`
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

export interface SavedProperty {
  id: string;
  snapshot: unknown;
  savedAt: number;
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

class AppDatabase extends Dexie {
  viewedProperties!: EntityTable<ViewedProperty, "id">;
  savedProperties!: EntityTable<SavedProperty, "id">;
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
