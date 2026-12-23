import { filtersToParams } from "@/entities/listings/lib/search-params";
import type { SearchFilters } from "@/entities/listings/types";

/**
 * Where a set of vector tiles is (route `/api/map/tiles`). Absolute, because
 * the map fetches tiles from a worker, which has no page address to start from.
 * Browser-only.
 */
export function tileUrl(set: "market" | "places" | "homes", filters?: SearchFilters): string {
  // `query` text is not used on the map.
  const query = filters ? filtersToParams({ ...filters, query: "" }).toString() : "";
  return `${window.location.origin}/api/map/tiles/${set}/{z}/{x}/{y}${query ? `?${query}` : ""}`;
}
