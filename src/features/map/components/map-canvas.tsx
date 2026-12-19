"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
  type MapGeoJSONFeature,
  type MapMouseEvent,
} from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

import { vendor } from "@/config/vendor";
import { messages } from "@/i18n";
import type { BBox, LngLat, Ring } from "@/lib/geo";

import { mapConfig } from "../config/map-config";
import { AMENITY_ICON_PIXEL_RATIO, drawAmenityIcon } from "../lib/amenity-icons";
import { BUILDINGS_LAYER, basemapStyle } from "../lib/basemap-style";
import { emptyFeatureCollection, type ListingFeatureCollection } from "../lib/listing-features";
import { outerRing, type BuildingFocusGeoJSON } from "../lib/map-data";
import {
  INTERACTIVE_LAYERS,
  LAYERS,
  SOURCES,
  addOverlays,
  amenityImageId,
  applyLayerState,
  type LayerState,
} from "../lib/map-layers";
import { readMapPalette, type MapPalette } from "../lib/map-palette";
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
  communities: GeoJSON.FeatureCollection;
  amenities: GeoJSON.FeatureCollection;
  listings: ListingFeatureCollection;
  priceGrid: GeoJSON.FeatureCollection;
  layers: LayerState;
  selectedHomeLocation: LngLat | null;
  selectedBuildingLocation: LngLat | null;
  /** Floors, apartments and view cones of the selected building (ADR-014). */
  buildingFocus: BuildingFocusGeoJSON;
  onCameraChange: (camera: MapCamera, bounds: BBox) => void;
  onHomeSelect: (id: string, location: LngLat) => void;
  /** Homes that stay together at every zoom (one tower), or a cluster opened as a list. */
  onHomesSelect: (ids: string[], location: LngLat, buildingId?: string) => void;
  onBuildingSelect: (location: LngLat, footprint: Ring | null, heightMetres?: number) => void;
  onBackgroundTap: () => void;
  /** An apartment marker on the selected building was tapped. */
  onUnitSelect: (propertyId: string) => void;
  /** The map, its sources and its layers exist; camera calls now take effect. */
  onReady?: () => void;
}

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
  communities,
  amenities,
  listings,
  priceGrid,
  layers,
  selectedHomeLocation,
  selectedBuildingLocation,
  buildingFocus,
  onCameraChange,
  onHomeSelect,
  onHomesSelect,
  onBuildingSelect,
  onBackgroundTap,
  onUnitSelect,
  onReady,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const conesRef = useRef<ViewConeLayer | null>(null);
  const [ready, setReady] = useState(false);

  // Callbacks change every render; the map's listeners read the latest ones.
  const handlers = useRef({
    onCameraChange, onHomeSelect, onHomesSelect, onBuildingSelect, onBackgroundTap, onUnitSelect, onReady,
  });
  useEffect(() => {
    handlers.current = {
      onCameraChange, onHomeSelect, onHomesSelect, onBuildingSelect, onBackgroundTap, onUnitSelect, onReady,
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
    const { center, zoom, bearing, pitch } = initial.current.initialCamera;
    const map = new MapLibreMap({
      container,
      style: basemapStyle(palette),
      center,
      zoom,
      bearing,
      pitch,
      maxPitch: 75,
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

    map.on("moveend", () => handlers.current.onCameraChange(cameraOf(map), boundsOf(map)));

    map.on("click", (event: MapMouseEvent) => {
      const layerIds = INTERACTIVE_LAYERS.filter((id) => map.getLayer(id));
      const features = map.queryRenderedFeatures(event.point, { layers: layerIds });
      void handleTap(map, features, [event.lngLat.lng, event.lngLat.lat]);
    });

    for (const layer of [LAYERS.units, LAYERS.clusters, LAYERS.points, BUILDINGS_LAYER]) {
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

    async function handleTap(target: MapLibreMap, features: MapGeoJSONFeature[], at: LngLat) {
      const feature = features[0];
      if (!feature) return handlers.current.onBackgroundTap();

      if (feature.layer.id === LAYERS.units) {
        handlers.current.onUnitSelect(String(feature.properties.id));
        return;
      }

      if (feature.layer.id === LAYERS.clusters) {
        const source = target.getSource<GeoJSONSource>(SOURCES.listings);
        const clusterId = feature.properties.cluster_id as number;
        const location = (feature.geometry as GeoJSON.Point).coordinates as LngLat;
        if (!source) return;
        const expansionZoom = await source.getClusterExpansionZoom(clusterId);
        // Homes in one tower never split; list them instead of zooming forever.
        if (expansionZoom <= mapConfig.clusterMaxZoom && expansionZoom > target.getZoom()) {
          target.easeTo({ center: location, zoom: expansionZoom, duration: reducedMotion() ? 0 : 500 });
          return;
        }
        const leaves = await source.getClusterLeaves(clusterId, 50, 0);
        const ids = leaves.map((leaf) => String(leaf.properties?.id));
        const buildingIds = new Set(leaves.map((leaf) => leaf.properties?.buildingId));
        const buildingId = buildingIds.size === 1 ? [...buildingIds][0] : undefined;
        handlers.current.onHomesSelect(ids, location, typeof buildingId === "string" ? buildingId : undefined);
        return;
      }

      if (feature.layer.id === LAYERS.points) {
        const location = (feature.geometry as GeoJSON.Point).coordinates as LngLat;
        handlers.current.onHomeSelect(String(feature.properties.id), location);
        return;
      }

      if (feature.layer.id === BUILDINGS_LAYER) {
        const height = Number(feature.properties.render_height);
        handlers.current.onBuildingSelect(
          at,
          outerRing(feature.geometry),
          Number.isFinite(height) ? height : undefined,
        );
        return;
      }

      handlers.current.onBackgroundTap();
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
    if (!ready || !map) return;
    setSourceData(map, SOURCES.listings, listings);
    setSourceData(map, SOURCES.listingsHeat, listings);
  }, [ready, listings]);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map) setSourceData(map, SOURCES.priceGrid, priceGrid);
  }, [ready, priceGrid]);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map) setSourceData(map, SOURCES.communities, communities);
  }, [ready, communities]);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map) setSourceData(map, SOURCES.amenities, amenities);
  }, [ready, amenities]);

  useEffect(() => {
    const map = mapRef.current;
    if (ready && map) applyLayerState(map, layers);
  }, [ready, layers]);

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

  // Lights up the footprint under the selected building. Footprints come from
  // the vector tiles, so this waits until the tiles there have been drawn.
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
      const point = map.project(selectedBuildingLocation);
      const [feature] = map.queryRenderedFeatures(
        [
          [point.x - 4, point.y - 4],
          [point.x + 4, point.y + 4],
        ],
        { layers: [BUILDINGS_LAYER] },
      );
      setSourceData(
        map,
        SOURCES.selectedBuilding,
        feature
          ? {
              type: "Feature",
              geometry: feature.geometry,
              properties: {
                height: Number(feature.properties.render_height) || 0,
                base: Number(feature.properties.render_min_height) || 0,
              },
            }
          : emptyFeatureCollection,
      );
    };

    if (map.loaded() && !map.isMoving()) highlight();
    map.once("idle", highlight);
    return () => {
      cancelled = true;
      map.off("idle", highlight);
    };
  }, [ready, selectedBuildingLocation]);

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
