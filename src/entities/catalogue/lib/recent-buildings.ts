import type { ModelShape } from "@/shared/api/generated/model";
import { storageKeys } from "@/shared/config/storage-keys";
import { readStorage, removeStorage, writeStorage } from "@/shared/lib/browser-storage";

/**
 * The buildings opened last, for "Where you left off" on Home (ADR-035). They
 * stay on this device and leave it at sign-out. No prices: those would be old
 * by the next visit. In localStorage and not in the database, because the boot
 * script must know before the first paint whether Home keeps a place for them
 * (`data-recent` on <html>). Browser-only.
 */
export interface RecentBuilding {
  /** The building's slug. */
  id: string;
  name: string;
  areaName: string;
  floors: number | null;
  /** For its small drawing; none when we do not know its outline. */
  shapes: ModelShape[];
}

const LIMIT = 6;

const listeners = new Set<() => void>();
let text: string | null = null;
let list: RecentBuilding[] = [];

function isRecentBuilding(value: unknown): value is RecentBuilding {
  const building = value as Partial<RecentBuilding> | null;
  return (
    typeof building?.id === "string" &&
    typeof building.name === "string" &&
    typeof building.areaName === "string" &&
    Array.isArray(building.shapes) &&
    building.shapes.every((shape) => typeof shape?.base === "number" && Array.isArray(shape.outline))
  );
}

/** What an older build has written may look different: only what can be shown is taken. */
function parse(stored: string | null): RecentBuilding[] {
  try {
    const parsed: unknown = JSON.parse(stored ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isRecentBuilding) : [];
  } catch {
    return [];
  }
}

/** The last one opened comes first. The same list until something changes, as React asks of a store. */
export function recentBuildings(): RecentBuilding[] {
  const stored = readStorage("local", storageKeys.recentBuildings);
  if (stored !== text) {
    text = stored;
    list = parse(stored);
  }
  return list;
}

/** Tells about changes, also from other tabs. */
export function followRecentBuildings(onChange: () => void): () => void {
  const fromOtherTab = ({ key }: StorageEvent) => {
    if (key === null || key === storageKeys.recentBuildings) onChange();
  };
  listeners.add(onChange);
  window.addEventListener("storage", fromOtherTab);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", fromOtherTab);
  };
}

export function rememberBuilding(building: RecentBuilding): void {
  const others = recentBuildings().filter(({ id }) => id !== building.id);
  writeStorage("local", storageKeys.recentBuildings, JSON.stringify([building, ...others].slice(0, LIMIT)));
  document.documentElement.dataset.recent = "";
  for (const listener of listeners) listener();
}

export function forgetRecentBuildings(): void {
  removeStorage("local", storageKeys.recentBuildings);
  delete document.documentElement.dataset.recent;
  for (const listener of listeners) listener();
}
