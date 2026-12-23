import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

import { imagery } from "../config/imagery";
import { mapConfig } from "../config/map-config";
import type { MapPalette } from "./map-palette";

/**
 * Satellite imagery with a light "hybrid" overlay from the OpenMapTiles
 * vector tiles: the main roads, 3D buildings and place names (ADR-013). The
 * imagery carries the real geography; the vector layers stay thin so homes
 * and selections still read first.
 */
export const BASEMAP_SOURCE = "openmaptiles";
/** Buildings grow out of the ground over this much zoom. */
const BUILDINGS_RISE = 0.6;
/** How much of its height a building shows at a zoom: 0 to 1. */
export const buildingGrowth = (zoom: number) =>
  Math.min(1, Math.max(0, (zoom - mapConfig.buildingsMinZoom) / BUILDINGS_RISE));
export const IMAGERY_SOURCE = "satellite";

/** Id of the 3D buildings layer; tapping it selects a building. */
export const BUILDINGS_LAYER = "buildings-3d";

const { fonts } = mapConfig;

/** Text over photos: light letters on a dark halo stay legible on any ground. */
function labelPaint(palette: MapPalette) {
  return {
    "text-color": palette.label,
    "text-halo-color": palette.halo,
    "text-halo-width": 1.4,
    "text-halo-blur": 0.5,
  };
}

export function basemapLayers(palette: MapPalette): LayerSpecification[] {
  return [
    // Shown only while imagery loads, or where it has no coverage.
    { id: "background", type: "background", paint: { "background-color": palette.land } },
    {
      id: "satellite",
      type: "raster",
      source: IMAGERY_SOURCE,
      paint: { "raster-fade-duration": 200, "raster-saturation": -0.08 },
    },
    {
      id: "road-major",
      type: "line",
      source: BASEMAP_SOURCE,
      "source-layer": "transportation",
      minzoom: 11,
      filter: ["in", ["get", "class"], ["literal", ["primary", "secondary", "trunk"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": palette.road,
        "line-opacity": 0.45,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11, 0.5, 18, 6],
      },
    },
    {
      id: "road-motorway",
      type: "line",
      source: BASEMAP_SOURCE,
      "source-layer": "transportation",
      minzoom: 8,
      filter: ["==", ["get", "class"], "motorway"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": palette.roadMajor,
        "line-opacity": 0.75,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 0.8, 18, 8],
      },
    },
    {
      id: BUILDINGS_LAYER,
      type: "fill-extrusion",
      source: BASEMAP_SOURCE,
      "source-layer": "building",
      minzoom: mapConfig.buildingsMinZoom,
      filter: ["!=", ["get", "hide_3d"], true],
      paint: {
        "fill-extrusion-color": palette.building,
        "fill-extrusion-height": [
          "interpolate", ["linear"], ["zoom"],
          mapConfig.buildingsMinZoom, 0,
          mapConfig.buildingsMinZoom + BUILDINGS_RISE, ["get", "render_height"],
        ],
        "fill-extrusion-base": ["get", "render_min_height"],
        // Solid: towers hide what is behind them, so depth reads (ADR-024).
        "fill-extrusion-opacity": 1,
        "fill-extrusion-vertical-gradient": true,
      },
    },
    {
      id: "water-name",
      type: "symbol",
      source: BASEMAP_SOURCE,
      "source-layer": "water_name",
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": fonts.regular,
        "text-size": 12,
        "text-letter-spacing": 0.05,
      },
      paint: labelPaint(palette),
    },
    {
      id: "road-name",
      type: "symbol",
      source: BASEMAP_SOURCE,
      "source-layer": "transportation_name",
      minzoom: 13,
      filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]],
      layout: {
        "symbol-placement": "line",
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": fonts.regular,
        "text-size": 11,
      },
      paint: labelPaint(palette),
    },
    {
      id: "place-name",
      type: "symbol",
      source: BASEMAP_SOURCE,
      "source-layer": "place",
      filter: ["in", ["get", "class"], ["literal", ["city", "town", "suburb", "neighbourhood"]]],
      layout: {
        "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
        "text-font": fonts.regular,
        "text-size": ["match", ["get", "class"], "city", 15, "town", 13, 12],
        "text-max-width": 8,
      },
      paint: labelPaint(palette),
    },
  ];
}

export function basemapStyle(palette: MapPalette): StyleSpecification {
  return {
    version: 8,
    glyphs: mapConfig.glyphsUrl,
    // Afternoon sun from the south-west, fixed to the city: walls keep their
    // light and shade while the camera turns (ADR-024).
    light: { anchor: "map", position: [1.4, 225, 40], color: palette.sun, intensity: 0.42 },
    sky: {
      "sky-color": palette.sky,
      "horizon-color": palette.haze,
      "fog-color": palette.haze,
      "sky-horizon-blend": 0.7,
      "horizon-fog-blend": 0.6,
      "fog-ground-blend": 0.85,
    },
    sources: {
      [IMAGERY_SOURCE]: {
        type: "raster",
        tiles: [imagery.tileUrl],
        tileSize: imagery.tileSize,
        maxzoom: imagery.maxZoom,
        attribution: imagery.attributionHtml,
      },
      [BASEMAP_SOURCE]: {
        type: "vector",
        url: mapConfig.tileJsonUrl,
        attribution: mapConfig.attribution,
      },
    },
    layers: basemapLayers(palette),
  };
}
