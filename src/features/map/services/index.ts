import "server-only";

import { mockPlacesService } from "./mock-places-service";
import type { PlacesService } from "./places-service";

/** The places backend in use. Swap the adapter here when the API exists. */
export const placesService: PlacesService = mockPlacesService;

export type { PlacesService };
