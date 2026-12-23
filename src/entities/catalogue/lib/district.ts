import type { LngLat } from "@/shared/lib/geo";

/**
 * Facts about the district that pages and the map need without loading the
 * model: where it is and which registered areas it belongs to.
 */
export const district = {
  /** The middle of the island: (0, 0) in the model. */
  origin: [55.3452, 25.2058] as LngLat,
  /** Around the island and Creek Beach: west, south, east, north. */
  box: [55.339, 25.1993, 55.3553, 25.2118],
  /** The Land Department's areas whose sales and rents belong here. */
  areaIds: ["dld-dubai-creek-harbour", "dld-al-khairan-first"],
} as const;

export function isInDistrict([lng, lat]: readonly number[]): boolean {
  const [west, south, east, north] = district.box;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

/** About 1 km in degrees. */
const NEARBY = 0.01;

/** Whether a map camera is close to the district and looking at it, rather than at all of Dubai. */
export function looksAtDistrict({ center: [lng, lat], zoom }: { center: readonly number[]; zoom: number }): boolean {
  const [west, south, east, north] = district.box;
  return zoom >= 12.8 && lng >= west - NEARBY && lng <= east + NEARBY && lat >= south - NEARBY && lat <= north + NEARBY;
}
