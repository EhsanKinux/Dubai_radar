import { localProjection, type LngLat } from "@/shared/lib/geo";

import { mapConfig } from "../config/map-config";
import type { MapCamera } from "../types";
import type { UnitPlacement } from "./unit-geometry";

/**
 * The camera lives in the URL (`?at=lng,lat,zoom,bearing,pitch`) so a view
 * can be shared and survives a reload.
 */
export function parseCamera(value: string | null): MapCamera | null {
  if (!value) return null;
  const parts = value.split(",").map(Number);
  if (parts.length !== 5 || parts.some((part) => !Number.isFinite(part))) return null;
  const [lng, lat, zoom, bearing, pitch] = parts;
  const [west, south, east, north] = mapConfig.maxBounds;
  if (lng < west || lng > east || lat < south || lat > north) return null;
  return {
    center: [lng, lat],
    zoom: clamp(zoom, mapConfig.minZoom, mapConfig.maxZoom),
    bearing: ((bearing % 360) + 360) % 360,
    pitch: clamp(pitch, 0, mapConfig.maxPitch),
  };
}

export function serializeCamera({ center: [lng, lat], zoom, bearing, pitch }: MapCamera): string {
  return [lng.toFixed(5), lat.toFixed(5), zoom.toFixed(2), Math.round(bearing), Math.round(pitch)].join(",");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** At zoom z, one tile spans the Earth's circumference / 2^z. */
const EARTH_CIRCUMFERENCE_METRES = 40_075_016.686;
const TILE_SIZE = 512;

/**
 * A tilted camera on a point: what "show me this building" means. Far enough
 * to see a 350 m tower whole, with its floors and view cones around it.
 */
export function cameraOnPoint(center: LngLat, current?: MapCamera): MapCamera {
  return {
    center,
    zoom: 15.3,
    bearing: current?.bearing ?? mapConfig.initialCamera.bearing,
    pitch: 50,
  };
}

/** How a focused apartment is framed: from the side, a little above. */
const UNIT_VIEW_PITCH = 45;
/** Share of the screen width the cone (and its building) should fill. */
const UNIT_VIEW_FILL = 0.75;

/**
 * A camera that shows one apartment's view cone whole: it looks at the
 * facade side-on, so the cone runs across the screen instead of away from
 * the visitor behind its own tower, and a little from above, so neighbouring
 * towers cover less of it. It turns whichever way is the shorter swing from
 * the current bearing.
 */
export function cameraOnUnit(unit: UnitPlacement, viewportWidth: number, current?: MapCamera): MapCamera {
  const projection = localProjection(unit.facade);
  const radians = (unit.facing * Math.PI) / 180;
  // Centre between the facade and the cone's far edge, nearer the building.
  const along = unit.coneLength * 0.4;
  const center = projection.toLngLat([Math.sin(radians) * along, Math.cos(radians) * along]);

  const currentBearing = current?.bearing ?? mapConfig.initialCamera.bearing;
  const bearing = [unit.facing - 90, unit.facing + 90]
    .map((value) => ((value % 360) + 360) % 360)
    .sort((a, b) => angleBetween(a, currentBearing) - angleBetween(b, currentBearing))[0];

  const span = (unit.coneLength + 80) / UNIT_VIEW_FILL;
  const metresPerPixelWanted = span / Math.max(320, viewportWidth);
  const zoom = Math.log2(
    (EARTH_CIRCUMFERENCE_METRES * Math.cos((center[1] * Math.PI) / 180)) / (TILE_SIZE * metresPerPixelWanted),
  );

  return { center, zoom: clamp(zoom, 14.5, 16.8), bearing, pitch: UNIT_VIEW_PITCH };
}

function angleBetween(a: number, b: number): number {
  const difference = Math.abs(a - b) % 360;
  return difference > 180 ? 360 - difference : difference;
}

/** Metres one CSS pixel covers at the map's centre. Web-map tiles are 512 px. */
export function metresPerPixel(zoom: number, lat: number): number {
  return (EARTH_CIRCUMFERENCE_METRES * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
}
