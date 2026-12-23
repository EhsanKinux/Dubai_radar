"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type MapSourceDataEvent,
  type VectorSourceSpecification,
  type VectorTileSource,
  type MapGeoJSONFeature,
  type MapMouseEvent,
} from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import type { SearchFilters } from "@/entities/listings/types";
import { vendor } from "@/shared/config/vendor";
import { messages } from "@/shared/i18n";
import type { BBox, LngLat, Ring } from "@/shared/lib/geo";

import { mapConfig } from "../config/map-config";
import { AMENITY_ICON_PIXEL_RATIO, drawAmenityIcon } from "../lib/amenity-icons";
import { BASEMAP_SOURCE, BUILDINGS_LAYER, basemapStyle, buildingGrowth } from "../lib/basemap-style";
import { litShapes, signatureOf } from "../lib/lit-buildings";
import { shapesOf, type BuildingFocusGeoJSON } from "../lib/map-data";
import {
  INTERACTIVE_LAYERS,
  LAYERS,
  SOURCES,
  addOverlays,
  amenityImageId,
  applyLayerState,
  litAttribute,
  type LayerState,
} from "../lib/map-layers";
import { readMapPalette, type MapPalette } from "../lib/map-palette";
import { pointInside, tappedBuilding } from "../lib/pick-building";
import { tileUrl } from "../lib/tile-url";
import { createViewConeLayer, type ViewConeLayer } from "../lib/view-cone-layer";
import { amenityCategories, type MapCamera } from "../types";

export interface MapCanvasHandle {
  /**
   * Flies to a camera. With `aboveSheet`, the target lands in the upper part
   * of the screen so the bottom sheet that opens with it doesn't cover it.
   */
  flyTo(camera: Partial<MapCamera> & { center: LngLat }, options?: { aboveSheet?: boolean }): void;
  fitBBox(bbox: BBox): void;
  getCamera(): MapCamera | null;
}

export interface MapCanvasProps {
  /** Imperative camera controls for the parent. Not `ref`: it passes through `next/dynamic`. */
  handle?: Ref<MapCanvasHandle>;
  initialCamera: MapCamera;
  /** Which homes the tiles show. */
  filters: SearchFilters;
  layers: LayerState;
  selectedHomeLocation: LngLat | null;
  selectedBuildingId?: string;
  selectedBuildingLocation: LngLat | null;
  /** Its recorded outline and what was tapped: a building can be several shapes. */
  selectedBuildingOutlines: Ring[];
  /** Floors, apartments and view cones of the selected building (ADR-014). */
  buildingFocus: BuildingFocusGeoJSON;
  onCameraChange: (camera: MapCamera, bounds: BBox) => void;
  onHomeSelect: (id: string, location: LngLat) => void;
  /** Homes that stay together at every zoom (one tower), or a cluster opened as a list. */
  onHomesSelect: (ids: string[], location: LngLat, buildingId?: string) => void;
  /** The dot of a building we know was tapped. */
  onBuildingSelect: (buildingId: string) => void;
  /** A drawn building was tapped; which one it is has to be looked up. */
  onBuildingTap: (location: LngLat, footprint: Ring, heightMetres: number) => void;
  onBackgroundTap: () => void;
  /** An apartment marker on the selected building was tapped. */
  onUnitSelect: (propertyId: string) => void;
  /** The map, its sources and its layers exist; camera calls now take effect. */
  onReady?: () => void;
  /** Whether the last of our own tiles could be loaded. */
  onTiles: (ok: boolean) => void;
}

const emptyFeatureCollection: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
/** Homes further apart than one group: this much closer usually parts them. */
const ZOOM_INTO_GROUP = 2;
const ownTiles: readonly string[] = [SOURCES.market, SOURCES.places, SOURCES.homes];

let workerConfigured = false;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function cameraOf(map: MapLibreMap): MapCamera {
  const center = map.getCenter();
  return {
    center: [center.lng, center.lat],
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
  };
}

function boundsOf(map: MapLibreMap): BBox {
  const bounds = map.getBounds();
  return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()];
}

function addAmenityImages(map: MapLibreMap, palette: MapPalette) {
  for (const category of amenityCategories) {
    const id = amenityImageId(category);
    const image = drawAmenityIcon(category, palette);
    if (map.hasImage(id)) map.updateImage(id, image);
    else map.addImage(id, image, { pixelRatio: AMENITY_ICON_PIXEL_RATIO });
  }
}

function setSourceData(map: MapLibreMap, id: string, data: GeoJSON.GeoJSON) {
  void map.getSource<GeoJSONSource>(id)?.setData(data);
}

/** The buildings drawn in 3D around the view. */
function buildingShapes(map: MapLibreMap) {
  return map.querySourceFeatures(BASEMAP_SOURCE, {
    sourceLayer: "building",
    filter: ["!=", ["get", "hide_3d"], true],
  });
}

/**
 * The MapLibre map. A thin, imperative bridge: React owns the data and the
 * toggles and passes them in as props; this component pushes them into map
 * sources and layers, and reports taps and camera moves back up. It never
 * renders a DOM element per home.
 *
 * Load it with `next/dynamic` and `ssr: false`: MapLibre needs a browser.
 */
export function MapCanvas({
  handle,
  initialCamera,
  filters,
  layers,
  selectedHomeLocation,
  selectedBuildingId,
  selectedBuildingLocation,
  selectedBuildingOutlines,
  buildingFocus,
  onCameraChange,
  onHomeSelect,
  onHomesSelect,
  onBuildingSelect,
  onBuildingTap,
  onBackgroundTap,
  onUnitSelect,
  onReady,
  onTiles,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const conesRef = useRef<ViewConeLayer | null>(null);
  const paletteRef = useRef<MapPalette | null>(null);
  const [ready, setReady] = useState(false);

  // Callbacks change every render; the map's listeners read the latest ones.
  const handlers = useRef({
    onCameraChange, onHomeSelect, onHomesSelect, onBuildingSelect, onBuildingTap, onBackgroundTap, onUnitSelect,
    onReady, onTiles,
  });
  useEffect(() => {
    handlers.current = {
      onCameraChange, onHomeSelect, onHomesSelect, onBuildingSelect, onBuildingTap, onBackgroundTap, onUnitSelect,
      onReady, onTiles,
    };
  });

  // Created once; later props are applied by the effects below.
  const initial = useRef({ initialCamera });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!workerConfigured) {
      setWorkerUrl(vendor.maplibreWorkerUrl);
      workerConfigured = true;
    }

    // Always light (ADR-013): the wrapper pins data-theme="light".
    const palette = readMapPalette(container);
    paletteRef.current = palette;
    const { center, zoom, bearing, pitch } = initial.current.initialCamera;
    const map = new MapLibreMap({
      container,
      style: basemapStyle(palette),
      center,
      zoom,
      bearing,
      pitch,
      maxPitch: mapConfig.maxPitch,
      minZoom: mapConfig.minZoom,
      maxZoom: mapConfig.maxZoom,
      maxBounds: mapConfig.maxBounds,
      attributionControl: { compact: true },
      // Two-finger tilt and rotate, as in native map apps.
      touchPitch: true,
    });
    mapRef.current = map;
    // Inspectable from the console while developing: window.__drMap.
    if (process.env.NODE_ENV === "development") {
      (window as { __drMap?: MapLibreMap }).__drMap = map;
    }
    // A compass that shows the tilt and resets to north; pinch handles zoom.
    map.addControl(new NavigationControl({ showZoom: false, visualizePitch: true }), "bottom-right");

    map.on("load", () => {
      addAmenityImages(map, palette);
      addOverlays(map, palette);
      // Cones draw through towers that stand in front of them (ADR-014).
      const cones = createViewConeLayer(LAYERS.viewCones, palette);
      map.addLayer(cones, LAYERS.selectedBuilding);
      conesRef.current = cones;
      setReady(true);
      handlers.current.onCameraChange(cameraOf(map), boundsOf(map));
      handlers.current.onReady?.();
    });

    map.on("error", (event) => {
      if (process.env.NODE_ENV === "development") console.warn(event.error);
      const source = (event as { sourceId?: string }).sourceId;
      if (source && ownTiles.includes(source)) handlers.current.onTiles(false);
    });
    map.on("sourcedata", (event: MapSourceDataEvent) => {
      if (event.tile && ownTiles.includes(event.sourceId)) handlers.current.onTiles(true);
    });

    map.on("moveend", () => handlers.current.onCameraChange(cameraOf(map), boundsOf(map)));

    map.on("click", (event: MapMouseEvent) => {
      // Buildings are picked by line of sight instead (pick-building.ts).
      const layerIds = INTERACTIVE_LAYERS.filter((id) => map.getLayer(id));
      const features = map.queryRenderedFeatures(event.point, { layers: layerIds });
      handleTap(map, features, event);
    });

    for (const layer of [...INTERACTIVE_LAYERS, BUILDINGS_LAYER]) {
      map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
      map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
    }

    // The Map tab keeps its DOM while hidden (React Activity); when it comes
    // back, or the layout changes, the canvas must be resized to its box.
    const resizeObserver = new ResizeObserver(() => {
      // Hidden (display: none) gives a zero box; resizing to it is pointless.
      if (container.clientWidth > 0 && container.clientHeight > 0) map.resize();
    });
    resizeObserver.observe(container);

    function handleTap(target: MapLibreMap, features: MapGeoJSONFeature[], event: MapMouseEvent) {
      const feature = features[0];
      if (!feature) {
        handleBuildingTap(target, event);
        return;
      }

      if (feature.layer.id === LAYERS.units) {
        handlers.current.onUnitSelect(String(feature.properties.id));
        return;
      }

      if (feature.layer.id === LAYERS.buildingDots) {
        // Closer in, the building itself is drawn: what the finger is on wins.
        if (buildingGrowth(target.getZoom()) > 0 && handleBuildingTap(target, event, true)) return;
        handlers.current.onBuildingSelect(String(feature.properties.id));
        return;
      }

      // Homes: one, or a group. Groups in one tower never split and carry
      // their homes; the others open by going closer (BE-034).
      const location = (feature.geometry as GeoJSON.Point).coordinates as LngLat;
      const ids = typeof feature.properties.ids === "string" ? feature.properties.ids.split(",") : [];
      if (ids.length === 0) {
        const zoom = Math.min(target.getZoom() + ZOOM_INTO_GROUP, mapConfig.maxZoom);
        target.easeTo({ center: location, zoom, duration: reducedMotion() ? 0 : 500 });
      } else if (ids.length === 1) handlers.current.onHomeSelect(ids[0], location);
      else {
        const { building } = feature.properties;
        handlers.current.onHomesSelect(ids, location, typeof building === "string" ? building : undefined);
      }
    }

    /** Selects the building under the finger; `false` when there is none. */
    function handleBuildingTap(target: MapLibreMap, event: MapMouseEvent, only = false): boolean {
      const { clientWidth, clientHeight } = target.getContainer();
      const growth = buildingGrowth(target.getZoom());
      const shown = growth > 0 && target.getLayoutProperty(BUILDINGS_LAYER, "visibility") !== "none";
      const building = shown
        ? tappedBuilding(buildingShapes(target), {
            x: event.point.x,
            y: event.point.y,
            width: clientWidth,
            height: clientHeight,
            fieldOfView: target.getVerticalFieldOfView(),
            camera: cameraOf(target),
            growth,
          })
        : null;
      if (!building) {
        if (!only) handlers.current.onBackgroundTap();
        return false;
      }
      // Where the building stands, not the ground seen behind a tall one.
      handlers.current.onBuildingTap(pointInside(building.outline), building.outline, building.heightMetres);
      return true;
    }

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      conesRef.current = null;
      setReady(false);
    };
  }, []);

  useImperativeHandle(handle, () => ({
    flyTo(camera, options) {
      const height = containerRef.current?.clientHeight ?? 0;
      mapRef.current?.flyTo({
        // Enough to clear the sheet, not so much that a tall tower leaves the top.
        offset: options?.aboveSheet ? [0, -height * 0.14] : [0, 0],
        center: camera.center,
        zoom: camera.zoom,
        bearing: camera.bearing,
        pitch: camera.pitch,
        duration: reducedMotion() ? 0 : 1600,
        essential: false,
      });
    },
    fitBBox([west, south, east, north]) {
      mapRef.current?.fitBounds(
        [
          [west, south],
          [east, north],
        ],
        { padding: 64, duration: reducedMotion() ? 0 : 1200 },
      );
    },
    getCamera() {
      return mapRef.current ? cameraOf(mapRef.current) : null;
    },
  }));

  useEffect(() => {
    const map = mapRef.current;
    const source = ready ? map?.getSource<VectorTileSource>(SOURCES.homes) : undefined;
    const tiles = tileUrl("homes", filters);
    if (!source) return;
    // What it was given, not `source.tiles`: MapLibre fills that in only once
    // the source has loaded, which can be after this runs.
    const { tiles: current } = source.serialize() as VectorSourceSpecification;
    if (current?.[0] !== tiles) source.setTiles([tiles]);
  }, [ready, filters]);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map && paletteRef.current) applyLayerState(map, layers, paletteRef.current);
  }, [ready, layers]);

  // Colours the buildings that have a price or the chosen view, as they are
  // drawn. Again whenever the map comes to rest: new shapes may have loaded.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const attribute = layers.buildings3d ? litAttribute(layers) : null;
    let drawn: string | undefined;
    const light = () => {
      const shown = attribute !== null && buildingGrowth(map.getZoom()) > 0;
      const lit = litShapes(map, shown ? buildingShapes(map) : [], attribute ?? "", selectedBuildingId);
      const signature = signatureOf(lit);
      if (signature === drawn) return;
      drawn = signature;
      setSourceData(map, SOURCES.litBuildings, lit);
    };
    light();
    map.on("idle", light);
    return () => {
      map.off("idle", light);
    };
  }, [ready, layers, selectedBuildingId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    setSourceData(map, SOURCES.floorBands, buildingFocus.floorBands);
    setSourceData(map, SOURCES.units, buildingFocus.units);
    conesRef.current?.setData(buildingFocus.viewCones);
  }, [ready, buildingFocus]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    setSourceData(
      map,
      SOURCES.selectedHome,
      selectedHomeLocation
        ? { type: "Feature", geometry: { type: "Point", coordinates: selectedHomeLocation }, properties: {} }
        : emptyFeatureCollection,
    );
  }, [ready, selectedHomeLocation]);

  // Lights up the selected building. Its shapes come from the vector tiles, so
  // this waits until those have loaded. Asked by place, not by what is drawn at
  // a point on screen: a tower in front must not light up instead.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;

    if (!selectedBuildingLocation) {
      setSourceData(map, SOURCES.selectedBuilding, emptyFeatureCollection);
      return;
    }

    let cancelled = false;
    const highlight = () => {
      if (cancelled || !map.getLayer(BUILDINGS_LAYER)) return;
      setSourceData(
        map,
        SOURCES.selectedBuilding,
        shapesOf(buildingShapes(map), [{ location: selectedBuildingLocation, outlines: selectedBuildingOutlines }]),
      );
    };

    if (map.loaded() && !map.isMoving()) highlight();
    map.once("idle", highlight);
    return () => {
      cancelled = true;
      map.off("idle", highlight);
    };
  }, [ready, selectedBuildingLocation, selectedBuildingOutlines]);

  return (
    // MapLibre's stylesheet (unlayered, so it beats Tailwind utilities) makes
    // the map container `position: relative`; the wrapper does the placing.
    <div data-theme="light" className="absolute inset-0 bg-background">
      <div
        ref={containerRef}
        role="region"
        aria-label={messages.map.canvasLabel}
        // globals.css lifts the bottom controls (attribution) above the tab
        // bar from here: a utility cannot, MapLibre's own CSS would win.
        data-map-canvas=""
        className="size-full"
      />
    </div>
  );
}
