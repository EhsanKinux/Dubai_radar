import { routes } from "@/config/routes";

import { maxSearchLimit, searchFiltersSchema, searchPageSize } from "../schemas";
import type { SearchFilters } from "../types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * Id of the search text field. Also the URL fragment that asks the search
 * screen to open with that field focused.
 */
export const searchFieldId = "search-field";

/**
 * Names of the query-string keys, shared by the search form, the filter links
 * and the map, which filters its homes with the same keys.
 */
export const searchParamNames = {
  query: "q",
  purpose: "purpose",
  type: "type",
  bedrooms: "beds",
  area: "area",
  /** How many results the search screen shows; grows with "Show more". */
  limit: "show",
} as const;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Reads filters from the URL. Unknown or malformed values fall back to defaults. */
export function parseSearchFilters(params: RawSearchParams): SearchFilters {
  return searchFiltersSchema.parse({
    query: first(params[searchParamNames.query]) ?? "",
    purpose: first(params[searchParamNames.purpose]),
    type: first(params[searchParamNames.type]),
    bedrooms: first(params[searchParamNames.bedrooms]),
    area: first(params[searchParamNames.area]),
  });
}

/** Same as `parseSearchFilters`, for a `URLSearchParams` (client code, Route Handlers). */
export function parseSearchFiltersFrom(params: URLSearchParams): SearchFilters {
  return parseSearchFilters(Object.fromEntries(params));
}

/** How many results to show: whole pages, never more than `maxSearchLimit`. */
export function parseSearchLimit(params: RawSearchParams): number {
  const requested = Number(first(params[searchParamNames.limit]));
  if (!Number.isFinite(requested) || requested <= searchPageSize) return searchPageSize;
  const pages = Math.ceil(requested / searchPageSize);
  return Math.min(pages * searchPageSize, maxSearchLimit);
}

/** The filters as query-string parameters. Defaults are left out to keep URLs short. */
export function filtersToParams(filters: Partial<SearchFilters>): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query) params.set(searchParamNames.query, filters.query);
  if (filters.purpose === "rent") params.set(searchParamNames.purpose, filters.purpose);
  if (filters.type) params.set(searchParamNames.type, filters.type);
  if (filters.bedrooms !== undefined) params.set(searchParamNames.bedrooms, String(filters.bedrooms));
  if (filters.area) params.set(searchParamNames.area, filters.area);
  return params;
}

/** The search URL for a set of filters, optionally showing more than one page. */
export function searchHref(filters: Partial<SearchFilters> = {}, limit?: number): string {
  const params = filtersToParams(filters);
  if (limit !== undefined && limit > searchPageSize) {
    params.set(searchParamNames.limit, String(limit));
  }
  const query = params.toString();
  return query ? `${routes.search}?${query}` : routes.search;
}

/** Map query keys for what is selected, alongside the filter keys above. */
export const mapSelectionParams = { home: "home", building: "building" } as const;

/** The map, filtered like the search screen, optionally with a home or building selected. */
export function mapHref(
  filters: Partial<SearchFilters> = {},
  selection: { home?: string; building?: string } = {},
): string {
  const params = filtersToParams(filters);
  if (selection.home) params.set(mapSelectionParams.home, selection.home);
  if (selection.building) params.set(mapSelectionParams.building, selection.building);
  const query = params.toString();
  return query ? `${routes.map}?${query}` : routes.map;
}

export function hasActiveFilters(filters: SearchFilters): boolean {
  return Boolean(
    filters.query || filters.type || filters.area || filters.bedrooms !== undefined,
  );
}
