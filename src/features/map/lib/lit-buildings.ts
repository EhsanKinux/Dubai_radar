import type { Map as MapLibreMap } from "maplibre-gl";

import type { LngLat, Ring } from "@/shared/lib/geo";

import { shapesOf, type BuildingShape, type LitBuilding } from "./map-data";
import { MARKET, SOURCES } from "./map-layers";
import { polygonsOf } from "./pick-building";

/**
 * The shapes of every building around the view that has `attribute` (a price
 * or a view), each with its value to colour it by. The tiles say which
 * buildings those are; `shapes` are what the basemap draws, so a lit tower
 * keeps its real form instead of becoming a block. `except` is drawn selected.
 */
export function litShapes(map: MapLibreMap, shapes: BuildingShape[], attribute: string, except?: string) {
  const buildings = new Map<string, LitBuilding>();
  for (const { geometry, properties } of map.querySourceFeatures(SOURCES.market, {
    sourceLayer: MARKET.buildings,
    filter: ["has", attribute],
  })) {
    const id = String(properties.id);
    if (geometry.type !== "Point" || id === except) continue;
    buildings.set(id, {
      location: geometry.coordinates as LngLat,
      outlines: [],
      value: Number(properties[attribute]),
    });
  }
  if (buildings.size > 0) {
    for (const { geometry, properties } of map.querySourceFeatures(SOURCES.market, { sourceLayer: MARKET.footprints })) {
      const outlines = polygonsOf(geometry).map(([outline]): Ring => outline);
      buildings.get(String(properties.id))?.outlines.push(...outlines);
    }
  }
  return shapesOf(shapes, [...buildings.values()]);
}

/** Changes when what is lit does, so the map is not redrawn for nothing. */
export function signatureOf({ features }: GeoJSON.FeatureCollection<GeoJSON.Polygon>): string {
  let sum = 0;
  for (const { geometry, properties } of features) {
    const [lng, lat] = geometry.coordinates[0][0];
    sum += lng * 7 + lat * 13 + Number(properties?.value);
  }
  return `${features.length}:${sum.toFixed(5)}`;
}
