import "server-only";

import type { ListingsService } from "./listings-service";
import { noListingsService } from "./no-listings-service";

/** The listings backend in use. Swap the adapter here when agency feeds arrive. */
export const listingsService: ListingsService = noListingsService;

export type { ListingsService };
