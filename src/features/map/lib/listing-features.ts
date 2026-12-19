import type { MapListing } from "@/features/listings/types";

/** Properties carried by each listing point. Keep them few: they go to the GPU. */
export interface ListingFeatureProperties {
  id: string;
  purpose: MapListing["purpose"];
  type: MapListing["type"];
  price: number;
  pricePerSqft: number;
  bedrooms: number;
  buildingId?: string;
}

export type ListingFeatureCollection = GeoJSON.FeatureCollection<
  GeoJSON.Point,
  ListingFeatureProperties
>;

/** Shared by the Route Handler and tests; runs on server and client. */
export function toListingFeatureCollection(listings: MapListing[]): ListingFeatureCollection {
  return {
    type: "FeatureCollection",
    features: listings.map(({ location, ...properties }) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: location },
      properties,
    })),
  };
}

export const emptyFeatureCollection: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};
