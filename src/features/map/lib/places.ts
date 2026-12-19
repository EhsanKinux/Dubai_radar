import type { AreaSummary, BuildingSummary } from "@/features/listings/types";
import type { LngLat } from "@/lib/geo";

import type { Amenity, AmenityCategory } from "../types";

/** Something the map's search can take you to. */
export interface Place {
  id: string;
  kind: "area" | "building" | AmenityCategory;
  label: string;
  /** Second line: the area a building or amenity is in. */
  detail?: string;
  location: LngLat;
  areaId?: string;
  buildingId?: string;
}

export function buildPlaceIndex(
  areas: AreaSummary[],
  buildings: BuildingSummary[],
  amenities: Amenity[],
): Place[] {
  return [
    ...areas.map((area) => ({
      id: `area:${area.id}`,
      kind: "area" as const,
      label: area.name,
      location: area.center,
      areaId: area.id,
    })),
    ...buildings.map((building) => ({
      id: `building:${building.id}`,
      kind: "building" as const,
      label: building.name,
      detail: building.areaName,
      location: building.location,
      buildingId: building.id,
    })),
    ...amenities.map((amenity) => ({
      id: `amenity:${amenity.id}`,
      kind: amenity.category,
      label: amenity.name,
      location: amenity.location,
    })),
  ];
}

/**
 * Places whose name contains every word typed, names that start with the
 * query first. Local and instant; a real geocoder replaces it with the backend.
 */
export function findPlaces(index: Place[], query: string, limit = 8): Place[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];
  const words = normalized.split(/\s+/);
  return index
    .filter((place) => {
      const label = place.label.toLowerCase();
      return words.every((word) => label.includes(word));
    })
    .sort((a, b) => {
      const aStarts = a.label.toLowerCase().startsWith(normalized) ? 0 : 1;
      const bStarts = b.label.toLowerCase().startsWith(normalized) ? 0 : 1;
      return aStarts - bStarts || a.label.localeCompare(b.label);
    })
    .slice(0, limit);
}
