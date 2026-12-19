import { bearingDegrees, distanceMetres, type LngLat } from "@/lib/geo";

import type { BuildingSeed, Property } from "../types";

/**
 * Sample unit details: which way each apartment faces and its number.
 * An apartment "with a Burj Khalifa view" is turned towards Burj Khalifa from
 * its own building, so the view cone the map draws points at what the
 * listing promises. The backend replaces this with surveyed unit data.
 */

/** Where the views listings mention actually are. */
const landmarks: Record<string, LngLat> = {
  "Burj Khalifa": [55.2744, 25.1972],
  "Dubai Fountain": [55.2753, 25.1958],
  Marina: [55.1407, 25.0812],
  "Palm Jumeirah": [55.1386, 25.1124],
  "Dubai Canal": [55.263, 25.1852],
  Atlantis: [55.1172, 25.1304],
  "Burj Al Arab": [55.1853, 25.1412],
  "Golf course": [55.247, 25.1035],
  Park: [55.244, 25.115],
  "City skyline": [55.2744, 25.1972],
};

/** Views with no single point: the Gulf lies to the north-west of this coast. */
const fixedBearings: Record<string, number> = {
  Sea: 305,
  "Open sea": 305,
};

/** Closer than this, the building is the landmark: face away from the mall instead. */
const MIN_LANDMARK_DISTANCE_METRES = 120;

/** Units per floor in the sample: one per compass sector of 45 degrees. */
const UNITS_PER_FLOOR = 8;

function facingFor(view: string | undefined, from: LngLat, fallback: number): number {
  if (view && view in fixedBearings) return fixedBearings[view];
  const target = view ? landmarks[view] : undefined;
  if (!target || distanceMetres(from, target) < MIN_LANDMARK_DISTANCE_METRES) return fallback;
  return Math.round(bearingDegrees(from, target));
}

/**
 * Adds `facing` and `unitNumber` to every apartment and penthouse that has a
 * building and a floor. Unit numbers are floor plus a two-digit position
 * around the floor plate, kept unique within each building.
 */
export function assignUnitDetails(properties: Property[], buildings: BuildingSeed[]): Property[] {
  const byId = new Map(buildings.map((building) => [building.id, building]));
  const taken = new Set<string>();

  return properties.map((property, index) => {
    const building = property.buildingId ? byId.get(property.buildingId) : undefined;
    if (!building || property.floor === undefined || property.facing !== undefined) return property;

    // A stable spread for views with no landmark (e.g. "Garden").
    const fallback = (index * 137) % 360;
    const facing = facingFor(property.view, building.location, fallback);

    let position = Math.floor(((facing + 22.5) % 360) / 45) + 1;
    let unitNumber = "";
    for (let attempt = 0; attempt < UNITS_PER_FLOOR; attempt++) {
      unitNumber = `${property.floor}${String(position).padStart(2, "0")}`;
      if (!taken.has(`${building.id}:${unitNumber}`)) break;
      position = (position % UNITS_PER_FLOOR) + 1;
    }
    taken.add(`${building.id}:${unitNumber}`);

    return { ...property, facing, unitNumber };
  });
}
