import type { z } from "zod";

import type { listingPurposes, propertySchema, propertyTypes, searchFiltersSchema } from "./schemas";

export type ListingPurpose = (typeof listingPurposes)[number];
export type PropertyType = (typeof propertyTypes)[number];
export type Property = z.infer<typeof propertySchema>;
export type SearchFilters = z.infer<typeof searchFiltersSchema>;

export interface Photo {
  src: string;
  alt: string;
}

/** One page of search results. */
export interface SearchPage {
  properties: Property[];
  total: number;
}
