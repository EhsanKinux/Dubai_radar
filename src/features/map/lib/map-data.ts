import { bboxOfRing, pointInRing, type LngLat, type Ring } from "@/shared/lib/geo";

import { pointInside, polygonsOf } from "./pick-building";
import { outsetFootprint, squareAround, type BuildingFocus, type UnitPlacement } from "./unit-geometry";

/** The chosen building is drawn over the plain one, just outside its walls so both never share a face. */
const SKIN_METRES = 1.2;

/** A shape the basemap draws; one can hold several buildings of the same height. */
export interface BuildingShape {
  geometry: GeoJSON.Geometry;
  properties: Record<string, unknown> | null;
}

/** A building to draw over, and the value its colour comes from. */
export interface LitBuilding {
  location: LngLat;
  outlines: Ring[];
  value?: number;
}

/**
 * The mapped shapes that make up some buildings: those standing on a
 * building's point, and those whose middle lies inside one of its outlines (a
 * tower on its podium). Only the parts of a tile shape that belong are taken.
 */
export function shapesOf(shapes: BuildingShape[], buildings: LitBuilding[]): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  const reach = buildings.map(({ location, outlines }) => bboxOfRing([location, ...outlines.flat()]));
  const features: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  if (buildings.length === 0) return { type: "FeatureCollection", features };

  for (const { geometry, properties } of shapes) {
    for (const [ring, ...courtyards] of polygonsOf(geometry)) {
      const [west, south, east, north] = bboxOfRing(ring);
      let middle: LngLat | undefined;
      const owner = buildings.find(({ location, outlines }, i) => {
        // Most buildings are nowhere near this shape.
        if (reach[i][0] > east || reach[i][2] < west || reach[i][1] > north || reach[i][3] < south) return false;
        if (pointInRing(location, ring)) return true;
        middle ??= pointInside(ring);
        return outlines.some((outline) => pointInRing(middle!, outline));
      });
      if (!owner) continue;
      features.push({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [outsetFootprint(ring, SKIN_METRES), ...courtyards] },
        properties: {
          height: (Number(properties?.render_height) || 0) + SKIN_METRES,
          base: Number(properties?.render_min_height) || 0,
          value: owner.value,
        },
      });
    }
  }
  return { type: "FeatureCollection", features };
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
  if (!focus?.building.footprint) return { floorBands: empty, viewCones: empty, units: empty };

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
          color: unit.color,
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
