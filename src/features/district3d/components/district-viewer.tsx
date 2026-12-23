"use client";

import { Hand, Moon, Rotate3d, Sun, Sunset } from "lucide-react";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { district } from "@/entities/catalogue/lib/district";
import type { Building } from "@/entities/catalogue/types";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { BackButton } from "@/shared/layout/back-button";
import { localProjection, pointInRing } from "@/shared/lib/geo";
import { liquidItem } from "@/shared/lib/liquid";
import { cn } from "@/shared/lib/utils";
import type { Insets } from "@/shared/three/camera-pilot";
import { Button } from "@/shared/ui/button";
import { GlassPlate } from "@/shared/ui/glass";
import { LiquidGroup } from "@/shared/ui/liquid-group";
import { segmentedItemVariants, segmentedListClass } from "@/shared/ui/segmented";
import { ShareButton } from "@/shared/ui/share-button";

import { closeUp, dragModes, moodNames, viewpointNames, viewpoints, type DragMode, type MoodName, type Viewpoint } from "../lib/choices";
import type { Block } from "../lib/site";
import { DistrictPanel, type DistrictArea, type Named, type Selected } from "./district-panel";

const copy = messages.district3d;
const dragIcons = { move: Hand, turn: Rotate3d } as const;
const moodIcons = { day: Sun, sunset: Sunset, night: Moon } as const;

function SceneLoading() {
  return (
    <div role="status" className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
      <span className="animate-pulse">{copy.loading}</span>
    </div>
  );
}

const DistrictScene = dynamic(() => import("./district-scene").then((module) => module.DistrictScene), {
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

/** From this width the panel is beside the model instead of under it. */
const BESIDE = "(min-width: 64rem)";
const floating = "pointer-events-auto relative isolate shadow-lg shadow-black/15";
const { toMetres } = localProjection(district.origin);

/** Whether a block is (part of) a catalogue building: the same name, or the building's point lies in it. */
const belongs = (building: Building, block: Block) =>
  block.status !== "planned" &&
  (block.name === building.name || pointInRing(toMetres(building.location), block.ring));

const tallest = (blocks: Block[]) => blocks.reduce<Block | null>((best, block) => (best && best.top >= block.top ? best : block), null);

/** The tallest tower of a catalogue building. */
const blockOf = (building: Building, blocks: Block[]) =>
  tallest(blocks.filter((block) => belongs(building, block)));

/**
 * Creek Harbour in 3D (ADR-023): the island and Creek Beach fill the screen,
 * with the founder's pictures as places to look from and as lights. The scene
 * only draws; what is known about the buildings is in the panel.
 */
export function DistrictViewer({
  buildings,
  areas,
  initialBuildingId,
}: {
  buildings: Building[];
  areas: DistrictArea[];
  initialBuildingId?: string;
}) {
  const [mood, setMood] = useState<MoodName>("day");
  const [flight, setFlight] = useState<{ view: Viewpoint; key: number }>({ view: viewpoints.island, key: 0 });
  const [drag, setDrag] = useState<DragMode>("move");
  const [northKey, setNorthKey] = useState(0);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [insets, setInsets] = useState<Insets | null>(null);
  const [visit, setVisit] = useState(0);
  const panelRef = useRef<HTMLElement>(null);
  const needleRef = useRef<SVGSVGElement>(null);
  const opened = useRef(false);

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

  const fly = useCallback((view: Viewpoint) => setFlight(({ key }) => ({ view, key: key + 1 })), []);

  const onHeading = useCallback((degrees: number) => {
    if (needleRef.current) needleRef.current.style.transform = `rotate(${-degrees}deg)`;
  }, []);

  const onReady = useCallback(
    (all: Block[]) => {
      setBlocks(all);
      // A building named in the link is picked out once, not on every return.
      if (opened.current) return;
      opened.current = true;
      const building = buildings.find((item) => item.id === initialBuildingId);
      if (!building) return;
      const block = blockOf(building, all);
      setSelected({ block, building });
      if (block) fly(closeUp(block));
    },
    [buildings, fly, initialBuildingId],
  );

  // Catalogue buildings, and towers OpenStreetMap names that the catalogue does not have.
  const named = useMemo((): Named[] => {
    const known = buildings.map((building) => ({ name: building.name, building, block: blockOf(building, blocks) }));
    const names = new Set(blocks.flatMap((block) => (block.name && block.height && block.place !== "district" ? [block.name] : [])));
    const others = [...names]
      .filter((name) => !buildings.some((building) => building.name === name))
      .map((name) => ({ name, building: null, block: tallest(blocks.filter((block) => block.name === name)) }));
    return [...known, ...others].sort((a, b) => a.name.localeCompare(b.name));
  }, [blocks, buildings]);

  const onSelect = useCallback(
    (block: Block | null) =>
      setSelected(block && { block, building: buildings.find((building) => belongs(building, block)) ?? null }),
    [buildings],
  );

  function show({ block, building }: Named) {
    setSelected({ block, building });
    if (block) fly(closeUp(block));
  }

  return (
    <div className="relative h-dvh overflow-hidden bg-[var(--model-haze)] text-foreground">
      <div className="absolute inset-0">
        <SceneBoundary>
          {insets ? (
            <DistrictScene
              key={visit}
              label={copy.canvasLabel}
              mood={mood}
              flight={flight}
              drag={drag}
              northKey={northKey}
              insets={insets}
              selected={selected?.block ?? null}
              onSelect={onSelect}
              onHeading={onHeading}
              onReady={onReady}
            />
          ) : (
            <SceneLoading />
          )}
        </SceneBoundary>
      </div>

      {/* Way back, name and light. */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 px-3 pt-safe lg:pe-[27rem]">
        <div className={cn(floating, "flex items-center gap-1 rounded-full")}>
          <GlassPlate material="sheet" />
          <BackButton fallbackHref={routes.map} className="relative ms-0" />
          <div className="relative min-w-0 py-1">
            <h1 className="font-display text-xl leading-tight sm:text-2xl">{copy.title}</h1>
            <p className="text-xs">{copy.subtitle}</p>
          </div>
          <ShareButton title={copy.title} path={routes.creekHarbour(selected?.building?.id)} className="relative" />
        </div>
        <LiquidGroup role="group" aria-label={copy.moodLabel} track draggable className={cn(segmentedListClass, floating, "bg-background/80")}>
          {moodNames.map((name) => {
            const Icon = moodIcons[name];
            return (
              <button
                key={name}
                type="button"
                aria-pressed={mood === name}
                {...liquidItem(mood === name)}
                onClick={() => setMood(name)}
                className={cn(segmentedItemVariants({ selected: mood === name }), "gap-1.5 px-3")}
              >
                <Icon aria-hidden className="size-4" />
                {copy.moods[name]}
              </button>
            );
          })}
        </LiquidGroup>
      </header>

      {/* The space the panel leaves: how to move, then places to look from, along its edge. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[38dvh] flex flex-col lg:end-[25rem] lg:bottom-3">
        <div className="flex items-center justify-end gap-2 px-3">
          <LiquidGroup role="group" aria-label={copy.dragLabel} track draggable className={cn(segmentedListClass, floating, "bg-background/80")}>
            {dragModes.map((mode) => {
              const Icon = dragIcons[mode];
              return (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={drag === mode}
                  {...liquidItem(drag === mode)}
                  onClick={() => setDrag(mode)}
                  className={cn(segmentedItemVariants({ selected: drag === mode }), "gap-1.5 px-3")}
                >
                  <Icon aria-hidden className="size-4" />
                  {copy.drag[mode]}
                </button>
              );
            })}
          </LiquidGroup>
          <button
            type="button"
            aria-label={copy.compass}
            title={copy.compass}
            onClick={() => setNorthKey((key) => key + 1)}
            className={cn(floating, "grid size-11 shrink-0 place-items-center rounded-full bg-background/80")}
          >
            <GlassPlate material="control" />
            <svg ref={needleRef} viewBox="0 0 44 44" aria-hidden className="relative size-9">
              <path d="M22 7 l5 15 h-10 z" className="fill-primary" />
              <path d="M22 37 l5 -15 h-10 z" className="fill-foreground/40" />
            </svg>
          </button>
        </div>
        <ul
          aria-label={copy.viewsLabel}
          className="pointer-events-auto flex min-w-0 gap-2 overflow-x-auto px-3 py-3 [scrollbar-width:none]"
        >
          {viewpointNames.map((name) => (
            <li key={name} className="shrink-0">
              <Button type="button" variant="secondary" size="sm" onClick={() => fly(viewpoints[name])}>
                {copy.views[name]}
              </Button>
            </li>
          ))}
        </ul>
      </div>

      <aside
        ref={panelRef}
        aria-label={copy.panelLabel}
        className="absolute inset-x-0 bottom-0 isolate flex h-[38dvh] flex-col rounded-t-3xl shadow-2xl shadow-black/25 lg:inset-x-auto lg:end-4 lg:top-4 lg:bottom-4 lg:h-auto lg:w-96 lg:rounded-3xl"
      >
        <GlassPlate material="sheet" />
        <DistrictPanel
          // A new building starts at the top of the panel.
          key={selected?.block?.key ?? selected?.building?.id ?? "none"}
          selected={selected}
          named={named}
          areas={areas}
          onShow={show}
          onClose={() => setSelected(null)}
        />
      </aside>
    </div>
  );
}
