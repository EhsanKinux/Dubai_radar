import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  Map as MapLibreMap,
  SourceSpecification,
} from "maplibre-gl";

import { FEW_RECORDS, type PriceScale } from "@/entities/catalogue/lib/price-scale";
import type { ListingPurpose } from "@/entities/listings/types";

import { mapConfig } from "../config/map-config";
import type { AmenityCategory, MapMode, ViewTarget } from "../types";
import { BUILDINGS_LAYER } from "./basemap-style";
import { withAlpha, type MapPalette } from "./map-palette";
import { tileUrl } from "./tile-url";

/**
 * The app's own layers on top of the basemap. Communities, buildings, places
 * and homes are vector tiles from the backend (BE-034, ADR-025), so choosing
 * another mode or view only restyles what is loaded. The rest are small
 * GeoJSON sources about what is selected or lit.
 */
export const SOURCES = {
  market: "market",
  places: "places",
  homes: "homes",
  /** Shapes of the buildings with a price or the chosen view. */
  litBuildings: "lit-buildings",
  selectedBuilding: "selected-building",
  selectedHome: "selected-home",
  /** Listed floors of the selected building (ADR-014). */
  floorBands: "floor-bands",
  /** The listed apartments of the selected building, on their facades. */
  units: "units",
} as const;

/** Layers inside the `market` tiles (backend BE-034). */
export const MARKET = {
  communities: "communities",
  communityPoints: "community-points",
  buildings: "buildings",
  footprints: "footprints",
} as const;

export const LAYERS = {
  communitiesFill: "communities-fill",
  communitiesLine: "communities-line",
  communityDots: "community-dots",
  communitiesLabel: "communities-label",
  density: "homes-density",
  litBuildings: "lit-buildings",
  buildingDots: "building-dots",
  buildingPrice: "building-price",
  selectedBuilding: "selected-building",
  amenities: "amenities",
  clusters: "home-groups",
  clusterCount: "home-group-count",
  points: "homes",
  pointPrice: "home-price",
  selectedHome: "selected-home",
  floorBands: "floor-bands",
  /** Custom WebGL layer (view-cone-layer.ts), not a style layer from a source. */
  viewCones: "view-cones",
  units: "units",
} as const;

/** Layers a tap can land on, top first. */
export const INTERACTIVE_LAYERS = [LAYERS.units, LAYERS.clusters, LAYERS.points, LAYERS.buildingDots] as const;

export const amenityImageId = (category: AmenityCategory) => `amenity-${category}`;

/** In the tiles, a view is 2 when it is clear and 1 when we are not sure. */
export const CLEAR_VIEW = 2;

/** "AED 2.4M" / "AED 165K", as a style expression so the GPU formats it. */
const shortPrice: ExpressionSpecification = [
  "case",
  [">=", ["get", "price"], 1_000_000],
  ["concat", ["number-format", ["/", ["get", "price"], 1_000_000], { "max-fraction-digits": 1 }], "M"],
  ["concat", ["number-format", ["/", ["get", "price"], 1000], { "max-fraction-digits": 0 }], "K"],
];

/** Pale green for low, through blue, to navy for high: the legend's ramp. */
function priceColor(value: ExpressionSpecification, { low, high }: PriceScale, palette: MapPalette): ExpressionSpecification {
  return [
    "interpolate", ["linear"], value,
    low, palette.priceLow,
    (low + high) / 2, palette.priceMid,
    high, palette.priceHigh,
  ];
}

function viewColor(value: ExpressionSpecification, palette: MapPalette): ExpressionSpecification {
  return ["case", ["==", value, CLEAR_VIEW], palette.viewClear, palette.viewUnsure];
}

const geojson = (): SourceSpecification => ({
  type: "geojson",
  data: { type: "FeatureCollection", features: [] },
});

const vector = (set: "market" | "places" | "homes", minzoom: number, maxzoom: number): SourceSpecification => ({
  type: "vector",
  tiles: [tileUrl(set)],
  minzoom,
  maxzoom,
  // Nothing outside Dubai: the map does not even ask.
  bounds: mapConfig.maxBounds,
});

function overlaySources(): Record<string, SourceSpecification> {
  return {
    [SOURCES.market]: vector("market", 8, 14),
    [SOURCES.places]: vector("places", 12, 14),
    [SOURCES.homes]: vector("homes", 8, 17),
    [SOURCES.litBuildings]: geojson(),
    [SOURCES.selectedBuilding]: geojson(),
    [SOURCES.selectedHome]: geojson(),
    [SOURCES.floorBands]: geojson(),
    [SOURCES.units]: geojson(),
  };
}

/** Layers drawn under the 3D buildings (they lie on the ground). */
function groundLayers(palette: MapPalette): LayerSpecification[] {
  return [
    {
      id: LAYERS.communitiesFill,
      type: "fill",
      source: SOURCES.market,
      "source-layer": MARKET.communities,
    },
    {
      id: LAYERS.communitiesLine,
      type: "line",
      source: SOURCES.market,
      "source-layer": MARKET.communities,
      paint: { "line-color": palette.highlight, "line-opacity": 0.85, "line-dasharray": [2, 2] },
    },
    {
      id: LAYERS.density,
      type: "heatmap",
      source: SOURCES.homes,
      "source-layer": "homes",
      layout: { visibility: "none" },
      paint: {
        "heatmap-weight": ["get", "homes"],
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

/** A building's lit shape, or the selected one: a skin over the plain building. */
function skin(id: string, source: string, color: string): LayerSpecification {
  return {
    id,
    type: "fill-extrusion",
    source,
    paint: {
      "fill-extrusion-color": color,
      "fill-extrusion-height": ["get", "height"],
      "fill-extrusion-base": ["get", "base"],
      "fill-extrusion-opacity": 1,
    },
  };
}

/** Layers drawn over the 3D buildings. */
function topLayers(palette: MapPalette): LayerSpecification[] {
  return [
    ...buildingFocusLayers(palette),
    skin(LAYERS.litBuildings, SOURCES.litBuildings, palette.viewClear),
    // Lighter than a floor band, which stays readable on it.
    skin(LAYERS.selectedBuilding, SOURCES.selectedBuilding, palette.highlight),
    {
      id: LAYERS.communityDots,
      type: "circle",
      source: SOURCES.market,
      "source-layer": MARKET.communityPoints,
      maxzoom: 15,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 5, 14, 11],
        "circle-stroke-color": palette.background,
        "circle-stroke-width": 2,
      },
    },
    {
      id: LAYERS.communitiesLabel,
      type: "symbol",
      source: SOURCES.market,
      "source-layer": MARKET.communityPoints,
      maxzoom: 15,
      layout: {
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
      source: SOURCES.places,
      "source-layer": "places",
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
      id: LAYERS.buildingDots,
      type: "circle",
      source: SOURCES.market,
      "source-layer": MARKET.buildings,
      layout: { visibility: "none" },
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 2.5, 13, 5, 16, 7],
        "circle-stroke-color": palette.background,
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 9, 0.5, 13, 1.5],
      },
    },
    {
      id: LAYERS.buildingPrice,
      type: "symbol",
      source: SOURCES.market,
      "source-layer": MARKET.buildings,
      minzoom: 14,
      layout: {
        visibility: "none",
        "text-font": mapConfig.fonts.bold,
        "text-size": 12,
        "text-offset": [0, -0.9],
        "text-anchor": "bottom",
      },
      paint: {
        "text-color": palette.labelStrong,
        "text-halo-color": palette.halo,
        "text-halo-width": 1.5,
      },
    },
    {
      id: LAYERS.clusters,
      type: "circle",
      source: SOURCES.homes,
      "source-layer": "homes",
      filter: [">", ["get", "homes"], 1],
      paint: {
        "circle-color": palette.accent,
        "circle-radius": ["step", ["get", "homes"], 14, 10, 18, 50, 23, 150, 28],
        "circle-stroke-color": palette.background,
        "circle-stroke-width": 2,
        "circle-stroke-opacity": 0.9,
      },
    },
    {
      id: LAYERS.clusterCount,
      type: "symbol",
      source: SOURCES.homes,
      "source-layer": "homes",
      filter: [">", ["get", "homes"], 1],
      layout: {
        "text-field": ["number-format", ["get", "homes"], {}],
        "text-font": mapConfig.fonts.bold,
        "text-size": 12,
        "text-allow-overlap": true,
      },
      paint: { "text-color": palette.accentForeground },
    },
    {
      id: LAYERS.points,
      type: "circle",
      source: SOURCES.homes,
      "source-layer": "homes",
      filter: ["==", ["get", "homes"], 1],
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
      source: SOURCES.homes,
      "source-layer": "homes",
      filter: ["==", ["get", "homes"], 1],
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
  mode: MapMode;
  /** Which prices the price mode shows. */
  purpose: ListingPurpose;
  /** Ends of the price colours; `null` when no prices are recorded. */
  scale: PriceScale | null;
  /** What the views mode lights up. */
  view: ViewTarget | null;
  buildings3d: boolean;
  communities: boolean;
  amenities: readonly AmenityCategory[];
  /** The community the filters pick. */
  areaId?: string;
}

/** The building attribute a mode lights up, if any. */
export function litAttribute({ mode, purpose, scale, view }: LayerState): string | null {
  if (mode === "price" && scale) return purpose;
  return mode === "views" ? view : null;
}

/** Shows, hides and colours layers for the current choices. */
export function applyLayerState(map: MapLibreMap, state: LayerState, palette: MapPalette): void {
  const show = (layer: string, on: boolean) =>
    map.setLayoutProperty(layer, "visibility", on ? "visible" : "none");
  const { purpose, scale } = state;
  const lit = litAttribute(state);
  const prices = state.mode === "price" && scale !== null;
  const homes = state.mode === "homes";

  for (const layer of [LAYERS.clusters, LAYERS.clusterCount, LAYERS.points, LAYERS.pointPrice]) show(layer, homes);
  show(LAYERS.density, state.mode === "density");
  show(BUILDINGS_LAYER, state.buildings3d);
  show(LAYERS.selectedBuilding, state.buildings3d);
  show(LAYERS.litBuildings, state.buildings3d);

  const few: ExpressionSpecification = ["<", ["get", `${purpose}_count`], FEW_RECORDS];
  const active: ExpressionSpecification = ["==", ["get", "id"], state.areaId ?? ""];
  const priced: FilterSpecification = ["has", purpose];
  const price: ExpressionSpecification = ["get", purpose];

  show(LAYERS.communitiesFill, state.communities || prices);
  show(LAYERS.communitiesLine, state.communities);
  show(LAYERS.communitiesLabel, state.communities || prices);
  show(LAYERS.communityDots, prices);
  map.setPaintProperty(LAYERS.communitiesLine, "line-width", ["case", active, 2, 1]);
  map.setFilter(LAYERS.communitiesFill, prices ? priced : null);
  map.setPaintProperty(LAYERS.communitiesFill, "fill-color", prices ? priceColor(price, scale, palette) : palette.highlight);
  map.setPaintProperty(
    LAYERS.communitiesFill,
    "fill-opacity",
    prices
      ? // Fades as the buildings take over.
        ["interpolate", ["linear"], ["zoom"], 12.5, ["case", few, 0.28, 0.58], 15, ["case", few, 0.08, 0.16]]
      : ["case", active, 0.14, 0.05],
  );
  // Without prices, only communities with an outline: a name needs something to name.
  map.setFilter(LAYERS.communitiesLabel, prices ? priced : ["==", ["get", "outlined"], true]);
  map.setLayoutProperty(
    LAYERS.communitiesLabel,
    "text-field",
    prices ? ["concat", ["get", "name"], "\n", ["number-format", price, {}]] : ["get", "name"],
  );
  // Where names collide, the one with more records behind it stays.
  map.setLayoutProperty(
    LAYERS.communitiesLabel,
    "symbol-sort-key",
    prices ? ["-", 0, ["get", `${purpose}_count`]] : ["case", active, 0, 1],
  );
  // Below its dot, or in the middle of its outline.
  const dotted: ExpressionSpecification = ["all", prices, ["!", ["get", "outlined"]]];
  map.setLayoutProperty(LAYERS.communitiesLabel, "text-anchor", ["case", dotted, "top", "center"]);
  map.setLayoutProperty(LAYERS.communitiesLabel, "text-offset", ["case", dotted, ["literal", [0, 0.9]], ["literal", [0, 0]]]);
  if (prices) {
    map.setFilter(LAYERS.communityDots, ["all", ["has", purpose], ["!", ["get", "outlined"]]]);
    map.setPaintProperty(LAYERS.communityDots, "circle-color", priceColor(price, scale, palette));
    map.setPaintProperty(LAYERS.communityDots, "circle-opacity", ["case", few, 0.45, 0.95]);
  }

  show(LAYERS.buildingDots, lit !== null);
  show(LAYERS.buildingPrice, prices);
  if (lit !== null) {
    const value: ExpressionSpecification = ["get", lit];
    const color = prices ? priceColor(value, scale, palette) : viewColor(value, palette);
    map.setFilter(LAYERS.buildingDots, ["has", lit]);
    // Community prices first; a building's own once its community fills the screen.
    map.setLayerZoomRange(LAYERS.buildingDots, prices ? 12.5 : 0, 24);
    map.setPaintProperty(LAYERS.buildingDots, "circle-color", color);
    // The lit building itself replaces its dot, where buildings are drawn.
    const fade: ExpressionSpecification = ["interpolate", ["linear"], ["zoom"], 14.4, 1, 15, 0];
    map.setPaintProperty(LAYERS.buildingDots, "circle-opacity", state.buildings3d ? fade : 1);
    map.setPaintProperty(LAYERS.buildingDots, "circle-stroke-opacity", state.buildings3d ? fade : 1);
    map.setPaintProperty(
      LAYERS.litBuildings,
      "fill-extrusion-color",
      prices ? priceColor(["get", "value"], scale, palette) : viewColor(["get", "value"], palette),
    );
  }
  if (prices) {
    map.setFilter(LAYERS.buildingPrice, priced);
    map.setLayoutProperty(LAYERS.buildingPrice, "text-field", ["number-format", price, {}]);
    map.setLayoutProperty(LAYERS.buildingPrice, "symbol-sort-key", ["-", 0, ["get", `${purpose}_count`]]);
  }

  show(LAYERS.amenities, state.amenities.length > 0);
  map.setFilter(LAYERS.amenities, ["in", ["get", "category"], ["literal", [...state.amenities]]]);
}
