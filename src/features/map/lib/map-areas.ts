import { outerRings } from "@/entities/catalogue/lib/format";
import type { Area } from "@/shared/api/generated/model";
import { bboxOfRing, type LngLat } from "@/shared/lib/geo";

import type { MapArea } from "../types";

/** The communities the map can go to. Their outlines are in the map's tiles. */
export function toMapAreas(areas: Area[]): MapArea[] {
  return areas.flatMap(({ id, name, center, boundary }) => {
    if (!center || center.length < 2) return [];
    const outlines = outerRings(boundary as { type?: string; coordinates?: unknown });
    return [
      {
        id,
        name,
        center: [center[0], center[1]] as LngLat,
        bbox: outlines.length > 0 ? bboxOfRing(outlines.flat()) : null,
      },
    ];
  });
}
