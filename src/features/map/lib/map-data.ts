import type { AreaSummary, BuildingSummary } from "@/features/listings/types";
import { distanceMetres, pointInRing, type LngLat, type Ring } from "@/lib/geo";

import type { Amenity } from "../types";
import { outsetFootprint, squareAround, type BuildingFocus, type UnitPlacement } from "./unit-geometry";

/** Community outlines as GeoJSON; `active` marks the one the filters pick. */
export function communitiesToGeoJSON(
  areas: AreaSummary[],
  activeAreaId?: string,
): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  return {
    type: "FeatureCollection",
    features: areas.map((area) => ({
      type: "Feature",
      id: area.id,
      geometry: { type: "Polygon", coordinates: [[...area.boundary, area.boundary[0]]] },
      properties: { id: area.id, name: area.name, active: area.id === activeAreaId },
    })),
  };
}

export function amenitiesToGeoJSON(amenities: Amenity[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: amenities.map(({ location, ...properties }) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: location },
      properties,
    })),
  };
}

/**
 * The sample building at a tapped spot: one whose point lies inside the
 * tapped footprint, else the nearest within `maxMetres`. Tile footprints can
 * be cut at tile edges, which is why distance is the fallback.
 */
export function findBuilding(
  buildings: BuildingSummary[],
  at: LngLat,
  footprint: Ring | null,
  maxMetres: number,
): BuildingSummary | undefined {
  if (footprint) {
    const inside = buildings.find((building) => pointInRing(building.location, footprint));
    if (inside) return inside;
  }
  let best: BuildingSummary | undefined;
  let bestDistance = maxMetres;
  for (const building of buildings) {
    const distance = distanceMetres(at, building.location);
    if (distance <= bestDistance) {
      best = building;
      bestDistance = distance;
    }
  }
  return best;
}

/** The outer ring of a (multi)polygon from a tile feature, if it has one. */
export function outerRing(geometry: GeoJSON.Geometry): Ring | null {
  if (geometry.type === "Polygon") return geometry.coordinates[0] as Ring;
  if (geometry.type === "MultiPolygon") return geometry.coordinates[0]?.[0] as Ring;
  return null;
}

const closed = (ring: Ring) => [...ring, ring[0]];

export interface BuildingFocusGeoJSON {
  floorBands: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  viewCones: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  units: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
}

/** Apartment markers on the 2D map: 5 m cubes, tappable. */
const UNIT_MARKER_METRES = 5;
/** Floor bands sit this far outside the walls, so they don't flicker into them. */
const BAND_OUTSET_METRES = 1;

/** The selected building's floors, cones and apartments as map features (ADR-014). */
export function buildingFocusToGeoJSON(focus: BuildingFocus | null): BuildingFocusGeoJSON {
  const empty = { type: "FeatureCollection" as const, features: [] };
  if (!focus) return { floorBands: empty, viewCones: empty, units: empty };

  const band = outsetFootprint(focus.building.footprint, BAND_OUTSET_METRES);
  const floors = new Map<number, UnitPlacement>();
  for (const unit of focus.units) floors.set(unit.floor, unit);

  return {
    floorBands: {
      type: "FeatureCollection",
      features: [...floors.values()].map((unit) => ({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [closed(band)] },
        properties: { floor: unit.floor, base: unit.floorBase, top: unit.floorTop },
      })),
    },
    viewCones: {
      type: "FeatureCollection",
      features: focus.units.map((unit) => ({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [closed(unit.cone)] },
        properties: {
          id: unit.propertyId,
          focused: unit.propertyId === focus.focusPropertyId,
          // Cones are flat fans at window height (view-cone-layer.ts).
          base: unit.windowHeight,
        },
      })),
    },
    units: {
      type: "FeatureCollection",
      features: focus.units.map((unit) => ({
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [closed(squareAround(unit.facade, UNIT_MARKER_METRES))],
        },
        properties: {
          id: unit.propertyId,
          focused: unit.propertyId === focus.focusPropertyId,
          base: unit.floorBase,
          top: unit.floorTop,
        },
      })),
    },
  };
}
