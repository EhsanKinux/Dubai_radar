import type { BBox } from "@/shared/lib/geo";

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
  /** Nearly level with the ground, so the skyline stands against the sky. */
  maxPitch: 82,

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

  /** All of the city from above: where prices and views compare best. */
  cityCamera: { center: [55.235, 25.12], zoom: 10.4, bearing: 0, pitch: 0 } satisfies MapCamera,

  /** Zoom at which buildings rise as 3D extrusions. */
  buildingsMinZoom: 14,
} as const;
