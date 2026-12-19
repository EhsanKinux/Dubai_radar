"use client";

import { Layers } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { GlassPlate } from "@/components/ui/glass";
import { LiquidGroup } from "@/components/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/components/ui/segmented";
import { listingPurposes } from "@/features/listings/schemas";
import type { AreaSummary, BuildingSummary, SearchFilters } from "@/features/listings/types";
import { messages } from "@/i18n";
import { bboxOfRing, snapBBox, type BBox, type LngLat, type Ring } from "@/lib/geo";
import { liquidItem } from "@/lib/liquid";
import { cn } from "@/lib/utils";

import type { CityBuildingTap } from "../city3d/components/city-view";
import { mapConfig } from "../config/map-config";
import { useBuildingProperties, useMapListings, usePropertiesById } from "../hooks/use-map-data";
import { useMapUrlState } from "../hooks/use-map-url-state";
import { cameraOnPoint, cameraOnUnit, liftAboveSheet } from "../lib/camera";
import { emptyFeatureCollection, type ListingFeatureCollection } from "../lib/listing-features";
import {
  amenitiesToGeoJSON,
  buildingFocusToGeoJSON,
  communitiesToGeoJSON,
  findBuilding,
} from "../lib/map-data";
import { buildPlaceIndex, type Place } from "../lib/places";
import { buildPriceGrid } from "../lib/price-grid";
import { placeUnit, type BuildingFocus } from "../lib/unit-geometry";
import { useMapLayersStore } from "../store/map-layers-store";
import { mapViews, type Amenity, type CityFlyTarget, type MapCamera, type MapSelection } from "../types";
import type { MapCanvasHandle } from "./map-canvas";
import { LayersSheet } from "./layers-sheet";
import { PlaceSearch } from "./place-search";
import { PriceLegend } from "./price-legend";
import { SelectionSheet } from "./selection-sheet";

const copy = messages.map;

// Both engines need a browser and are large: load them on the client, on demand.
const MapCanvas = dynamic(() => import("./map-canvas").then((module) => module.MapCanvas), {
  ssr: false,
});
const CityView = dynamic(
  () => import("../city3d/components/city-view").then((module) => module.CityView),
  { ssr: false },
);

const emptyListings = emptyFeatureCollection as ListingFeatureCollection;

/**
 * Floating controls are glass (ADR-015): each is a positioned stacking context
 * with a `GlassPlate` behind its content.
 */
const floating = "pointer-events-auto relative isolate";

/**
 * The Map tab. Owns the state both engines share (filters, camera, what is
 * selected, 2D or 3D) and keeps it in the URL; the 2D map and the 3D city are
 * views of that state.
 */
export function MapExplorer({
  areas,
  buildings,
  amenities,
}: {
  areas: AreaSummary[];
  buildings: BuildingSummary[];
  amenities: Amenity[];
}) {
  const url = useMapUrlState();
  const { filters, view, setCamera, setFilters, setView, setSelection: setUrlSelection } = url;
  const mapRef = useRef<MapCanvasHandle>(null);

  // Layer toggles are a per-device preference, read after mount.
  useEffect(() => {
    void useMapLayersStore.persist.rehydrate();
  }, []);
  const mode = useMapLayersStore((state) => state.mode);
  const buildings3d = useMapLayersStore((state) => state.buildings3d);
  const showCommunities = useMapLayersStore((state) => state.communities);
  const amenityLayers = useMapLayersStore((state) => state.amenities);
  const layerState = useMemo(
    () => ({ mode, buildings3d, communities: showCommunities, amenities: amenityLayers }),
    [mode, buildings3d, showCommunities, amenityLayers],
  );

  const buildingById = useCallback(
    (id: string | undefined) => buildings.find((building) => building.id === id),
    [buildings],
  );

  // Where both views start: the shared link's camera, else what it selects.
  const [initialCamera] = useState<MapCamera>(() => {
    if (url.camera) return url.camera;
    const building = buildingById(url.buildingId);
    if (building) return cameraOnPoint(building.location);
    const area = areas.find((item) => item.id === filters.area);
    if (area) return { ...mapConfig.initialCamera, center: area.center, zoom: 13.4 };
    return mapConfig.initialCamera;
  });
  const cameraRef = useRef<MapCamera>(initialCamera);
  const rootRef = useRef<HTMLDivElement>(null);

  const [selection, setSelection] = useState<MapSelection | null>(() => {
    const building = buildingById(url.buildingId);
    if (building) {
      return { kind: "building", buildingId: building.id, location: building.location, focusHomeId: url.homeId };
    }
    if (url.homeId) return { kind: "home", id: url.homeId };
    return null;
  });
  // Where the 3D city starts; set whenever the visitor switches to it.
  const [cityCamera, setCityCamera] = useState<MapCamera>(initialCamera);
  const [cityFlyTarget, setCityFlyTarget] = useState<CityFlyTarget | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);

  // A hidden tab (React Activity) must not come back with the sheet open.
  useLayoutEffect(() => () => setLayersOpen(false), []);

  const select = useCallback(
    (next: MapSelection | null) => {
      setSelection(next);
      setUrlSelection({
        home: next?.kind === "home" ? next.id : next?.kind === "building" ? next.focusHomeId : undefined,
        building: next?.kind === "building" ? next.buildingId : undefined,
      });
    },
    [setUrlSelection],
  );

  // A home or building opened from a link: centre it above the sheet, unless
  // the link also set the camera. Read once: the map writes a camera on load.
  const [linkSetCamera] = useState(() => url.camera !== null);
  const linkedHome = usePropertiesById(selection?.kind === "home" && !selection.location ? [selection.id] : []);
  const linkedHomeLocation = linkedHome.data?.[0]?.location ?? null;
  const [linkedBuildingLocation] = useState(() => buildingById(url.buildingId)?.location ?? null);
  const linkTarget = linkedHomeLocation ?? linkedBuildingLocation;
  // The map loads lazily, so this waits for it as well as for the home's data.
  const [mapReady, setMapReady] = useState(false);
  const flownToLink = useRef(false);
  useEffect(() => {
    if (!linkTarget || !mapReady || linkSetCamera || flownToLink.current) return;
    flownToLink.current = true;
    mapRef.current?.flyTo(cameraOnPoint(linkTarget, cameraRef.current), { aboveSheet: true });
  }, [linkTarget, mapReady, linkSetCamera]);

  // Viewport loading: the visible box, snapped to a grid so requests repeat.
  const [bbox, setBbox] = useState<BBox | null>(null);
  const listingsQuery = useMapListings(bbox, filters);
  const listings = listingsQuery.data ?? emptyListings;

  const priceGrid = useMemo(
    () => (mode === "price" ? buildPriceGrid(listings, filters.purpose) : emptyFeatureCollection),
    [mode, listings, filters.purpose],
  );
  const communities = useMemo(() => communitiesToGeoJSON(areas, filters.area), [areas, filters.area]);
  const amenityFeatures = useMemo(() => amenitiesToGeoJSON(amenities), [amenities]);
  const places = useMemo(() => buildPlaceIndex(areas, buildings, amenities), [areas, buildings, amenities]);

  const onCameraChange = useCallback(
    (camera: MapCamera, bounds?: BBox) => {
      cameraRef.current = camera;
      setCamera(camera);
      if (bounds) {
        const snapped = snapBBox(bounds, mapConfig.listingGridStep);
        setBbox((current) => (current?.join() === snapped.join() ? current : snapped));
      }
    },
    [setCamera],
  );

  const onFiltersChange = useCallback(
    (next: SearchFilters) => {
      setFilters(next);
      if (next.area && next.area !== filters.area) {
        const area = areas.find((item) => item.id === next.area);
        if (area) mapRef.current?.fitBBox(bboxOfRing(area.boundary));
      }
    },
    [setFilters, filters.area, areas],
  );

  const selectBuildingAt = useCallback(
    (location: LngLat, footprint: Ring | null, heightMetres?: number, buildingId?: string) => {
      const building =
        buildingById(buildingId) ?? findBuilding(buildings, location, footprint, mapConfig.buildingMatchMetres);
      // A building with listed apartments: frame it above the sheet so its
      // floors and view cones can be seen.
      if (building && view === "map") {
        mapRef.current?.flyTo(cameraOnPoint(building.location, cameraRef.current), { aboveSheet: true });
      }
      select({
        kind: "building",
        buildingId: building?.id,
        location: building?.location ?? location,
        heightMetres,
      });
    },
    [buildingById, buildings, select, view],
  );

  const goToPlace = useCallback(
    (place: Place) => {
      if (place.kind === "area") {
        const area = areas.find((item) => item.id === place.areaId);
        if (area) mapRef.current?.fitBBox(bboxOfRing(area.boundary));
        select(null);
        return;
      }
      const camera = cameraOnPoint(place.location, cameraRef.current);
      if (view === "city") setCityFlyTarget({ location: place.location });
      else mapRef.current?.flyTo(camera, { aboveSheet: place.kind === "building" });
      if (place.kind === "building") selectBuildingAt(place.location, null, undefined, place.buildingId);
    },
    [areas, select, selectBuildingAt, view],
  );

  const switchView = useCallback(
    (next: (typeof mapViews)[number]) => {
      if (next === view) return;
      // Hand the current camera over so the other view opens on the same place.
      // Leaving the city, the 2D map underneath is stale; the city reported its
      // camera through `onCameraChange` on every move.
      const camera =
        view === "city" ? cameraRef.current : (mapRef.current?.getCamera() ?? cameraRef.current);
      cameraRef.current = camera;
      setCamera(camera);
      setView(next);
      if (next === "city") setCityCamera(camera);
      else mapRef.current?.flyTo(camera);
    },
    [view, setCamera, setView],
  );

  const viewIn3d = useCallback(
    (location: LngLat, heightMetres?: number) => {
      cameraRef.current = cameraOnPoint(location, mapRef.current?.getCamera() ?? cameraRef.current);
      setCityCamera(cameraRef.current);
      setCityFlyTarget({ location, heightMetres });
      setCamera(cameraRef.current);
      setView("city");
    },
    [setCamera, setView],
  );

  // The selected sample building's listed apartments, placed on its facades
  // with what each one looks at (ADR-014). Same data for the map and the city.
  const focusedBuilding = selection?.kind === "building" ? buildingById(selection.buildingId) : undefined;
  const focusHomeId = selection?.kind === "building" ? selection.focusHomeId : undefined;
  const buildingHomes = useBuildingProperties(focusedBuilding?.id, filters);
  const buildingFocus = useMemo<BuildingFocus | null>(() => {
    if (!focusedBuilding || !buildingHomes.data) return null;
    const units = buildingHomes.data.flatMap((property) => placeUnit(focusedBuilding, property) ?? []);
    return { building: focusedBuilding, units, focusPropertyId: focusHomeId };
  }, [focusedBuilding, buildingHomes.data, focusHomeId]);
  const buildingFocusFeatures = useMemo(() => buildingFocusToGeoJSON(buildingFocus), [buildingFocus]);

  const focusHome = useCallback(
    (propertyId: string | undefined) => {
      if (selection?.kind !== "building") return;
      select({ ...selection, focusHomeId: propertyId });
      // Frame the apartment's view cone from the side (ADR-014).
      const unit = buildingFocus?.units.find((item) => item.propertyId === propertyId);
      if (!unit) return;
      const width = rootRef.current?.clientWidth ?? window.innerWidth;
      const current = view === "city" ? cameraRef.current : (mapRef.current?.getCamera() ?? cameraRef.current);
      const camera = cameraOnUnit(unit, width, current);
      if (view === "city") {
        // Cesium has no screen offset: move the target so the cone clears the sheet.
        const lifted = liftAboveSheet(camera, unit.coneLength * 0.45);
        setCityFlyTarget({ location: lifted.center, camera: lifted });
      }
      else mapRef.current?.flyTo(camera, { aboveSheet: true });
    },
    [selection, select, buildingFocus, view],
  );

  const selectedHomeLocation =
    selection?.kind === "home" ? (selection.location ?? linkedHomeLocation) : selection?.kind === "homes" ? selection.location : null;
  const selectedBuildingLocation = selection?.kind === "building" ? selection.location : null;

  return (
    // The Map tab is always light (ADR-013): the satellite ground is light, and
    // controls over it read best as light surfaces whatever the app theme is.
    // `data-lg-theme` gives the glass controls Glassy UI's light rim (ADR-015).
    <div
      ref={rootRef}
      data-theme="light"
      data-lg-theme="light"
      className="absolute inset-0 overflow-hidden text-foreground"
    >
      <MapCanvas
        handle={mapRef}
        initialCamera={initialCamera}
        communities={communities}
        amenities={amenityFeatures}
        listings={listings}
        priceGrid={priceGrid}
        layers={layerState}
        selectedHomeLocation={selectedHomeLocation}
        // A sample building shows its floors and apartments instead of a solid highlight.
        selectedBuildingLocation={focusedBuilding ? null : selectedBuildingLocation}
        buildingFocus={buildingFocusFeatures}
        onCameraChange={onCameraChange}
        onHomeSelect={(id, location) => select({ kind: "home", id, location })}
        onHomesSelect={(ids, location, buildingId) => {
          const building = buildingById(buildingId);
          if (building) select({ kind: "building", buildingId: building.id, location: building.location });
          else select({ kind: "homes", ids, location });
        }}
        onBuildingSelect={(location, footprint, height) => selectBuildingAt(location, footprint, height)}
        onBackgroundTap={() => select(null)}
        onUnitSelect={focusHome}
        onReady={() => setMapReady(true)}
      />

      {view === "city" ? (
        <div className="absolute inset-0 z-10">
          <CityView
            initialCamera={cityCamera}
            areas={showCommunities ? areas : []}
            buildings={buildings}
            purpose={filters.purpose}
            activeAreaId={filters.area}
            selectedBuildingLocation={selectedBuildingLocation}
            buildingFocus={buildingFocus}
            flyTarget={cityFlyTarget}
            onUnitSelect={focusHome}
            onCameraChange={(camera) => onCameraChange(camera)}
            onBuildingSelect={({ location, buildingId, heightMetres }: CityBuildingTap) =>
              selectBuildingAt(location, null, heightMetres, buildingId)
            }
            onBackgroundTap={() => select(null)}
          />
        </div>
      ) : null}

      {/* Top controls. The wrapper lets taps through to the map between them. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 grid gap-2 px-safe pt-safe lg:max-w-xl lg:px-6 lg:pt-6">
        <div className="pointer-events-auto flex gap-2">
          <PlaceSearch
            className="min-w-0 flex-1"
            places={places}
            purpose={filters.purpose}
            onSelect={goToPlace}
          />
          {/* A glass button carries its own glass (ADR-016). */}
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label={copy.layers.open}
            aria-haspopup="dialog"
            onClick={() => setLayersOpen(true)}
            className="size-12 text-foreground"
          >
            <Layers />
          </Button>
        </div>

        <div className="flex items-start justify-between gap-2">
          <LiquidGroup
            role="group"
            aria-label={messages.listings.purposeLabel}
            track
            draggable
            className={cn(segmentedListClass, floating)}
          >
            {listingPurposes.map((purpose) => (
              <button
                key={purpose}
                type="button"
                aria-pressed={filters.purpose === purpose}
                {...liquidItem(filters.purpose === purpose)}
                onClick={() => onFiltersChange({ ...filters, purpose })}
                className={segmentedItemVariants({ selected: filters.purpose === purpose })}
              >
                {messages.listings.purpose[purpose]}
              </button>
            ))}
          </LiquidGroup>

          <LiquidGroup
            role="group"
            aria-label={copy.views.label}
            track
            draggable
            className={cn(segmentedListClass, floating)}
          >
            {mapViews.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                {...liquidItem(view === option)}
                onClick={() => switchView(option)}
                className={segmentedItemVariants({ selected: view === option })}
              >
                {copy.views[option]}
              </button>
            ))}
          </LiquidGroup>
        </div>

        {mode === "price" && view === "map" ? (
          <PriceLegend purpose={filters.purpose} className={cn("justify-self-start", floating)} />
        ) : null}

        {listingsQuery.isError ? (
          <div
            role="status"
            className={cn("justify-self-start rounded-xl px-3 py-2 text-sm text-foreground", floating)}
          >
            <GlassPlate material="control" />
            {copy.loadError}
          </div>
        ) : null}
      </div>

      {/* Bottom sheet, above the tab bar on phones and to the side on desktop. */}
      {selection ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--overlay-bottom,0px)+0.75rem)] z-20 mx-auto max-w-md px-safe lg:inset-x-auto lg:start-6 lg:bottom-6 lg:mx-0 lg:w-[26rem] lg:max-w-none lg:px-0">
          <SelectionSheet
            key={selection.kind === "home" ? selection.id : selection.location.join()}
            selection={selection}
            buildings={buildings}
            filters={filters}
            view={view}
            onClose={() => select(null)}
            onFocusHome={focusHome}
            onViewIn3d={viewIn3d}
          />
        </div>
      ) : null}

      <LayersSheet
        open={layersOpen}
        onClose={() => setLayersOpen(false)}
        filters={filters}
        onFiltersChange={onFiltersChange}
      />
    </div>
  );
}
