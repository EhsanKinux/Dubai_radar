"use client";

import { Blocks, ChevronLeft, ChevronRight, Layers2, RotateCcw, X } from "lucide-react";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { defaultFloor, viewsFromFloor } from "@/entities/catalogue/lib/views";
import type { BuildingDetail, BuildingModel } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { BackButton } from "@/shared/layout/back-button";
import { localProjection, type LngLat } from "@/shared/lib/geo";
import { cn } from "@/shared/lib/utils";
import type { Insets, Lookout } from "@/shared/three/camera-pilot";
import { Button } from "@/shared/ui/button";
import { GlassPlate } from "@/shared/ui/glass";
import { ShareButton } from "@/shared/ui/share-button";

import { eyeHeight, toOutline, toStoreys } from "../lib/storeys";
import { FloorRail } from "./floor-rail";
import { ViewerPanel } from "./viewer-panel";

const copy = messages.building3d;

function SceneLoading() {
  return (
    <div role="status" className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
      <span className="animate-pulse">{copy.loading}</span>
    </div>
  );
}

const BuildingScene = dynamic(() => import("./building-scene").then((module) => module.BuildingScene), {
  ssr: false,
  loading: SceneLoading,
});

/** Keeps the information usable where WebGL is missing or fails. */
class SceneBoundary extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <p role="alert" className="absolute inset-x-6 top-1/4 mx-auto max-w-sm text-center text-pretty text-foreground">
        {copy.failed}
      </p>
    );
  }
}

/** Metres the window camera stands in front of the wall, clear of the floor plates. */
const WINDOW_REACH = 1.2;
/** Degrees the window camera may turn from straight out to face a landmark. */
const MAX_TURN = 55;
/** From this width the panel is beside the model instead of under it. */
const BESIDE = "(min-width: 64rem)";

const floating = "pointer-events-auto relative isolate shadow-lg shadow-black/15";

/**
 * One building in 3D (ADR-022): the model fills the screen; a scale picks the
 * floor, a panel says what is known. The scene only draws; every fact in it
 * comes from the API and is also in the panel. Without a recorded height the
 * building is its ground outline, and what needs floors is left out (ADR-024).
 */
export function BuildingViewer({
  building,
  model,
  initialFloor,
}: {
  building: BuildingDetail;
  model: BuildingModel;
  initialFloor?: number;
}) {
  const storeys = useMemo(() => toStoreys(model) ?? toOutline(model), [model]);
  const flat = storeys.floors === 0;
  const views = building.views ?? null;
  const floors = Math.max(1, storeys.floors);
  const [floor, setFloor] = useState(() =>
    Math.min(floors, Math.max(1, initialFloor ?? (views ? defaultFloor(views) : Math.round(floors / 2)))),
  );
  const [lifted, setLifted] = useState(false);
  const [around, setAround] = useState(true);
  const [side, setSide] = useState<number | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [insets, setInsets] = useState<Insets | null>(null);
  const [visit, setVisit] = useState(0);
  const panelRef = useRef<HTMLElement>(null);
  const needleRef = useRef<SVGSVGElement>(null);

  // What the panel covers, so the model is centred in the rest.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const beside = window.matchMedia(BESIDE);
    const measure = () => {
      const box = panel.getBoundingClientRect();
      if (box.width === 0) return;
      setInsets(beside.matches ? { end: box.width + 16, bottom: 0 } : { end: 0, bottom: box.height });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    beside.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      beside.removeEventListener("change", measure);
    };
  }, []);

  // A hidden route keeps its state but the canvas loses its WebGL context:
  // draw a fresh one when the page is shown again.
  useEffect(() => () => setVisit((count) => count + 1), []);

  const onHeading = useCallback((degrees: number) => {
    if (needleRef.current) needleRef.current.style.transform = `rotate(${-degrees}deg)`;
  }, []);

  const current = side === null ? undefined : views?.sides[side];
  const landmarkNames = useMemo(
    () =>
      current
        ? viewsFromFloor(current, floor)
            .filter((view) => view.kind === "landmark")
            .map((view) => view.name)
        : [],
    [current, floor],
  );
  const lookout = useMemo((): Lookout | null => {
    if (!current) return null;
    const [x, y] = localProjection(model.origin as LngLat).toMetres(current.at as LngLat);
    const facing = (current.bearing * Math.PI) / 180;
    // Turn to a landmark that is open from here: a phone is too narrow to
    // show it while facing straight out.
    const landmark = model.landmarks.find((item) => landmarkNames.includes(item.name));
    const aside = landmark
      ? (Math.atan2(landmark.at[0] - x, landmark.at[1] - y) * 180) / Math.PI - current.bearing
      : 0;
    const turned = ((((aside + 180) % 360) + 360) % 360) - 180;
    return {
      position: [
        x + Math.sin(facing) * WINDOW_REACH,
        eyeHeight(storeys, floor),
        -(y + Math.cos(facing) * WINDOW_REACH),
      ],
      bearing: current.bearing + Math.max(-MAX_TURN, Math.min(MAX_TURN, turned)),
    };
  }, [current, floor, landmarkNames, model.landmarks, model.origin, storeys]);

  const metres = Math.round((floor - 1) * storeys.metres);

  /** The next side clockwise (1) or anticlockwise (-1). */
  function turn(step: 1 | -1) {
    if (!views || side === null) return;
    const order = views.sides.map((_, index) => index).sort((a, b) => views.sides[a].bearing - views.sides[b].bearing);
    setSide(order[(order.indexOf(side) + step + order.length) % order.length]);
  }

  const directions = messages.building.views.directions;

  return (
    <div className="relative h-dvh overflow-hidden bg-[var(--model-haze)] text-foreground">
      <div className="absolute inset-0">
        <SceneBoundary>
          {insets ? (
            <BuildingScene
              key={visit}
              label={copy.canvasLabel(building.name)}
              name={building.name}
              model={model}
              storeys={storeys}
              views={views}
              floor={floor}
              lifted={lifted}
              showSurroundings={around}
              lookout={lookout}
              landmarkNames={landmarkNames}
              insets={insets}
              resetKey={resetKey}
              onPickFloor={setFloor}
              onHeading={onHeading}
            />
          ) : (
            <SceneLoading />
          )}
        </SceneBoundary>
      </div>

      {/* Name and way back. */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-3 px-3 pt-safe lg:pe-[27rem]">
        <div className={cn(floating, "shrink-0 rounded-full")}>
          <GlassPlate material="control" />
          <BackButton fallbackHref={routes.building(building.id)} className="ms-0" />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <h1 className="font-display text-[1.75rem] leading-[1.05] text-balance sm:text-[2.5rem]">{building.name}</h1>
          <p className="mt-0.5 text-sm">{building.areaName}</p>
        </div>
        <div className={cn(floating, "shrink-0 rounded-full")}>
          <GlassPlate material="control" />
          <ShareButton title={building.name} path={routes.building3d(building.id, flat ? undefined : floor)} />
        </div>
      </header>

      {/* The space the panel leaves: controls sit along its edges. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[44dvh] lg:end-[25rem] lg:bottom-0">
        {flat ? null : (
          <div className="absolute end-2 top-28 bottom-4 lg:end-6 lg:top-32 lg:bottom-28">
            <div className={cn(floating, "h-full max-h-[34rem] rounded-full")}>
              <GlassPlate material="control" />
              <FloorRail floors={floors} floor={floor} metres={metres} views={views} onFloorChange={setFloor} />
            </div>
          </div>
        )}

        {current ? (
          <div className="absolute inset-x-3 bottom-4 grid justify-items-center gap-2 pe-12 lg:bottom-6 lg:pe-20">
            <div className={cn(floating, "flex items-center gap-1 rounded-full p-1")}>
              <GlassPlate material="sheet" />
              <Button type="button" variant="ghost" size="icon" aria-label={copy.lookout.previous} onClick={() => turn(-1)}>
                <ChevronLeft className="rtl:rotate-180" />
              </Button>
              <p className="px-1 text-center text-sm font-semibold" aria-live="polite">
                {copy.lookout.title(directions[current.facing] ?? current.facing)}
                <span className="block text-xs font-normal text-muted-foreground">{copy.floor.short(floor)}</span>
              </p>
              <Button type="button" variant="ghost" size="icon" aria-label={copy.lookout.next} onClick={() => turn(1)}>
                <ChevronRight className="rtl:rotate-180" />
              </Button>
              <Button type="button" variant="ghost" size="icon" aria-label={copy.lookout.leave} onClick={() => setSide(null)}>
                <X />
              </Button>
            </div>
            <p className="max-w-sm rounded-xl bg-background/85 px-3 py-1 text-center text-xs text-pretty">
              {copy.lookout.note}
            </p>
          </div>
        ) : (
          <div className="absolute start-3 bottom-4 flex max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-1.5 sm:gap-2 lg:start-6 lg:bottom-6">
            {flat ? null : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-pressed={lifted}
                onClick={() => setLifted((value) => !value)}
                className="pointer-events-auto"
              >
                <Layers2 />
                {lifted ? copy.actions.close : copy.actions.open}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={around ? copy.actions.hideAround : copy.actions.showAround}
              title={around ? copy.actions.hideAround : copy.actions.showAround}
              onClick={() => setAround((value) => !value)}
              className={cn("pointer-events-auto", !around && "text-muted-foreground")}
            >
              <Blocks />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={copy.actions.reset}
              title={copy.actions.reset}
              onClick={() => setResetKey((value) => value + 1)}
              className="pointer-events-auto"
            >
              <RotateCcw />
            </Button>
            <svg ref={needleRef} viewBox="0 0 44 44" role="img" aria-label={copy.actions.compass} className="size-11">
              <path d="M22 7 l5 15 h-10 z" className="fill-primary" />
              <path d="M22 37 l5 -15 h-10 z" className="fill-foreground/30" />
            </svg>
            {lifted ? (
              <p className="w-full max-w-xs rounded-xl bg-background/85 px-3 py-1 text-xs text-pretty">
                {copy.openedNote(floor)}
              </p>
            ) : null}
          </div>
        )}
      </div>

      <aside
        ref={panelRef}
        aria-label={copy.panelLabel}
        className="absolute inset-x-0 bottom-0 isolate flex h-[44dvh] flex-col rounded-t-3xl shadow-2xl shadow-black/25 lg:inset-x-auto lg:end-4 lg:top-4 lg:bottom-4 lg:h-auto lg:w-96 lg:rounded-3xl"
      >
        <GlassPlate material="sheet" />
        <ViewerPanel
          building={building}
          model={model}
          flat={flat}
          floor={floor}
          metres={metres}
          lookoutSide={side}
          onLookOut={setSide}
        />
      </aside>
    </div>
  );
}
