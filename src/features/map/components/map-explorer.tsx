"use client";

import { Building2, Layers, Search } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { looksAtDistrict } from "@/entities/catalogue/lib/district";
import { priceScale } from "@/entities/catalogue/lib/price-scale";
import { defaultFloor, sideCones, storeyMetres } from "@/entities/catalogue/lib/views";
import type { Building } from "@/entities/catalogue/types";
import { listingPurposes } from "@/entities/listings/schemas";
import type { MapSummary } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import type { BBox, LngLat, Ring } from "@/shared/lib/geo";
import { liquidItem } from "@/shared/lib/liquid";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { GlassPlate } from "@/shared/ui/glass";
import { LiquidGroup } from "@/shared/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/shared/ui/segmented";

import { mapConfig } from "../config/map-config";
import { useBuildingProperties, useBuildingViews, useMapBuilding, usePropertiesById } from "../hooks/use-map-data";
import { useMapUrlState } from "../hooks/use-map-url-state";
import { cameraOnPoint, cameraOnUnit } from "../lib/camera";
import { buildingFocusToGeoJSON } from "../lib/map-data";
import { viewTarget } from "../lib/map-key";
import type { LayerState } from "../lib/map-layers";
import { placeUnit, type BuildingFocus, type UnitPlacement } from "../lib/unit-geometry";
import { useMapLayersStore } from "../store/map-layers-store";
import { modeFor, modesFor, type MapArea, type MapCamera, type MapSelection } from "../types";
import type { MapCanvasHandle } from "./map-canvas";
import { LayersSheet } from "./layers-sheet";
import { PriceKey, ViewKey } from "./map-key";
import { PlaceSearch, type MapPlace } from "./place-search";
import { SelectionSheet } from "./selection-sheet";

const copy = messages.map;

// The map engine needs a browser and is large: load it on the client, on demand.
const MapCanvas = dynamic(() => import("./map-canvas").then((module) => module.MapCanvas), {
  ssr: false,
});

/**
 * Floating controls are glass (ADR-015): each is a positioned stacking context
 * with a `GlassPlate` behind its content.
 */
const floating = "pointer-events-auto relative isolate";
/** Clear glass alone is unreadable over the dark sea: a light ground keeps its text at 4.5:1. */
const legible = "bg-background/75";
/** Lets both switches share a row on a phone. */
const compact = "max-sm:min-w-0 max-sm:px-3";

/**
 * The Map tab: one map, in 3D (ADR-024). Owns its state (mode, filters, camera,
 * what is selected) and keeps what a link should share in the URL. Communities,
 * buildings, places and homes are vector tiles the map loads itself (ADR-025);
 * this only knows the communities to fly to and what there is to show.
 */
export function MapExplorer({ areas, summary }: { areas: MapArea[]; summary: MapSummary }) {
  const url = useMapUrlState();
  const { filters, setCamera, setFilters, setSelection: setUrlSelection } = url;
  const mapRef = useRef<MapCanvasHandle>(null);

  // Layer choices are a per-device preference, read after mount.
  useEffect(() => {
    void useMapLayersStore.persist.rehydrate();
  }, []);
  const layers = useMapLayersStore();
  const mode = modeFor(summary.homes, layers.mode);
  const scale = useMemo(() => priceScale(summary.prices, filters.purpose), [summary.prices, filters.purpose]);
  const view = summary.views.find((item) => viewTarget(item) === layers.view) ?? summary.views[0];
  const lit = view ? viewTarget(view) : null;
  const { buildings3d, communities, amenities } = layers;
  const layerState = useMemo<LayerState>(
    () => ({ mode, purpose: filters.purpose, scale, view: lit, buildings3d, communities, amenities, areaId: filters.area }),
    [mode, filters.purpose, scale, lit, buildings3d, communities, amenities, filters.area],
  );
  const purposeMatters = mode !== "plain" && mode !== "views";

  // Where the map starts: the shared link's camera, else its community.
  const [initialCamera] = useState<MapCamera>(() => {
    if (url.camera) return url.camera;
    const area = areas.find((item) => item.id === filters.area);
    if (area) return { ...mapConfig.initialCamera, center: area.center, zoom: 13.4 };
    return mapConfig.initialCamera;
  });
  const cameraRef = useRef<MapCamera>(initialCamera);
  const rootRef = useRef<HTMLDivElement>(null);

  const [selection, setSelection] = useState<MapSelection | null>(() => {
    if (url.buildingId) return { kind: "building", buildingId: url.buildingId, focusHomeId: url.homeId };
    if (url.homeId) return { kind: "home", id: url.homeId };
    return null;
  });
  const [layersOpen, setLayersOpen] = useState(false);

  // A hidden tab (React Activity) must not come back with the sheet open.
  useLayoutEffect(() => () => setLayersOpen(false), []);

  /** The building the camera has already gone to; a link's own camera counts. */
  const visited = useRef(url.camera ? url.buildingId : undefined);
  const select = useCallback(
    (next: MapSelection | null) => {
      if (next?.kind !== "building") visited.current = undefined;
      setSelection(next);
      setUrlSelection({
        home: next?.kind === "home" ? next.id : next?.kind === "building" ? next.focusHomeId : undefined,
        building: next?.kind === "building" ? next.buildingId : undefined,
      });
    },
    [setUrlSelection],
  );

  // The map loads lazily: camera calls wait for it.
  const [mapReady, setMapReady] = useState(false);

  // A home opened from a link: centre it above the sheet, unless the link also
  // set the camera. Read once: the map writes a camera on load.
  const [linkSetCamera] = useState(() => url.camera !== null);
  const linkedHome = usePropertiesById(selection?.kind === "home" && !selection.location ? [selection.id] : []);
  const linkedHomeLocation = linkedHome.data?.[0]?.location ?? null;
  const flownToHome = useRef(false);
  useEffect(() => {
    if (!linkedHomeLocation || !mapReady || linkSetCamera || flownToHome.current) return;
    flownToHome.current = true;
    mapRef.current?.flyTo(cameraOnPoint(linkedHomeLocation, cameraRef.current), { aboveSheet: true });
  }, [linkedHomeLocation, mapReady, linkSetCamera]);

  // The selected building: named by a link or the search, or whatever stands
  // where the map was tapped. Unknown ones stay "a building" (BE-034).
  const chosen = selection?.kind === "building" ? selection : undefined;
  const buildingQuery = useMapBuilding({ id: chosen?.buildingId, at: chosen?.location });
  const building = buildingQuery.data ?? undefined;
  const focusHomeId = chosen?.focusHomeId;
  useEffect(() => {
    if (!building || !mapReady) return;
    setUrlSelection({ building: building.id, home: focusHomeId });
    if (visited.current === building.id) return;
    visited.current = building.id;
    // Frame it above the sheet so its floors and view cones can be seen.
    mapRef.current?.flyTo(cameraOnPoint(building.location as LngLat, cameraRef.current), { aboveSheet: true });
  }, [building, mapReady, focusHomeId, setUrlSelection]);

  // The box on screen, for "Search this area".
  const [viewBounds, setViewBounds] = useState<BBox | null>(null);
  // Over Creek Harbour, the map offers its own model (ADR-023).
  const [atDistrict, setAtDistrict] = useState(() => looksAtDistrict(initialCamera));
  const [tilesFailed, setTilesFailed] = useState(false);

  const onCameraChange = useCallback(
    (camera: MapCamera, bounds: BBox) => {
      cameraRef.current = camera;
      setCamera(camera);
      setAtDistrict(looksAtDistrict(camera));
      setViewBounds(bounds);
    },
    [setCamera],
  );

  const goToPlace = useCallback(
    (place: MapPlace) => {
      if (place.kind === "building") return select({ kind: "building", buildingId: place.id });
      if (place.kind === "area") {
        select(null);
        const area = areas.find((item) => item.id === place.id);
        if (area?.bbox) return mapRef.current?.fitBBox(area.bbox);
        return mapRef.current?.flyTo({ center: place.location, zoom: 13.4 });
      }
      mapRef.current?.flyTo(cameraOnPoint(place.location, cameraRef.current));
    },
    [areas, select],
  );

  const showAll = useCallback(() => {
    select(null);
    mapRef.current?.flyTo(mapConfig.cityCamera);
  }, [select]);

  // The selected building's listed apartments, placed on its facades with what
  // each one looks at (ADR-014).
  const buildingHomes = useBuildingProperties(building?.id, filters);
  // Calculated views (BE-029): one cone per side that sees something from the
  // chosen floor, drawn when the building has no listed apartments to place.
  const buildingViews = useBuildingViews(building?.id);
  const viewsAnswer = buildingViews.data && buildingViews.data !== "signed-out" ? buildingViews.data : null;
  const [viewFloor, setViewFloor] = useState<{ buildingId: string; floor: number } | null>(null);
  const floor =
    viewsAnswer?.views && building
      ? viewFloor?.buildingId === building.id
        ? Math.min(viewFloor.floor, viewsAnswer.views.floors)
        : defaultFloor(viewsAnswer.views)
      : undefined;
  const onViewFloorChange = useCallback(
    (next: number) => {
      if (building) setViewFloor({ buildingId: building.id, floor: next });
    },
    [building],
  );
  const buildingFocus = useMemo<BuildingFocus | null>(() => {
    if (!building) return null;
    const measured: Building = {
      ...building,
      location: building.location as LngLat,
      floors: building.floors ?? undefined,
      footprint: viewsAnswer?.outline ?? undefined,
      heightMetres: viewsAnswer?.heightMetres ?? building.heightMetres ?? undefined,
    };
    const homes = buildingHomes.data ?? [];
    const units = homes.flatMap((property) => placeUnit(measured, property) ?? []);
    if (units.length > 0) return { building: measured, units, focusPropertyId: focusHomeId };
    const views = viewsAnswer?.views;
    if (!views || floor === undefined || !measured.footprint) return null;
    const storey = storeyMetres(views, viewsAnswer.heightMetres);
    const sides: UnitPlacement[] = sideCones(views, floor, storey).map((cone) => ({
      propertyId: cone.id,
      floor,
      facing: cone.side.bearing,
      facade: cone.facade,
      floorBase: cone.floorBase,
      windowHeight: cone.windowHeight,
      floorTop: cone.floorTop,
      cone: cone.cone,
      coneLength: cone.coneLength,
      color: cone.color,
    }));
    return {
      building: { ...measured, heightMetres: viewsAnswer.heightMetres ?? floor * storey, floors: views.floors },
      units: sides,
    };
  }, [building, buildingHomes.data, focusHomeId, viewsAnswer, floor]);
  const buildingFocusFeatures = useMemo(() => buildingFocusToGeoJSON(buildingFocus), [buildingFocus]);

  const focusHome = useCallback(
    (propertyId: string | undefined) => {
      if (selection?.kind !== "building") return;
      // A side's cone is not an apartment: nothing to single out.
      if (propertyId?.startsWith("side-")) return;
      select({ ...selection, focusHomeId: propertyId });
      // Frame the apartment's view cone from the side (ADR-014).
      const unit = buildingFocus?.units.find((item) => item.propertyId === propertyId);
      if (!unit) return;
      const width = rootRef.current?.clientWidth ?? window.innerWidth;
      const current = mapRef.current?.getCamera() ?? cameraRef.current;
      mapRef.current?.flyTo(cameraOnUnit(unit, width, current), { aboveSheet: true });
    },
    [selection, select, buildingFocus],
  );

  const selectedHomeLocation =
    selection?.kind === "home" ? (selection.location ?? linkedHomeLocation) : selection?.kind === "homes" ? selection.location : null;
  const selectedBuildingLocation = chosen?.location ?? (building?.location as LngLat | undefined) ?? null;
  const tappedFootprint = chosen?.footprint;
  const recordedOutline = viewsAnswer?.outline;
  const selectedBuildingOutlines = useMemo(
    () => [tappedFootprint, recordedOutline].filter((ring): ring is Ring => Boolean(ring)),
    [tappedFootprint, recordedOutline],
  );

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
        filters={filters}
        layers={layerState}
        selectedHomeLocation={selectedHomeLocation}
        selectedBuildingId={building?.id}
        selectedBuildingLocation={selectedBuildingLocation}
        selectedBuildingOutlines={selectedBuildingOutlines}
        buildingFocus={buildingFocusFeatures}
        onCameraChange={onCameraChange}
        onHomeSelect={(id, location) => select({ kind: "home", id, location })}
        onHomesSelect={(ids, location, buildingId) =>
          select(buildingId ? { kind: "building", buildingId } : { kind: "homes", ids, location })
        }
        onBuildingSelect={(buildingId) => select({ kind: "building", buildingId })}
        onBuildingTap={(location, footprint, heightMetres) =>
          select({ kind: "building", location, footprint, heightMetres })
        }
        onBackgroundTap={() => select(null)}
        onUnitSelect={focusHome}
        onReady={() => setMapReady(true)}
        onTiles={(ok) => setTilesFailed(!ok)}
      />

      {/* Top controls. The wrapper lets taps through to the map between them. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[minmax(0,1fr)] gap-2 px-safe pt-safe lg:max-w-xl lg:px-6 lg:pt-6">
        <div className="pointer-events-auto flex gap-2">
          <PlaceSearch className={cn("min-w-0 flex-1", legible)} purpose={filters.purpose} onSelect={goToPlace} />
          {/* A glass button carries its own glass (ADR-016). */}
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label={copy.layers.open(summary.homes > 0)}
            aria-haspopup="dialog"
            onClick={() => setLayersOpen(true)}
            className="size-12 text-foreground"
          >
            <Layers />
          </Button>
        </div>

        <div className="flex flex-wrap items-start gap-2">
          <LiquidGroup
            role="group"
            aria-label={copy.modesLabel}
            track
            draggable
            className={cn(segmentedListClass, floating, legible)}
          >
            {modesFor(summary.homes).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={mode === item}
                {...liquidItem(mode === item)}
                onClick={() => layers.setMode(item)}
                className={cn(segmentedItemVariants({ selected: mode === item }), compact)}
              >
                {copy.modes[item]}
              </button>
            ))}
          </LiquidGroup>
          {purposeMatters ? (
            <LiquidGroup
              role="group"
              aria-label={messages.listings.purposeLabel}
              track
              draggable
              className={cn(segmentedListClass, floating, legible)}
            >
              {listingPurposes.map((purpose) => (
                <button
                  key={purpose}
                  type="button"
                  aria-pressed={filters.purpose === purpose}
                  {...liquidItem(filters.purpose === purpose)}
                  onClick={() => setFilters({ ...filters, purpose })}
                  className={cn(segmentedItemVariants({ selected: filters.purpose === purpose }), compact)}
                >
                  {messages.listings.purpose[purpose]}
                </button>
              ))}
            </LiquidGroup>
          ) : null}
        </div>

        {/* On a phone the sheet needs the room; the key comes back when it closes. */}
        <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-2 empty:hidden", selection && "max-lg:hidden")}>
          {mode === "price" && scale ? (
            <PriceKey
              purpose={filters.purpose}
              scale={scale}
              withoutPlace={summary.prices.find((item) => item.purpose === filters.purpose)?.communitiesWithoutPlace ?? 0}
              onShowAll={showAll}
            />
          ) : null}
          {mode === "views" && view ? (
            <ViewKey views={summary.views} selected={view} sheetOpen={selection !== null} onSelect={layers.setView} onShowAll={showAll} />
          ) : null}
        </div>

        {!selection ? (
          <div className="flex flex-wrap justify-center gap-2 empty:hidden">
            {atDistrict ? (
              <Button asChild size="sm" className={floating}>
                <Link href={routes.creekHarbour()}>
                  <Building2 />
                  {messages.district3d.open}
                </Link>
              </Button>
            ) : null}
            {viewBounds ? (
              <Button asChild variant="secondary" size="sm" className={cn("text-foreground", floating)}>
                <Link href={`${routes.search}?bbox=${viewBounds.map((value) => value.toFixed(4)).join(",")}`}>
                  <Search />
                  {copy.searchArea}
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}

        {tilesFailed ? (
          <div
            role="status"
            className={cn("justify-self-start rounded-xl px-3 py-2 text-sm text-foreground", floating, legible)}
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
            key={selection.kind === "home" ? selection.id : (selection.location?.join() ?? chosen?.buildingId)}
            selection={selection}
            building={building}
            buildingLoading={buildingQuery.isLoading}
            filters={filters}
            onClose={() => select(null)}
            onFocusHome={focusHome}
            views={buildingViews.data}
            viewsLoading={buildingViews.isPending && building !== undefined}
            viewsFailed={buildingViews.isError}
            viewFloor={floor}
            onViewFloorChange={onViewFloorChange}
          />
        </div>
      ) : null}

      <LayersSheet
        open={layersOpen}
        onClose={() => setLayersOpen(false)}
        hasHomes={summary.homes > 0}
        filters={filters}
        onFiltersChange={setFilters}
      />
    </div>
  );
}
