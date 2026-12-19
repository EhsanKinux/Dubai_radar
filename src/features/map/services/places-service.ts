import type { Amenity } from "../types";

/**
 * Reference places for the map. The only implementation today is
 * `mock-places-service.ts`; the backend replaces it behind this interface.
 * Server-only.
 */
export interface PlacesService {
  getAmenities(): Promise<Amenity[]>;
}
