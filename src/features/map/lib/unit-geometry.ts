import type { Building } from "@/entities/catalogue/types";
import type { Property } from "@/entities/listings/types";
import { localProjection, ringCentroid, type LngLat, type Ring } from "@/shared/lib/geo";

/**
 * Where a listed apartment sits on its building, and what it looks at
 * (docs/DECISIONS.md, ADR-014). Pure geometry; the map only draws it.
 *
 * The facade point is where a ray from the footprint's centre, in the
 * direction the unit faces, leaves the footprint. Its height is the unit's
 * floor as a share of the building's real height.
 */
export interface UnitPlacement {
  propertyId: string;
  unitNumber?: string;
  floor: number;
  /** Degrees from north. */
  facing: number;
  /** On the facade, just outside the wall. */
  facade: LngLat;
  /** Metres above ground: the floor slab, the middle (windows), the ceiling. */
  floorBase: number;
  windowHeight: number;
  floorTop: number;
  /** Ground outline of the view cone, apex at the facade, at `windowHeight`. */
  cone: Ring;
  /** How far the cone reaches, in metres. */
  coneLength: number;
  /** `#rrggbb` of what it sees, for a building side; apartments use the map's teal. */
  color?: string;
}

/** Half the cone's opening: a typical window wall sees about 60° clearly. */
export const CONE_HALF_ANGLE_DEGREES = 30;
/** Higher floors see further. Lengths in metres. */
const CONE_MIN_LENGTH = 320;
const CONE_MAX_LENGTH = 900;
const CONE_ARC_POINTS = 7;
/** Marker sits this far outside the wall, so it isn't buried in it. */
const FACADE_OFFSET_METRES = 2;

type Point = [number, number];

/** Distance along the ray from the origin to where it last crosses the outline. */
function exitDistance(ring: Point[], direction: Point): number {
  let furthest = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    const ex = bx - ax;
    const ey = by - ay;
    const denominator = direction[0] * ey - direction[1] * ex;
    if (Math.abs(denominator) < 1e-9) continue;
    // Solve origin + t·direction = a + u·edge.
    const t = (ax * ey - ay * ex) / denominator;
    const u = (ax * direction[1] - ay * direction[0]) / denominator;
    if (t > 0 && u >= 0 && u <= 1) furthest = Math.max(furthest, t);
  }
  return furthest;
}

export function placeUnit(building: Building, property: Property): UnitPlacement | null {
  const { footprint, floors: recordedFloors, heightMetres } = building;
  // Apartments are placed on real walls only: no outline, floors or height, no placement.
  if (property.floor === undefined || property.facing === undefined) return null;
  if (!footprint || !recordedFloors || !heightMetres) return null;

  const origin = ringCentroid(footprint);
  const projection = localProjection(origin);
  const ring = footprint.map(projection.toMetres);

  const radians = (property.facing * Math.PI) / 180;
  const direction: Point = [Math.sin(radians), Math.cos(radians)];
  const toWall = exitDistance(ring, direction) || 10;
  const at = toWall + FACADE_OFFSET_METRES;
  const facadeMetres: Point = [direction[0] * at, direction[1] * at];

  const floors = Math.max(1, recordedFloors);
  const storey = heightMetres / floors;
  const floor = Math.min(Math.max(property.floor, 0), floors - 1);
  const floorBase = floor * storey;

  const length = Math.min(CONE_MAX_LENGTH, CONE_MIN_LENGTH + floorBase * 2);
  const arc: Point[] = [];
  for (let i = 0; i < CONE_ARC_POINTS; i++) {
    const offset = -CONE_HALF_ANGLE_DEGREES + (2 * CONE_HALF_ANGLE_DEGREES * i) / (CONE_ARC_POINTS - 1);
    const angle = ((property.facing + offset) * Math.PI) / 180;
    arc.push([facadeMetres[0] + Math.sin(angle) * length, facadeMetres[1] + Math.cos(angle) * length]);
  }

  return {
    propertyId: property.id,
    unitNumber: property.unitNumber,
    floor: property.floor,
    facing: property.facing,
    facade: projection.toLngLat(facadeMetres),
    floorBase,
    windowHeight: floorBase + storey / 2,
    floorTop: floorBase + storey,
    cone: [projection.toLngLat(facadeMetres), ...arc.map(projection.toLngLat)],
    coneLength: length,
  };
}

/** The footprint pushed out by `metres`, so a band drawn on it clears the wall. */
export function outsetFootprint(footprint: Ring, metres: number): Ring {
  const origin = ringCentroid(footprint);
  const projection = localProjection(origin);
  return footprint.map((point) => {
    const [x, y] = projection.toMetres(point);
    const distance = Math.hypot(x, y) || 1;
    const scale = (distance + metres) / distance;
    return projection.toLngLat([x * scale, y * scale]);
  });
}

/** A small square around a point, in metres: an apartment marker on the 2D map. */
export function squareAround(center: LngLat, sizeMetres: number): Ring {
  const projection = localProjection(center);
  const h = sizeMetres / 2;
  return ([[-h, -h], [h, -h], [h, h], [-h, h]] as Point[]).map(projection.toLngLat);
}

/** Everything the map and the city draw for one selected building. */
export interface BuildingFocus {
  building: Building;
  units: UnitPlacement[];
  /** The apartment whose view is singled out, if any. */
  focusPropertyId?: string;
}
