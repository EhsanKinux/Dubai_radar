import "server-only";

import type { ListingsService } from "./listings-service";

/**
 * No live ads exist yet: they come with agency feeds and paid listings
 * (backend BE-022). Every answer is empty rather than invented.
 */
export const noListingsService: ListingsService = {
  getProperty: async () => null,
  getProperties: async () => [],
  getBuildingProperties: async () => [],
};
