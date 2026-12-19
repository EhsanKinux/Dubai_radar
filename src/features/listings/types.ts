import type { z } from "zod";

import type { LngLat, Ring } from "@/lib/geo";

import type { listingPurposes, propertySchema, propertyTypes, searchFiltersSchema } from "./schemas";

export type ListingPurpose = (typeof listingPurposes)[number];
export type PropertyType = (typeof propertyTypes)[number];
export type Property = z.infer<typeof propertySchema>;
export type SearchFilters = z.infer<typeof searchFiltersSchema>;

export interface Photo {
  src: string;
  alt: string;
}

/** A community (Dubai Marina, Downtown Dubai…), with its outline on the map. */
export interface Area {
  id: string;
  name: string;
  photo: Photo;
  /** Where the camera goes when the area is chosen. */
  center: LngLat;
  /** Approximate outline. */
  boundary: Ring;
}

/** An area plus how many homes are listed in it. */
export interface AreaSummary extends Area {
  homeCount: number;
}

/**
 * A residential building that has homes listed in it. The map and the 3D city
 * use `location` to find its footprint; the building viewer will use `id` to
 * find its model and units.
 */
export interface Building {
  id: string;
  name: string;
  areaId: string;
  areaName: string;
  location: LngLat;
  floors: number;
  /** Outline at ground level (OpenStreetMap), for placing apartments on it. */
  footprint: Ring;
  heightMetres: number;
}

/** A building as written in the sample data, before its geometry is attached. */
export type BuildingSeed = Omit<Building, "footprint" | "heightMetres">;

/** A building plus how many homes are listed in it, in total and per purpose. */
export interface BuildingSummary extends Building {
  homeCount: number;
  homeCounts: Record<ListingPurpose, number>;
}

/**
 * The few fields the map draws for each home. Kept small because the map
 * loads many of them at once; the full `Property` is fetched when one is
 * opened.
 */
export interface MapListing {
  id: string;
  location: LngLat;
  purpose: ListingPurpose;
  type: PropertyType;
  price: number;
  /** AED per square foot (per year for rentals). Drives the price heatmap. */
  pricePerSqft: number;
  bedrooms: number;
  buildingId?: string;
}

/** An off-plan development. */
export interface Project {
  id: string;
  name: string;
  developer: string;
  areaId: string;
  areaName: string;
  /** Planned completion, e.g. "Q4 2027". */
  handover: string;
  /** AED. */
  startingPrice: number;
  unitMix: string;
  photo: Photo;
}

/** One page of search results. */
export interface SearchPage {
  properties: Property[];
  total: number;
}
