import type { BBox } from "@/lib/geo";

import type {
  AreaSummary,
  BuildingSummary,
  ListingPurpose,
  MapListing,
  Project,
  Property,
  SearchFilters,
  SearchPage,
} from "../types";

/**
 * Everything the UI needs from the listings backend. The only implementation
 * today is `mock-listings-service.ts`; the Orval-generated API client replaces
 * it behind this interface (docs/DECISIONS.md, ADR-008).
 *
 * Server-only: pages, Server Components and Route Handlers call it; Client
 * Components get the results as props or from `/api/*` routes.
 */
export interface ListingsService {
  getFeatured(purpose: ListingPurpose): Promise<Property[]>;
  getAreas(): Promise<AreaSummary[]>;
  getBuildings(): Promise<BuildingSummary[]>;
  getProjects(): Promise<Project[]>;
  /** The first `limit` matches, plus how many there are in total. */
  search(filters: SearchFilters, limit: number): Promise<SearchPage>;
  getProperty(id: string): Promise<Property | null>;
  /** The homes with these ids that still exist, in the order asked for. */
  getProperties(ids: string[]): Promise<Property[]>;
  /** Homes in one building that match the filters. */
  getBuildingProperties(buildingId: string, filters: SearchFilters): Promise<Property[]>;
  /**
   * Homes inside a map viewport, in the light shape the map draws. At real
   * scale this becomes a vector-tile endpoint (docs/DECISIONS.md, ADR-011).
   */
  getMapListings(bbox: BBox, filters: SearchFilters): Promise<MapListing[]>;
  /** Ids to prerender property pages for; the rest render on first request. */
  getPropertyIds(): Promise<string[]>;
}
