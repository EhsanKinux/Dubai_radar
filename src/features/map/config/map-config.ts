import type { BBox } from "@/lib/geo";

import type { MapCamera } from "../types";

/**
 * Everything about where the map gets its data, in one place, so a provider
 * can be swapped without touching components (docs/DECISIONS.md, ADR-011).
 */

export const mapConfig = {
  /** OpenStreetMap vector tiles (OpenMapTiles schema) from OpenFreeMap. No key. */
  tileJsonUrl: "https://tiles.openfreemap.org/planet",
  glyphsUrl: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  /** Fonts that exist on the glyph server above. */
  fonts: {
    regular: ["Noto Sans Regular"] as string[],
    bold: ["Noto Sans Bold"] as string[],
  },
  attribution:
    '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · ' +
    '<a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · ' +
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>',

  /** Panning stays roughly within greater Dubai. */
  maxBounds: [54.85, 24.75, 55.65, 25.45] as BBox,
  minZoom: 9,
  maxZoom: 19,

  /**
   * First view: Downtown Dubai, close and tilted so the towers stand up,
   * looking north-east past Burj Khalifa.
   */
  initialCamera: {
    center: [55.2745, 25.1925],
    zoom: 15.3,
    bearing: 30,
    pitch: 58,
  } satisfies MapCamera,

  /** Viewport requests snap to this grid (degrees) so panning repeats URLs. */
  listingGridStep: 0.02,

  /** Zoom at which buildings rise as 3D extrusions. */
  buildingsMinZoom: 14,

  /** Same-place homes (one tower) never expand; tapping them opens a list. */
  clusterRadius: 52,
  clusterMaxZoom: 17,

  /** A tap within this distance of a sample building's point selects it. */
  buildingMatchMetres: 60,
} as const;
