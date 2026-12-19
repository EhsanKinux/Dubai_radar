import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  Map as MapLibreMap,
} from "maplibre-gl";

import { mapConfig } from "../config/map-config";
import type { AmenityCategory, ListingMode } from "../types";
import { BUILDINGS_LAYER } from "./basemap-style";
import { emptyFeatureCollection } from "./listing-features";
import { withAlpha, type MapPalette } from "./map-palette";

/**
 * The app's own layers on top of the basemap. All of them read GeoJSON
 * sources the explorer fills; their colours, like the basemap's, are a
 * function of the palette.
 *
 * Homes are drawn by the GPU from one clustered source: no DOM markers, so
 * the layer stays smooth with thousands of points (docs/DECISIONS.md, ADR-011).
 */
export const SOURCES = {
  communities: "communities",
  listings: "listings",
  /** Same homes, unclustered: the density heatmap needs every point. */
  listingsHeat: "listings-heat",
  priceGrid: "price-grid",
  amenities: "amenities",
  selectedBuilding: "selected-building",
  selectedHome: "selected-home",
  /** Listed floors of the selected building (ADR-014). */
  floorBands: "floor-bands",
  /** The listed apartments of the selected building, on their facades. */
  units: "units",
} as const;

export const LAYERS = {
  communitiesFill: "communities-fill",
  communitiesLine: "communities-line",
  communitiesLabel: "communities-label",
  priceGrid: "price-grid",
  density: "listings-density",
  selectedBuilding: "selected-building",
  amenities: "amenities",
  clusters: "listing-clusters",
  clusterCount: "listing-cluster-count",
  points: "listing-points",
  pointPrice: "listing-price",
  selectedHome: "selected-home",
  floorBands: "floor-bands",
  /** Custom WebGL layer (view-cone-layer.ts), not a style layer from a source. */
  viewCones: "view-cones",
  units: "units",
} as const;

/** Layers a tap can land on, top first. */
export const INTERACTIVE_LAYERS = [
  LAYERS.units,
  LAYERS.clusters,
  LAYERS.points,
  LAYERS.amenities,
  BUILDINGS_LAYER,
] as const;

export const amenityImageId = (category: AmenityCategory) => `amenity-${category}`;

/**
 * Price per square foot that maps to the bottom and top of the colour ramp,
 * per purpose. AED to buy; AED a year to rent.
 */
export const priceRange = {
  buy: [1000, 4000],
  rent: [60, 220],
} as const;

/** "AED 2.4M" / "AED 165K", as a style expression so the GPU formats it. */
const shortPrice: ExpressionSpecification = [
  "case",
  [">=", ["get", "price"], 1_000_000],
  ["concat", ["number-format", ["/", ["get", "price"], 1_000_000], { "max-fraction-digits": 1 }], "M"],
  ["concat", ["number-format", ["/", ["get", "price"], 1000], { "max-fraction-digits": 0 }], "K"],
];

function geojson(clustered = false): GeoJSONSourceSpecification {
  return clustered
    ? {
        type: "geojson",
        data: emptyFeatureCollection,
        cluster: true,
        clusterRadius: mapConfig.clusterRadius,
        clusterMaxZoom: mapConfig.clusterMaxZoom,
      }
    : { type: "geojson", data: emptyFeatureCollection };
}

export function overlaySources(): Record<string, GeoJSONSourceSpecification> {
  return {
    [SOURCES.communities]: geojson(),
    [SOURCES.listings]: geojson(true),
    [SOURCES.listingsHeat]: geojson(),
    [SOURCES.priceGrid]: geojson(),
    [SOURCES.amenities]: geojson(),
    [SOURCES.selectedBuilding]: geojson(),
    [SOURCES.selectedHome]: geojson(),
    [SOURCES.floorBands]: geojson(),
    [SOURCES.units]: geojson(),
  };
}

/** Layers drawn under the 3D buildings (they lie on the ground). */
export function groundLayers(palette: MapPalette): LayerSpecification[] {
  return [
    {
      id: LAYERS.communitiesFill,
      type: "fill",
      source: SOURCES.communities,
      paint: {
        "fill-color": palette.highlight,
        "fill-opacity": ["case", ["boolean", ["get", "active"], false], 0.14, 0.05],
      },
    },
    {
      id: LAYERS.communitiesLine,
      type: "line",
      source: SOURCES.communities,
      paint: {
        "line-color": palette.highlight,
        "line-opacity": 0.85,
        "line-width": ["case", ["boolean", ["get", "active"], false], 2, 1],
        "line-dasharray": [2, 2],
      },
    },
    {
      id: LAYERS.priceGrid,
      type: "fill",
      source: SOURCES.priceGrid,
      layout: { visibility: "none" },
      paint: {
        "fill-color": [
          "interpolate", ["linear"], ["get", "level"],
          0, palette.signal,
          0.5, palette.accent,
          1, palette.accentStrong,
        ],
        "fill-opacity": 0.55,
        "fill-outline-color": palette.background,
      },
    },
    {
      id: LAYERS.density,
      type: "heatmap",
      source: SOURCES.listingsHeat,
      layout: { visibility: "none" },
      paint: {
        "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 9, 14, 13, 28, 16, 44],
        "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 15, 1.6],
        "heatmap-opacity": 0.85,
        "heatmap-color": [
          "interpolate", ["linear"], ["heatmap-density"],
          0, withAlpha(palette.signal, 0),
          0.12, withAlpha(palette.signal, 0.45),
          0.4, palette.signal,
          0.75, palette.accent,
          1, palette.accentStrong,
        ],
      },
    },
  ];
}

/**
 * The selected building's apartments. Everything floats at its floor's
 * height as a thin extrusion: fill-extrusion is the one MapLibre layer that
 * can draw above the ground, and it sorts correctly against the buildings.
 */
function buildingFocusLayers(palette: MapPalette): LayerSpecification[] {
  return [
    {
      id: LAYERS.floorBands,
      type: "fill-extrusion",
      source: SOURCES.floorBands,
      paint: {
        "fill-extrusion-color": palette.accent,
        "fill-extrusion-base": ["get", "base"],
        "fill-extrusion-height": ["get", "top"],
        "fill-extrusion-opacity": 0.9,
      },
    },
    {
      id: LAYERS.units,
      type: "fill-extrusion",
      source: SOURCES.units,
      paint: {
        "fill-extrusion-color": [
          "case", ["boolean", ["get", "focused"], false], palette.accentStrong, palette.signal,
        ],
        "fill-extrusion-base": ["get", "base"],
        "fill-extrusion-height": ["get", "top"],
        "fill-extrusion-opacity": 1,
      },
    },
  ];
}

/** Layers drawn over the 3D buildings. */
export function topLayers(palette: MapPalette): LayerSpecification[] {
  return [
    ...buildingFocusLayers(palette),
    {
      id: LAYERS.selectedBuilding,
      type: "fill-extrusion",
      source: SOURCES.selectedBuilding,
      paint: {
        "fill-extrusion-color": palette.accent,
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-base": ["get", "base"],
        "fill-extrusion-opacity": 0.95,
      },
    },
    {
      id: LAYERS.communitiesLabel,
      type: "symbol",
      source: SOURCES.communities,
      maxzoom: 15,
      layout: {
        "text-field": ["get", "name"],
        "text-font": mapConfig.fonts.bold,
        "text-size": 13,
        "text-max-width": 7,
      },
      paint: {
        "text-color": palette.highlight,
        "text-halo-color": palette.halo,
        "text-halo-width": 1.5,
      },
    },
    {
      id: LAYERS.amenities,
      type: "symbol",
      source: SOURCES.amenities,
      minzoom: 12,
      layout: {
        "icon-image": ["concat", "amenity-", ["get", "category"]],
        "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.7, 16, 1],
        "icon-allow-overlap": true,
        "text-field": ["step", ["zoom"], "", 15, ["get", "name"]],
        "text-font": mapConfig.fonts.regular,
        "text-size": 11,
        "text-offset": [0, 1.4],
        "text-anchor": "top",
        "text-optional": true,
      },
      paint: {
        "text-color": palette.labelStrong,
        "text-halo-color": palette.halo,
        "text-halo-width": 1.2,
      },
    },
    {
      id: LAYERS.clusters,
      type: "circle",
      source: SOURCES.listings,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": palette.accent,
        "circle-radius": ["step", ["get", "point_count"], 14, 10, 18, 50, 23, 150, 28],
        "circle-stroke-color": palette.background,
        "circle-stroke-width": 2,
        "circle-stroke-opacity": 0.9,
      },
    },
    {
      id: LAYERS.clusterCount,
      type: "symbol",
      source: SOURCES.listings,
      filter: ["has", "point_count"],
      layout: {
        "text-field": ["get", "point_count_abbreviated"],
        "text-font": mapConfig.fonts.bold,
        "text-size": 12,
        "text-allow-overlap": true,
      },
      paint: { "text-color": palette.accentForeground },
    },
    {
      id: LAYERS.points,
      type: "circle",
      source: SOURCES.listings,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-color": palette.accent,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 4, 16, 7],
        "circle-stroke-color": palette.background,
        "circle-stroke-width": 2,
      },
    },
    {
      id: LAYERS.pointPrice,
      type: "symbol",
      source: SOURCES.listings,
      filter: ["!", ["has", "point_count"]],
      minzoom: 14,
      layout: {
        "text-field": shortPrice,
        "text-font": mapConfig.fonts.bold,
        "text-size": 11,
        "text-offset": [0, -1.3],
        "text-anchor": "bottom",
      },
      paint: {
        "text-color": palette.labelStrong,
        "text-halo-color": palette.halo,
        "text-halo-width": 1.5,
      },
    },
    {
      id: LAYERS.selectedHome,
      type: "circle",
      source: SOURCES.selectedHome,
      paint: {
        "circle-radius": 16,
        "circle-color": "rgba(0,0,0,0)",
        "circle-stroke-color": palette.accent,
        "circle-stroke-width": 3,
      },
    },
  ];
}

/** Adds the overlay sources and layers to a map that has the basemap. */
export function addOverlays(map: MapLibreMap, palette: MapPalette): void {
  for (const [id, source] of Object.entries(overlaySources())) {
    if (!map.getSource(id)) map.addSource(id, source);
  }
  for (const layer of groundLayers(palette)) map.addLayer(layer, BUILDINGS_LAYER);
  for (const layer of topLayers(palette)) map.addLayer(layer);
}

export interface LayerState {
  mode: ListingMode;
  buildings3d: boolean;
  communities: boolean;
  amenities: readonly AmenityCategory[];
}

const visible = (on: boolean) => (on ? "visible" : "none");

/** Shows and hides layers for the current toggles. */
export function applyLayerState(map: MapLibreMap, state: LayerState): void {
  const set = (layer: string, on: boolean) => {
    if (map.getLayer(layer)) map.setLayoutProperty(layer, "visibility", visible(on));
  };
  const homes = state.mode === "homes";

  set(LAYERS.clusters, homes);
  set(LAYERS.clusterCount, homes);
  set(LAYERS.points, homes);
  set(LAYERS.pointPrice, homes);
  set(LAYERS.density, state.mode === "density");
  set(LAYERS.priceGrid, state.mode === "price");

  set(BUILDINGS_LAYER, state.buildings3d);
  set(LAYERS.selectedBuilding, state.buildings3d);

  set(LAYERS.communitiesFill, state.communities);
  set(LAYERS.communitiesLine, state.communities);
  set(LAYERS.communitiesLabel, state.communities);

  set(LAYERS.amenities, state.amenities.length > 0);
  if (map.getLayer(LAYERS.amenities)) {
    map.setFilter(LAYERS.amenities, [
      "in",
      ["get", "category"],
      ["literal", [...state.amenities]],
    ]);
  }
}
