import type { Property, SearchFilters } from "../types";

/**
 * Homes for sale or rent: live ads. They arrive later from agency feeds and
 * paid direct listings (backend BE-022); until then the implementation is
 * `no-listings-service.ts`, which has none. Communities, buildings and market
 * data, and the homes the map draws, come from the catalogue (`entities/catalogue`), not from here.
 *
 * Server-only: pages, Server Components and Route Handlers call it; Client
 * Components get the results as props or from `/api/*` routes.
 */
export interface ListingsService {
  getProperty(id: string): Promise<Property | null>;
  /** The homes with these ids that still exist, in the order asked for. */
  getProperties(ids: string[]): Promise<Property[]>;
  /** Homes in one building that match the filters. */
  getBuildingProperties(buildingId: string, filters: SearchFilters): Promise<Property[]>;
}
