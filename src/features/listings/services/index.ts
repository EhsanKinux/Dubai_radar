import "server-only";

import type { ListingsService } from "./listings-service";
import { mockListingsService } from "./mock-listings-service";

/** The listings backend in use. Swap the adapter here when the API exists. */
export const listingsService: ListingsService = mockListingsService;

export type { ListingsService };
