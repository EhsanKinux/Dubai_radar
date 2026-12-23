import type { BuildingSide, BuildingViews, View } from "@/shared/api/generated/model";
import { localProjection, type LngLat, type Ring } from "@/shared/lib/geo";

/**
 * Calculated views (backend BE-029): what each side of a building looks at
 * and from which floor. Pure helpers shared by the building page and the map.
 */

/** One colour per kind, the same on the page and on the map. */
export const viewKindColor: Record<string, string> = {
  sea: "#2f7fd8",
  water: "#36a3b8",
  park: "#3f9b52",
  landmark: "#c8913a",
};

/** The views a side has from `floor`, lowest floor first. */
export function viewsFromFloor(side: BuildingSide, floor: number): View[] {
  return side.views.filter((view) => view.clearFromFloor <= floor);
}

const kindRank = ["sea", "landmark", "water", "park"];

/**
 * The view a side is coloured by: one we are sure of before one we are not,
 * then sea, landmark, water, park, then the nearest.
 */
export function mainView(open: View[]): View | undefined {
  const rank = (view: View) => (view.confidence === "not_sure" ? 10 : 0) + kindRank.indexOf(view.kind);
  return [...open].sort((a, b) => rank(a) - rank(b) || a.distanceMetres - b.distanceMetres)[0];
}

/** A sensible floor to start on: the middle of the building. */
export function defaultFloor(views: BuildingViews): number {
  return Math.max(1, Math.round(views.floors / 2));
}

/** Metres from one floor to the next, as the calculation took it. */
export function storeyMetres(views: BuildingViews, heightMetres?: number | null): number {
  if (heightMetres && views.floors > 0) return Math.min(4.5, Math.max(2.8, heightMetres / views.floors));
  return 3.3;
}

/** A cone for one side at one floor, in the shape the map's cone layer draws. */
export interface SideCone {
  id: string;
  side: BuildingSide;
  /** Apex on the wall, then the far arc. */
  cone: Ring;
  facade: LngLat;
  floorBase: number;
  windowHeight: number;
  floorTop: number;
  coneLength: number;
  /** The colour of the side's main view from this floor. */
  color: string;
}

const ARC_POINTS = 7;
const MIN_LENGTH = 250;
const MAX_LENGTH = 1200;
const FACADE_OFFSET_METRES = 2;

/**
 * Cones for every side that sees something from `floor`: apex on the side's
 * longest wall, the side's opening either way, reaching its main view
 * (within the limits a map can show).
 */
export function sideCones(views: BuildingViews, floor: number, storey: number): SideCone[] {
  const floorBase = (floor - 1) * storey;
  return views.sides.flatMap((side, index) => {
    const open = viewsFromFloor(side, floor);
    const main = mainView(open);
    if (!main) return [];
    const length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, main.distanceMetres + 150));
    const projection = localProjection(side.at as LngLat);
    const facing = (side.bearing * Math.PI) / 180;
    const apex: [number, number] = [Math.sin(facing) * FACADE_OFFSET_METRES, Math.cos(facing) * FACADE_OFFSET_METRES];
    const arc: [number, number][] = [];
    for (let i = 0; i < ARC_POINTS; i++) {
      const offset = -views.halfAngleDegrees + (2 * views.halfAngleDegrees * i) / (ARC_POINTS - 1);
      const angle = ((side.bearing + offset) * Math.PI) / 180;
      arc.push([apex[0] + Math.sin(angle) * length, apex[1] + Math.cos(angle) * length]);
    }
    const facade = projection.toLngLat(apex);
    return [
      {
        id: `side-${index}`,
        side,
        cone: [facade, ...arc.map(projection.toLngLat)],
        facade,
        floorBase,
        windowHeight: floorBase + storey / 2,
        floorTop: floorBase + storey,
        coneLength: length,
        color: viewKindColor[main.kind],
      },
    ];
  });
}
