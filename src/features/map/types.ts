import type { LngLat } from "@/lib/geo";

export const amenityCategories = ["metro", "school", "hospital", "restaurant", "mall"] as const;
export type AmenityCategory = (typeof amenityCategories)[number];

/** A nearby place that helps judge a location. */
export interface Amenity {
  id: string;
  name: string;
  category: AmenityCategory;
  location: LngLat;
}

/** The 2D map, or the streamed 3D city. */
export const mapViews = ["map", "city"] as const;
export type MapView = (typeof mapViews)[number];

/** What the listing layer shows: individual homes, how dense they are, or what they cost. */
export const listingModes = ["homes", "density", "price"] as const;
export type ListingMode = (typeof listingModes)[number];

/**
 * A camera both engines understand: where it looks, how close, and from which
 * direction. `zoom` uses the web-map scale; the 3D city converts it to a
 * distance (see `lib/camera.ts`).
 */
export interface MapCamera {
  center: LngLat;
  zoom: number;
  /** Degrees clockwise from north. */
  bearing: number;
  /** Degrees from looking straight down; 0 is top-down. */
  pitch: number;
}

/** Where the 3D city flies: a building (framed from its height), or an exact camera. */
export interface CityFlyTarget {
  location: LngLat;
  heightMetres?: number;
  camera?: MapCamera;
}

/** What the bottom sheet is about. */
export type MapSelection =
  | { kind: "home"; id: string; location?: LngLat }
  | { kind: "homes"; ids: string[]; location: LngLat }
  | {
      kind: "building";
      buildingId?: string;
      location: LngLat;
      heightMetres?: number;
      /** An apartment in this building whose view is singled out (ADR-014). */
      focusHomeId?: string;
    };
