"use client";

import type { CesiumWidget, ScreenSpaceEventHandler } from "cesium";
import { useEffect, useRef, useState } from "react";

import type { AreaSummary, BuildingSummary, ListingPurpose } from "@/features/listings/types";
import { messages } from "@/i18n";
import type { LngLat } from "@/lib/geo";

import { readMapPalette, type MapPalette } from "../../lib/map-palette";
import type { BuildingFocus } from "../../lib/unit-geometry";
import type { CityFlyTarget, MapCamera } from "../../types";
import { resolveCityProvider } from "../config";
import { applyMapCamera, flyToLocation, pickLocation, readMapCamera } from "../lib/city-camera";
import { HOME_MARKER_PREFIX, createCityOverlays, type CityOverlays } from "../lib/city-overlays";
import { loadCesium, type Cesium } from "../lib/cesium-loader";
import { UNIT_MARKER_PREFIX, createUnitOverlays, type UnitOverlays } from "../lib/unit-overlays";
import { cityProviders, type CityLayer } from "../providers";

const copy = messages.city;

export interface CityBuildingTap {
  location: LngLat;
  buildingId?: string;
  heightMetres?: number;
}

export interface CityViewProps {
  initialCamera: MapCamera;
  areas: AreaSummary[];
  buildings: BuildingSummary[];
  /** Pins count homes for sale or to rent, following the Buy / Rent switch. */
  purpose: ListingPurpose;
  activeAreaId?: string;
  selectedBuildingLocation: LngLat | null;
  /** The selected building's listed apartments and their view cones (ADR-014). */
  buildingFocus: BuildingFocus | null;
  /** Changing this flies the camera there. */
  /** Where to fly: a building, or an exact camera (a focused apartment's view). */
  flyTarget: CityFlyTarget | null;
  onCameraChange: (camera: MapCamera) => void;
  onBuildingSelect: (tap: CityBuildingTap) => void;
  onUnitSelect: (propertyId: string) => void;
  onBackgroundTap: () => void;
}

type Status = "loading" | "ready" | "error";

interface Engine {
  Cesium: Cesium;
  widget: CesiumWidget;
  layer: CityLayer;
  overlays: CityOverlays;
  units: UnitOverlays;
  attribution: string;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Daylight scene: sky and haze over the satellite ground (ADR-013). */
function sceneColors(Cesium: Cesium, widget: CesiumWidget, palette: MapPalette) {
  widget.scene.backgroundColor = Cesium.Color.fromCssColorString("#bcd3e6");
  widget.scene.globe.baseColor = Cesium.Color.fromCssColorString(palette.land);
  widget.scene.requestRender();
}

/**
 * The streamed 3D city (CesiumJS). Loads Cesium on first use, picks the data
 * provider from configuration (falling back to the keyless one), and draws
 * our own overlays on top. Like the 2D map, it reports taps and camera moves
 * up and takes selection and focus as props.
 */
export function CityView({
  initialCamera,
  areas,
  buildings,
  purpose,
  activeAreaId,
  selectedBuildingLocation,
  buildingFocus,
  flyTarget,
  onCameraChange,
  onBuildingSelect,
  onUnitSelect,
  onBackgroundTap,
}: CityViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const creditsRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [attribution, setAttribution] = useState("");
  const [attempt, setAttempt] = useState(0);

  const handlers = useRef({ onCameraChange, onBuildingSelect, onUnitSelect, onBackgroundTap });
  useEffect(() => {
    handlers.current = { onCameraChange, onBuildingSelect, onUnitSelect, onBackgroundTap };
  });

  // Read once at start-up; later changes arrive through the effects below.
  const startup = useRef({ initialCamera, areas, buildings, purpose, activeAreaId });

  useEffect(() => {
    const container = containerRef.current;
    const credits = creditsRef.current;
    if (!container || !credits) return;

    let disposed = false;
    let handler: ScreenSpaceEventHandler | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let widget: CesiumWidget | null = null;

    async function start() {
      const Cesium = await loadCesium();
      if (disposed || !container || !credits) return;

      // Always light (ADR-013): the wrapper pins data-theme="light".
      const palette = readMapPalette(container);
      widget = new Cesium.CesiumWidget(container, {
        baseLayer: false,
        skyBox: false,
        skyAtmosphere: new Cesium.SkyAtmosphere(),
        scene3DOnly: true,
        creditContainer: credits,
        // Render only when something changes: a still city costs no battery.
        requestRenderMode: true,
        maximumRenderTimeChange: Number.POSITIVE_INFINITY,
      });
      const { scene } = widget;
      scene.globe.showGroundAtmosphere = false;
      scene.globe.enableLighting = false;
      scene.screenSpaceCameraController.minimumZoomDistance = 60;
      scene.screenSpaceCameraController.maximumZoomDistance = 80_000;
      sceneColors(Cesium, widget, palette);

      const { initialCamera, areas, buildings, purpose, activeAreaId } = startup.current;
      const homeBuildings = buildings.filter((building) => building.homeCount > 0);
      const context = {
        Cesium,
        widget,
        palette,
        homeBuildings: homeBuildings.map((building) => building.location),
      };

      // A provider that fails (bad key, quota, network) falls back to the keyless city.
      let providerId = resolveCityProvider();
      let layer: CityLayer;
      try {
        layer = await cityProviders[providerId].load(context);
      } catch (error) {
        if (providerId === "osm") throw error;
        console.warn(`3D city provider "${providerId}" failed; using OpenStreetMap buildings.`, error);
        providerId = "osm";
        layer = await cityProviders.osm.load(context);
      }
      if (disposed) {
        layer.destroy();
        return;
      }

      const overlays = createCityOverlays(Cesium, widget, palette);
      const units = createUnitOverlays(Cesium, widget, palette);
      overlays.setHomeBuildings(homeBuildings, purpose);
      overlays.setCommunities(areas, activeAreaId);

      engineRef.current = {
        Cesium,
        widget,
        layer,
        overlays,
        units,
        attribution: cityProviders[providerId].attribution,
      };
      setAttribution(cityProviders[providerId].attribution);

      applyMapCamera(Cesium, widget, initialCamera);

      widget.camera.moveEnd.addEventListener(() => {
        if (!widget) return;
        const camera = readMapCamera(Cesium, widget);
        if (camera) handlers.current.onCameraChange(camera);
      });

      handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
      handler.setInputAction((event: { position: { x: number; y: number } }) => {
        if (!widget) return;
        const picked = scene.pick(new Cesium.Cartesian2(event.position.x, event.position.y));
        const pickedId = (picked as { id?: unknown } | undefined)?.id;

        if (typeof pickedId === "string" && pickedId.startsWith(UNIT_MARKER_PREFIX)) {
          handlers.current.onUnitSelect(pickedId.slice(UNIT_MARKER_PREFIX.length));
          return;
        }

        if (typeof pickedId === "string" && pickedId.startsWith(HOME_MARKER_PREFIX)) {
          const buildingId = pickedId.slice(HOME_MARKER_PREFIX.length);
          const building = buildings.find((item) => item.id === buildingId);
          if (building) {
            handlers.current.onBuildingSelect({ location: building.location, buildingId });
            return;
          }
        }

        const location = pickLocation(Cesium, widget, event.position);
        const identified = layer.identify(picked, location);
        if (identified) {
          handlers.current.onBuildingSelect({
            location: identified.location,
            heightMetres: identified.heightMetres,
          });
        } else {
          handlers.current.onBackgroundTap();
        }
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      resizeObserver = new ResizeObserver(() => {
        widget?.resize();
        widget?.scene.requestRender();
      });
      resizeObserver.observe(container);

      setStatus("ready");
    }

    start().catch((error: unknown) => {
      console.error(error);
      if (!disposed) setStatus("error");
    });

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      handler?.destroy();
      const engine = engineRef.current;
      engine?.units.destroy();
      engine?.overlays.destroy();
      engine?.layer.destroy();
      if (widget && !widget.isDestroyed()) widget.destroy();
      engineRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    const engine = engineRef.current;
    if (status !== "ready" || !engine) return;
    const highlighted = engine.layer.highlight(selectedBuildingLocation);
    engine.overlays.setMarker(highlighted ? null : selectedBuildingLocation);
  }, [status, selectedBuildingLocation]);

  useEffect(() => {
    const engine = engineRef.current;
    if (status !== "ready" || !engine) return;
    engine.overlays.setCommunities(areas, activeAreaId);
  }, [status, areas, activeAreaId]);

  useEffect(() => {
    const engine = engineRef.current;
    if (status !== "ready" || !engine) return;
    engine.overlays.setHomeBuildings(
      buildings.filter((building) => building.homeCount > 0),
      purpose,
    );
  }, [status, buildings, purpose]);

  useEffect(() => {
    const engine = engineRef.current;
    if (status !== "ready" || !engine) return;
    engine.units.set(buildingFocus);
  }, [status, buildingFocus]);

  useEffect(() => {
    const engine = engineRef.current;
    if (status !== "ready" || !engine || !flyTarget) return;
    if (flyTarget.camera) {
      applyMapCamera(engine.Cesium, engine.widget, flyTarget.camera, reducedMotion() ? 0 : 1.6);
      return;
    }
    flyToLocation(
      engine.Cesium,
      engine.widget,
      flyTarget.location,
      flyTarget.heightMetres,
      reducedMotion() ? 0 : 1.6,
    );
  }, [status, flyTarget]);

  return (
    <div data-theme="light" className="absolute inset-0 bg-background">
      <div
        ref={containerRef}
        role="region"
        aria-label={copy.canvasLabel}
        className="absolute inset-0 [&_.cesium-widget]:size-full [&_canvas]:outline-none"
      />

      {status === "loading" ? (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p role="status" className="rounded-full bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-lg shadow-black/20">
            {copy.loading}
          </p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="absolute inset-0 grid place-items-center px-safe">
          <div role="alert" className="max-w-sm rounded-2xl border border-border bg-card p-5 text-center">
            <p className="font-semibold text-foreground">{copy.errorTitle}</p>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">{copy.errorBody}</p>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                setAttempt((value) => value + 1);
              }}
              className="mt-4 inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              {messages.common.retry}
            </button>
          </div>
        </div>
      ) : null}

      {/* Data credits: required by every provider's licence, kept clear of the tab bar. */}
      <div className="pointer-events-none absolute start-3 bottom-[calc(var(--overlay-bottom,0px)+0.5rem)] z-10 flex max-w-[70%] flex-col items-start gap-1 rounded-lg bg-background/70 px-2 py-1 text-[0.6875rem] leading-tight text-muted-foreground backdrop-blur-sm">
        {attribution ? <p className="pointer-events-auto">{attribution}</p> : null}
        {/* Cesium's credit display positions itself absolutely; keep it in the flow. */}
        <div
          ref={creditsRef}
          className="pointer-events-auto [&_*]:static! [&_a]:underline [&_img]:inline [&_img]:h-4"
        />
      </div>
    </div>
  );
}
