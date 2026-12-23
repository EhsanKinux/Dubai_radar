import type { BBox, LngLat, Ring } from "@/shared/lib/geo";

export const amenityCategories = ["metro", "school", "hospital", "restaurant", "mall"] as const;
export type AmenityCategory = (typeof amenityCategories)[number];

/**
 * What the map shows on top of the city: nothing, listed homes, how dense they
 * are, registered prices, or which buildings have a view. Only modes with data
 * are offered (ADR-025): homes and density replace the plain map once homes
 * are listed.
 */
export type MapMode = "plain" | "homes" | "density" | "price" | "views";

export function modesFor(homes: number): readonly MapMode[] {
  return homes > 0 ? ["homes", "density", "price", "views"] : ["plain", "price", "views"];
}

/** The mode to show: the one this device chose, unless it has no data now. */
export function modeFor(homes: number, chosen: MapMode): MapMode {
  const modes = modesFor(homes);
  return modes.includes(chosen) ? chosen : modes[0];
}

/** What a building can look at, as the tiles name it: `sea`, `water`, `park` or `landmark:Burj Khalifa`. */
export type ViewTarget = string;

/** A community as the map moves to it. */
export interface MapArea {
  id: string;
  name: string;
  center: LngLat;
  /** Around its outline; none when no source draws one. */
  bbox: BBox | null;
}

/** Where the map looks, how close, and from which direction. */
export interface MapCamera {
  center: LngLat;
  zoom: number;
  /** Degrees clockwise from north. */
  bearing: number;
  /** Degrees from looking straight down; 0 is top-down. */
  pitch: number;
}

/** What the bottom sheet is about. */
export type MapSelection =
  | { kind: "home"; id: string; location?: LngLat }
  | { kind: "homes"; ids: string[]; location: LngLat }
  | {
      kind: "building";
      /** Unknown until the building at a tapped point has been looked up. */
      buildingId?: string;
      /** Where it was tapped; none when it comes from a link or the search. */
      location?: LngLat;
      /** What was tapped, to light it up. */
      footprint?: Ring;
      heightMetres?: number;
      /** An apartment in this building whose view is singled out (ADR-014). */
      focusHomeId?: string;
    };
