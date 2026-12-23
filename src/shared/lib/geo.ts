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

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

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
