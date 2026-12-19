import type { ListingPurpose } from "@/features/listings/types";

import { priceRange } from "./map-layers";
import type { ListingFeatureCollection } from "./listing-features";

/** Cell size in degrees, about 400 m in Dubai. */
const CELL_DEGREES = 0.004;

/** A cell needs a few homes before its median means anything. */
const MIN_HOMES_PER_CELL = 2;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * A price map: the median price per square foot of the homes in each grid
 * cell, as square polygons with `level` from 0 (cheapest) to 1. A heatmap
 * layer can't show this, because it adds weights up: it would show where
 * expensive homes are numerous, not what homes cost. At real scale this grid
 * should come precomputed from the backend (H3 cells).
 */
export function buildPriceGrid(
  listings: ListingFeatureCollection,
  purpose: ListingPurpose,
): GeoJSON.FeatureCollection<GeoJSON.Polygon, { level: number; pricePerSqft: number; homes: number }> {
  const cells = new Map<string, { x: number; y: number; prices: number[] }>();

  for (const feature of listings.features) {
    const [lng, lat] = feature.geometry.coordinates;
    const x = Math.floor(lng / CELL_DEGREES);
    const y = Math.floor(lat / CELL_DEGREES);
    const key = `${x}:${y}`;
    const cell = cells.get(key) ?? { x, y, prices: [] };
    cell.prices.push(feature.properties.pricePerSqft);
    cells.set(key, cell);
  }

  const [low, high] = priceRange[purpose];
  const features: GeoJSON.Feature<GeoJSON.Polygon, { level: number; pricePerSqft: number; homes: number }>[] = [];

  for (const { x, y, prices } of cells.values()) {
    if (prices.length < MIN_HOMES_PER_CELL) continue;
    const value = median(prices);
    const level = Math.min(1, Math.max(0, (value - low) / (high - low)));
    const [w, s] = [x * CELL_DEGREES, y * CELL_DEGREES];
    const [e, n] = [w + CELL_DEGREES, s + CELL_DEGREES];
    features.push({
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] },
      properties: { level, pricePerSqft: Math.round(value), homes: prices.length },
    });
  }

  return { type: "FeatureCollection", features };
}
