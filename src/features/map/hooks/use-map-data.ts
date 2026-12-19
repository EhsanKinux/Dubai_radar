"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { filtersToParams } from "@/features/listings/lib/search-params";
import type { Property, SearchFilters } from "@/features/listings/types";
import type { BBox } from "@/lib/geo";

import type { ListingFeatureCollection } from "../lib/listing-features";

/** The query key parts that change the answer; `query` text is not used on the map. */
function filterKey(filters: SearchFilters) {
  return [filters.purpose, filters.type ?? "", filters.bedrooms ?? "", filters.area ?? ""];
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json() as Promise<T>;
}

/**
 * Homes inside the (snapped) viewport. While a new box loads the previous
 * points stay on screen, so panning never flashes an empty map.
 */
export function useMapListings(bbox: BBox | null, filters: SearchFilters) {
  return useQuery({
    queryKey: ["map-listings", bbox?.join(",") ?? "", ...filterKey(filters)],
    enabled: bbox !== null,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: ({ signal }) => {
      const params = filtersToParams({ ...filters, query: "" });
      params.set("bbox", bbox!.join(","));
      return getJson<ListingFeatureCollection>(`/api/map/listings?${params}`, signal);
    },
  });
}

/** Full homes by id, for the bottom sheet. */
export function usePropertiesById(ids: string[]) {
  return useQuery({
    queryKey: ["properties", ...ids],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) =>
      getJson<Property[]>(`/api/listings?ids=${encodeURIComponent(ids.join(","))}`, signal),
  });
}

/** The homes in one building that match the filters. */
export function useBuildingProperties(buildingId: string | undefined, filters: SearchFilters) {
  return useQuery({
    queryKey: ["building-properties", buildingId ?? "", ...filterKey(filters)],
    enabled: buildingId !== undefined,
    staleTime: 60_000,
    queryFn: ({ signal }) => {
      const params = filtersToParams({ ...filters, query: "" });
      params.set("building", buildingId!);
      return getJson<Property[]>(`/api/listings?${params}`, signal);
    },
  });
}
