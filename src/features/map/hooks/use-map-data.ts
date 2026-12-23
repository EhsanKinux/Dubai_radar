"use client";

import { useQuery } from "@tanstack/react-query";

import { filtersToParams } from "@/entities/listings/lib/search-params";
import type { Property, SearchFilters } from "@/entities/listings/types";
import type { BuildingViews, MapBuilding } from "@/shared/api/generated/model";
import type { LngLat, Ring } from "@/shared/lib/geo";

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
 * The building with this id, or the one standing at a point; `null` when we
 * know no name for it (backend BE-034).
 */
export function useMapBuilding({ id, at }: { id?: string; at?: LngLat }) {
  const params = new URLSearchParams(
    id ? { id } : at ? { lng: at[0].toFixed(6), lat: at[1].toFixed(6) } : undefined,
  ).toString();
  return useQuery({
    queryKey: ["map-building", params],
    enabled: params !== "",
    staleTime: 5 * 60_000,
    queryFn: ({ signal }) => getJson<MapBuilding | null>(`/api/map/building?${params}`, signal),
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

/** A building's calculated views and outline, or `"signed-out"` for visitors (building pages are for members). */
export type BuildingViewsAnswer =
  | { views: BuildingViews | null; outline: Ring | null; heightMetres: number | null }
  | "signed-out";

export function useBuildingViews(buildingId: string | undefined) {
  return useQuery({
    queryKey: ["building-views", buildingId ?? ""],
    enabled: buildingId !== undefined,
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }): Promise<BuildingViewsAnswer> => {
      const response = await fetch(`/api/buildings/${encodeURIComponent(buildingId!)}/views`, { signal });
      if (response.status === 401) return "signed-out";
      if (!response.ok) throw new Error(`views answered ${response.status}`);
      return response.json() as Promise<BuildingViewsAnswer>;
    },
  });
}
