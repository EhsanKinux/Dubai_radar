import "server-only";

import { sampleAmenities } from "../data/sample-amenities";
import type { PlacesService } from "./places-service";

/** Reads the in-repo sample places. Stands in for the real API. */
export const mockPlacesService: PlacesService = {
  async getAmenities() {
    return sampleAmenities;
  },
};
