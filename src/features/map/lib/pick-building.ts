import { localProjection, pointInRing, ringCentroid, type LngLat, type Ring } from "@/shared/lib/geo";

import type { MapCamera } from "../types";
import { metresPerPixel } from "./camera";

/**
 * Which building a tap landed on (ADR-024). The map library alone can't say:
 * tiles merge neighbours of the same height into one shape, and at a low angle
 * it also reports buildings that are not under the finger. This follows the
 * line of sight from the camera and takes the first building it meets, which
 * works above the horizon too, where a tapped point has no place on the ground.
 */

type Vector = [east: number, north: number, up: number];

export interface Tap {
  /** On the canvas, in CSS pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The map's vertical field of view, degrees. */
  fieldOfView: number;
  camera: MapCamera;
  /** How much of its height each building shows at this zoom: 0 to 1. */
  growth: number;
}

/** The separate buildings in a tile shape: for each its outline, then its courtyards. */
export function polygonsOf(geometry: GeoJSON.Geometry): Ring[][] {
  if (geometry.type === "Polygon") return [geometry.coordinates as Ring[]];
  if (geometry.type === "MultiPolygon") return geometry.coordinates as Ring[][];
  return [];
}

/** The camera and its line of sight through the tap, in metres from the map's centre. */
function lineOfSight({ x, y, width, height, fieldOfView, camera }: Tap): { eye: Vector; ray: Vector } {
  const bearing = (camera.bearing * Math.PI) / 180;
  const pitch = (camera.pitch * Math.PI) / 180;
  const [sinB, cosB, sinP, cosP] = [Math.sin(bearing), Math.cos(bearing), Math.sin(pitch), Math.cos(pitch)];
  const scale = metresPerPixel(camera.zoom, camera.center[1]);
  const depth = (height / 2 / Math.tan((fieldOfView * Math.PI) / 360)) * scale;
  const right = (x - width / 2) * scale;
  const up = (height / 2 - y) * scale;
  return {
    eye: [-sinB * sinP * depth, -cosB * sinP * depth, cosP * depth],
    ray: [
      sinB * sinP * depth + cosB * right + sinB * cosP * up,
      cosB * sinP * depth - sinB * right + cosB * cosP * up,
      -cosP * depth + sinP * up,
    ],
  };
}

/** How far along the ray it first meets a block from `base` to `top` metres; infinity if it never does. */
function distanceTo(ring: [number, number][], base: number, top: number, eye: Vector, ray: Vector): number {
  let nearest = Infinity;
  const roof = (top - eye[2]) / ray[2];
  if (ray[2] < 0 && roof > 0 && pointInRing([eye[0] + ray[0] * roof, eye[1] + ray[1] * roof], ring)) nearest = roof;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const [ex, ey] = [bx - ax, by - ay];
    const across = ray[0] * ey - ray[1] * ex;
    if (Math.abs(across) < 1e-9) continue;
    const t = ((ax - eye[0]) * ey - (ay - eye[1]) * ex) / across;
    const along = ((ax - eye[0]) * ray[1] - (ay - eye[1]) * ray[0]) / across;
    const z = eye[2] + ray[2] * t;
    if (t > 0 && along >= 0 && along <= 1 && z >= base && z <= top) nearest = Math.min(nearest, t);
  }
  return nearest;
}

/** The building the tap landed on, out of the shapes near it; `null` for open ground or sky. */
export function tappedBuilding(
  shapes: { geometry: GeoJSON.Geometry; properties: Record<string, unknown> | null }[],
  tap: Tap,
): { outline: Ring; heightMetres: number } | null {
  const { toMetres } = localProjection(tap.camera.center);
  const { eye, ray } = lineOfSight(tap);
  let found: { outline: Ring; heightMetres: number } | null = null;
  let nearest = Infinity;
  for (const { geometry, properties } of shapes) {
    const top = Number(properties?.render_height) || 0;
    const base = Number(properties?.render_min_height) || 0;
    for (const [outline] of polygonsOf(geometry)) {
      const distance = distanceTo(outline.map(toMetres), base, top * tap.growth, eye, ray);
      if (distance >= nearest) continue;
      nearest = distance;
      found = { outline, heightMetres: top };
    }
  }
  return found;
}

/** A point that is certainly inside the outline: its middle, or for a bent one, the middle of its widest part. */
export function pointInside(ring: Ring): LngLat {
  const middle = ringCentroid(ring);
  if (pointInRing(middle, ring)) return middle;
  const crossings = ring
    .flatMap(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      return ay > middle[1] !== by > middle[1] ? [ax + ((middle[1] - ay) / (by - ay)) * (bx - ax)] : [];
    })
    .sort((a, b) => a - b);
  let best = middle;
  let widest = 0;
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const width = crossings[i + 1] - crossings[i];
    if (width > widest) {
      widest = width;
      best = [(crossings[i] + crossings[i + 1]) / 2, middle[1]];
    }
  }
  return best;
}
