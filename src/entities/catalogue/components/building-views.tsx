"use client";

import { useId, useMemo, useState } from "react";

import type { BuildingSide, BuildingViews, View } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";
import { localProjection, ringCentroid, type LngLat, type Ring } from "@/shared/lib/geo";
import { cn } from "@/shared/lib/utils";

import { formatDay } from "../lib/format";
import { defaultFloor, mainView, viewKindColor, viewsFromFloor } from "../lib/views";

const copy = messages.building.views;

const SIZE = 220;
const PAD = 52;
const WEDGE = 46;
/** Server and browser can differ in the last digit of a sine, which React reports as a mismatch. */
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The building's outline seen from above, north up, with a wedge on every
 * side: coloured by its main view open from the chosen floor, grey where
 * buildings in front block everything.
 */
function Compass({
  name,
  outline,
  views,
  floor,
}: {
  name: string;
  outline: Ring | null;
  views: BuildingViews;
  floor: number;
}) {
  const shape = useMemo(() => {
    const anchors = views.sides.map((side) => side.at as LngLat);
    const points = outline && outline.length > 2 ? outline : anchors;
    if (points.length === 0) return null;
    const projection = localProjection(ringCentroid(points));
    const metres = points.map(projection.toMetres);
    const extent = Math.max(1, ...metres.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))));
    const scale = (SIZE / 2 - PAD) / extent;
    const toSvg = ([x, y]: [number, number]) => [round(SIZE / 2 + x * scale), round(SIZE / 2 - y * scale)] as const;
    return {
      path: outline && outline.length > 2 ? metres.map((p) => toSvg(p).join(",")).join(" ") : null,
      anchors: anchors.map((point) => toSvg(projection.toMetres(point))),
    };
  }, [outline, views.sides]);
  if (!shape) return null;

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={copy.compassLabel(name)} className="h-56 w-full">
      <text x={SIZE / 2} y={12} textAnchor="middle" className="fill-muted-foreground text-[11px] font-semibold">
        N
      </text>
      <path d={`M ${SIZE / 2} 16 l -4 8 h 8 z`} className="fill-muted-foreground" />
      {views.sides.map((side, index) => {
        const main = mainView(viewsFromFloor(side, floor));
        const [x, y] = shape.anchors[index];
        const half = (views.halfAngleDegrees * Math.PI) / 180;
        const facing = (side.bearing * Math.PI) / 180;
        const tip = (angle: number) => [round(x + Math.sin(angle) * WEDGE), round(y - Math.cos(angle) * WEDGE)].join(",");
        return (
          <path
            key={`${side.bearing}-${index}`}
            d={`M ${x},${y} L ${tip(facing - half)} A ${WEDGE} ${WEDGE} 0 0 1 ${tip(facing + half)} Z`}
            fill={main ? viewKindColor[main.kind] : "currentColor"}
            className={main ? "opacity-80" : "text-muted-foreground opacity-25"}
          />
        );
      })}
      {shape.path ? (
        <polygon points={shape.path} className="fill-card stroke-foreground" strokeWidth={1.5} />
      ) : null}
    </svg>
  );
}

function ViewLine({ view, floor }: { view: View; floor: number }) {
  const sure = view.confidence !== "not_sure";
  return (
    <li className="grid grid-cols-1 gap-0.5 py-2">
      <span className="flex items-center gap-2 text-foreground">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: viewKindColor[view.kind] }} />
        <span className="min-w-0 truncate font-medium">
          {view.kind === "sea" || view.name === "Water" || view.name === "Park" ? copy.kinds[view.kind] : view.name}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">{copy.away(view.distanceMetres)}</span>
      </span>
      <span className={cn("ps-4.5 text-sm", view.clearFromFloor <= floor ? "text-foreground" : "text-muted-foreground")}>
        {sure ? copy.fromFloor(view.clearFromFloor) : copy.atLeastFloor(view.clearFromFloor)}
        {" · "}
        <span className={sure ? "text-muted-foreground" : "font-semibold text-signal"}>
          {copy.confidence[view.confidence]}
        </span>
      </span>
      {!sure && view.unknownHeightsInWay > 0 ? (
        <span className="ps-4.5 text-xs text-muted-foreground">{copy.unknownHeights(view.unknownHeightsInWay)}</span>
      ) : null}
    </li>
  );
}

/** One side: what it looks at from this floor, then what opens higher up. */
export function SideCard({
  side,
  floor,
  active = false,
  children,
}: {
  side: BuildingSide;
  floor: number;
  active?: boolean;
  /** An action for this side, under its views. */
  children?: React.ReactNode;
}) {
  const open = viewsFromFloor(side, floor);
  const later = side.views.filter((view) => view.clearFromFloor > floor);
  return (
    <li className={cn("rounded-2xl border bg-card p-3", active ? "border-primary" : "border-border")}>
      <p className="text-sm font-semibold text-foreground">
        {copy.facing(copy.directions[side.facing] ?? side.facing)}
        <span className="ms-2 font-normal text-muted-foreground">{side.bearing}°</span>
      </p>
      {side.views.length === 0 ? (
        <p className="mt-1 text-sm text-muted-foreground">{copy.nothing}</p>
      ) : (
        <ul className="divide-y divide-border">
          {open.length === 0 ? <li className="py-2 text-sm text-muted-foreground">{copy.nothingFromFloor}</li> : null}
          {[...open, ...later].map((view) => (
            <ViewLine key={`${view.kind}-${view.name}`} view={view} floor={floor} />
          ))}
        </ul>
      )}
      {children}
    </li>
  );
}

/**
 * What a building's sides look at (backend BE-029). With `floor` and
 * `onFloorChange` the floor is shared with the map; otherwise it is local.
 */
export function BuildingViewsPanel({
  name,
  outline,
  views,
  floor: controlledFloor,
  onFloorChange,
  compact = false,
}: {
  name: string;
  outline: Ring | null;
  views: BuildingViews;
  floor?: number;
  onFloorChange?: (floor: number) => void;
  compact?: boolean;
}) {
  const [localFloor, setLocalFloor] = useState(() => defaultFloor(views));
  const floor = controlledFloor ?? localFloor;
  const setFloor = onFloorChange ?? setLocalFloor;
  const sliderId = useId();
  const sides = [...views.sides].sort((a, b) => a.bearing - b.bearing);

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className={cn("grid items-center gap-4", !compact && "sm:grid-cols-[14rem_1fr]")}>
        {compact ? null : <Compass name={name} outline={outline} views={views} floor={floor} />}
        <div className="grid grid-cols-1 gap-2">
          <label htmlFor={sliderId} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-semibold text-foreground">{copy.floorLabel}</span>
            <span className="text-muted-foreground">{copy.floorValue(floor, views.floors)}</span>
          </label>
          <input
            id={sliderId}
            type="range"
            min={1}
            max={views.floors}
            step={1}
            value={floor}
            onChange={(event) => setFloor(Number(event.target.value))}
            className="h-12 w-full accent-primary"
          />
          <p className="text-xs text-pretty text-muted-foreground">
            {copy.floorsSource[views.floorsSource] ?? ""} {copy.calculatedOn(formatDay(views.calculatedOn))}
          </p>
        </div>
      </div>
      <ul className={cn("grid gap-2", !compact && "sm:grid-cols-2")}>
        {sides.map((side, index) => (
          <SideCard key={`${side.bearing}-${index}`} side={side} floor={floor} />
        ))}
      </ul>
    </div>
  );
}
