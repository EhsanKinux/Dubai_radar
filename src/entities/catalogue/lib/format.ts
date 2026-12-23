import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import type { LngLat, Ring } from "@/shared/lib/geo";

const copy = messages.catalogue;
const whole = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat("en-AE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "AED 2,450,000". */
export function formatAed(amount: number): string {
  return `AED ${whole.format(amount)}`;
}

export function formatPerSqft(value: number): string {
  return copy.perSqft(whole.format(value));
}

export function formatSqft(value: number): string {
  return copy.sizeSqft(whole.format(value));
}

/** "+4.2 %" or "−1.0 %". */
export function formatChange(pct: number): string {
  const sign = pct > 0 ? "+" : pct < 0 ? "−" : "";
  return copy.change(`${sign}${Math.abs(pct).toFixed(1)} %`);
}

/** A `YYYY-MM-DD` date as "3 Dec 2026". */
export function formatDay(isoDate: string): string {
  return day.format(new Date(`${isoDate}T00:00:00Z`));
}

export function formatBedrooms(bedrooms: number): string {
  return bedrooms === 0 ? copy.studio : copy.bedrooms(bedrooms);
}

export function kindLabel(kind: string): string {
  return copy.kinds[kind as keyof typeof copy.kinds] ?? copy.kinds.unknown;
}

/**
 * Id of the search text field. Also the URL fragment that asks the search
 * screen to open with that field focused.
 */
export const searchFieldId = "search-field";

/** The query keys of the search screen. */
export const searchParamNames = {
  query: "q",
  area: "area",
  kind: "kind",
  limit: "show",
  purpose: "purpose",
  minPrice: "minPrice",
  maxPrice: "maxPrice",
  minSize: "minSize",
  maxSize: "maxSize",
  bedrooms: "beds",
  type: "type",
  view: "view",
  fromFloor: "floor",
  viewSure: "sure",
  near: "near",
  nearWithin: "within",
  sort: "sort",
  bbox: "bbox",
} as const;

/** Landmarks the views are calculated for (backend table `view_landmarks`, BE-029). */
export const viewLandmarks = [
  "Burj Khalifa",
  "Burj Al Arab",
  "Ain Dubai",
  "Atlantis The Palm",
  "Atlantis The Royal",
  "Museum of the Future",
  "Dubai Frame",
] as const;

export const searchPageSize = 24;
export const maxSearchLimit = 96;

/** Everything the search screen can ask for (backend BE-031). */
export interface BuildingSearchParams {
  q?: string;
  area?: string;
  kind?: string;
  limit?: number;
  purpose?: "buy" | "rent";
  minPrice?: number;
  maxPrice?: number;
  /** Square feet. */
  minSize?: number;
  maxSize?: number;
  /** 0 is a studio, 7 is seven or more. */
  bedrooms?: number;
  type?: "apartment" | "villa";
  view?: string;
  /** One landmark by name, with `view: "landmark"`. */
  viewName?: string;
  fromFloor?: number;
  viewSure?: boolean;
  near?: string;
  nearWithin?: number;
  sort?: string;
  /** west,south,east,north */
  bbox?: string;
}

export function buildingSearchHref(params: BuildingSearchParams): string {
  const query = new URLSearchParams();
  const set = (key: string, value: string | number | undefined) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  };
  set(searchParamNames.query, params.q);
  set(searchParamNames.area, params.area);
  set(searchParamNames.kind, params.kind);
  if (params.purpose === "rent") set(searchParamNames.purpose, "rent");
  set(searchParamNames.minPrice, params.minPrice);
  set(searchParamNames.maxPrice, params.maxPrice);
  set(searchParamNames.minSize, params.minSize);
  set(searchParamNames.maxSize, params.maxSize);
  set(searchParamNames.bedrooms, params.bedrooms);
  set(searchParamNames.type, params.type);
  set(searchParamNames.view, params.viewName ? `${params.view}:${params.viewName}` : params.view);
  set(searchParamNames.fromFloor, params.fromFloor);
  if (params.viewSure) set(searchParamNames.viewSure, "1");
  set(searchParamNames.near, params.near);
  set(searchParamNames.nearWithin, params.nearWithin);
  if (params.sort && params.sort !== "relevance") set(searchParamNames.sort, params.sort);
  set(searchParamNames.bbox, params.bbox);
  if (params.limit && params.limit > searchPageSize) set(searchParamNames.limit, params.limit);
  const text = query.toString();
  return text ? `${routes.search}?${text}` : routes.search;
}

type Position = number[];
type Geometry = { type?: string; coordinates?: unknown } | null | undefined;

const toLngLat = (position: Position): LngLat => [position[0], position[1]];

/**
 * The outer rings of a GeoJSON Polygon or MultiPolygon, largest first (by
 * number of points, which is enough to pick the main part of a community).
 */
export function outerRings(geometry: Geometry): Ring[] {
  if (!geometry?.coordinates) return [];
  if (geometry.type === "Polygon") {
    const [outer] = geometry.coordinates as Position[][];
    return outer ? [outer.map(toLngLat)] : [];
  }
  if (geometry.type === "MultiPolygon") {
    return (geometry.coordinates as Position[][][])
      .map((polygon) => polygon[0]?.map(toLngLat) ?? [])
      .filter((ring) => ring.length > 2)
      .sort((a, b) => b.length - a.length);
  }
  return [];
}
