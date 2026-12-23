import type { MapBuildingsFeaturesItem } from "@/shared/api/generated/model";

import type { Building } from "../types";

interface MapBuildingFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    id: string;
    name: string;
    areaId: string;
    areaName: string;
    floors?: number | null;
    heightMetres?: number | null;
  };
}

/** Placed buildings in the shape the district page selects. */
export function toMapBuildings(features: MapBuildingsFeaturesItem[]): Building[] {
  return (features as unknown as MapBuildingFeature[]).map(({ geometry, properties }) => ({
    id: properties.id,
    name: properties.name,
    areaId: properties.areaId,
    areaName: properties.areaName,
    location: geometry.coordinates,
    floors: properties.floors ?? undefined,
    heightMetres: properties.heightMetres ?? undefined,
  }));
}
