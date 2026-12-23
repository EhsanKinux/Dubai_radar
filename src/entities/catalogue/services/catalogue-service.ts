import "server-only";

import { unstable_rethrow } from "next/navigation";

import * as api from "@/shared/api/generated/catalogue/catalogue";
import type {
  Area,
  BuildingDetail,
  BuildingModel,
  BuildingPage,
  BuildingShapes,
  ListBuildingsParams,
  MapBuilding,
  MapBuildingParams,
  MapBuildingsFeaturesItem,
  MapSummary,
  MapTileParams,
  RecentSale,
  SourceCredit,
  Suggestion,
} from "@/shared/api/generated/model";

/**
 * The catalogue backend: communities, buildings, places and market data from
 * open sources, refreshed daily (backend BE-022, BE-023, BE-025).
 *
 * Server-only. Every call reads the request (visitor IP, cookies), so pages
 * await these inside a <Suspense> boundary.
 */

/** All of Dubai, for the map's one-shot reads (the API allows 1° a side). */
export const dubaiBBox = "54.89,24.79,55.65,25.36";

/** Anything but a 2xx answer is a bug or an outage here: throw, and let the error page show. */
function ok<T>(res: { status: number; data: unknown }, what: string): T {
  if (res.status < 200 || res.status >= 300) throw new Error(`Catalogue ${what} answered ${res.status}`);
  return res.data as T;
}

export async function getAreas(): Promise<Area[]> {
  return ok(await api.listAreas(), "areas");
}

export async function listBuildings(params: ListBuildingsParams): Promise<BuildingPage> {
  return ok(await api.listBuildings(params), "buildings");
}

/** The building, `null` if there is none, or `"signed-out"` when the session has ended. */
export async function getBuilding(id: string, token: string): Promise<BuildingDetail | null | "signed-out"> {
  const res = await api.getBuilding(id, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (res.status === 401) return "signed-out";
  return ok(res, "building");
}

/** The building's 3D model; `null` when it is not on the map, `"signed-out"` when the session has ended. */
export async function getBuildingModel(id: string, token: string): Promise<BuildingModel | null | "signed-out"> {
  const res = await api.getBuildingModel(id, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404) return null;
  if (res.status === 401) return "signed-out";
  return ok(res, "building model");
}

/** The API draws this many at a time. */
const maxShapes = 40;

/**
 * What small drawings of these buildings need, by building id. Those without an
 * outline are missing. Decoration: when the API cannot say, there are no
 * drawings, and the page shows the rest.
 */
export async function getBuildingShapes(ids: (string | null | undefined)[]): Promise<Map<string, BuildingShapes>> {
  const wanted = [...new Set(ids.filter((id) => id != null))].slice(0, maxShapes);
  if (wanted.length === 0) return new Map();
  try {
    const drawn = ok<BuildingShapes[]>(await api.buildingShapes({ ids: wanted.join(",") }), "building shapes");
    return new Map(drawn.map((building) => [building.id, building]));
  } catch (error) {
    // While a page is built ahead, Next.js ends its requests with an error of its own.
    unstable_rethrow(error);
    console.error("Buildings are shown without their drawings.", error);
    return new Map();
  }
}

/**
 * Placed buildings in a box, the tallest first. The API sends 10,000 at most,
 * so a page about one district asks for that district.
 */
export async function getMapBuildings(bbox = dubaiBBox): Promise<MapBuildingsFeaturesItem[]> {
  const collection = ok<{ features: MapBuildingsFeaturesItem[] }>(
    await api.mapBuildings({ bbox }),
    "map buildings",
  );
  return collection.features;
}

/** The building with this id or at this point; `null` when we know no name for it. */
export async function getMapBuilding(params: MapBuildingParams): Promise<MapBuilding | null> {
  const res = await api.mapBuilding(params);
  return res.status === 404 ? null : ok(res, "map building");
}

/** What the map has to show now: homes, price scales and views. */
export async function getMapSummary(): Promise<MapSummary> {
  return ok(await api.mapSummary(), "map summary");
}

/** One vector tile, or the status when the backend has none at that address. */
export async function getMapTile(
  set: string,
  z: number,
  x: number,
  y: number,
  homes?: MapTileParams,
): Promise<{ bytes: ArrayBuffer; cacheControl: string } | { status: number }> {
  const res = await api.mapTile(set, z, x, y, homes);
  if (res.status !== 200) return { status: res.status };
  // The fetcher keeps tiles as they are; the generated type cannot say so.
  return { bytes: res.data as unknown as ArrayBuffer, cacheControl: res.headers.get("cache-control") ?? "no-store" };
}

/** With `places`, only what the map can go to, metro stops and malls included. */
export async function suggest(q: string, places = false): Promise<Suggestion[]> {
  return ok(await api.suggest({ q, limit: 8, places }), "suggestions");
}

export async function getRecentSales(limit: number): Promise<RecentSale[]> {
  return ok(await api.recentSales({ limit }), "recent sales");
}

export async function getSources(): Promise<SourceCredit[]> {
  return ok(await api.listSources(), "sources");
}
