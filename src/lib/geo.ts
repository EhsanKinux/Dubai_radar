/**
 * Small geographic helpers shared by the listings data, the 2D map and the 3D
 * city. Coordinates are always [longitude, latitude], the GeoJSON order, in
 * WGS 84 degrees.
 */
export type LngLat = [lng: number, lat: number];

/** [west, south, east, north]. */
export type BBox = [west: number, south: number, east: number, north: number];

/** A closed outline; the first point is not repeated at the end. */
export type Ring = LngLat[];

const EARTH_RADIUS_METRES = 6_371_008.8;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceMetres([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METRES * Math.asin(Math.sqrt(a));
}

/** Even-odd test; fine for the small, simple outlines used here. */
export function pointInRing([x, y]: LngLat, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function bboxContains([west, south, east, north]: BBox, [lng, lat]: LngLat): boolean {
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

export function bboxOfRing(ring: Ring): BBox {
  const box: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lng, lat] of ring) {
    box[0] = Math.min(box[0], lng);
    box[1] = Math.min(box[1], lat);
    box[2] = Math.max(box[2], lng);
    box[3] = Math.max(box[3], lat);
  }
  return box;
}

/** Parses "w,s,e,n". Returns null for anything that is not a sane box. */
export function parseBBox(value: string | null | undefined): BBox | null {
  if (!value) return null;
  const parts = value.split(",").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return null;
  const [west, south, east, north] = parts;
  if (west >= east || south >= north) return null;
  if (west < -180 || east > 180 || south < -90 || north > 90) return null;
  return [west, south, east, north];
}

/**
 * Grows a box outward to a grid of `step` degrees. Map requests then repeat
 * the same few boxes while panning, which caches well.
 */
export function snapBBox([west, south, east, north]: BBox, step: number): BBox {
  const down = (value: number) => Number((Math.floor(value / step) * step).toFixed(6));
  const up = (value: number) => Number((Math.ceil(value / step) * step).toFixed(6));
  return [down(west), down(south), up(east), up(north)];
}

/** Initial compass bearing from one point to another, in degrees from north. */
export function bearingDegrees([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dLng = toRadians(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * A flat x/y metre grid around an origin, accurate to well under a metre
 * across a building or a few kilometres. x points east, y north.
 */
export function localProjection([lng0, lat0]: LngLat) {
  const metresPerDegreeLat = 110_574;
  const metresPerDegreeLng = 111_320 * Math.cos(toRadians(lat0));
  return {
    toMetres: ([lng, lat]: LngLat): [number, number] => [
      (lng - lng0) * metresPerDegreeLng,
      (lat - lat0) * metresPerDegreeLat,
    ],
    toLngLat: ([x, y]: [number, number]): LngLat => [
      lng0 + x / metresPerDegreeLng,
      lat0 + y / metresPerDegreeLat,
    ],
  };
}

export function ringCentroid(ring: Ring): LngLat {
  const [x, y] = ring.reduce(([sx, sy], [lng, lat]) => [sx + lng, sy + lat], [0, 0]);
  return [x / ring.length, y / ring.length];
}
