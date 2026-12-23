"use client";

import { viewKindColor } from "@/entities/catalogue/lib/views";
import type { BuildingViews } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";

const copy = messages.building3d.floor;

interface Mark {
  floor: number;
  kind: string;
  name: string;
}

/** Where each view first opens, on any side. */
function openings(views: BuildingViews): Mark[] {
  const lowest = new Map<string, Mark>();
  for (const side of views.sides) {
    for (const view of side.views) {
      const key = `${view.kind}-${view.name}`;
      const known = lowest.get(key);
      if (!known || view.clearFromFloor < known.floor) {
        const name = view.kind === "landmark" ? view.name : messages.building.views.kinds[view.kind];
        lowest.set(key, { floor: view.clearFromFloor, kind: view.kind, name });
      }
    }
  }
  return [...lowest.values()].filter((mark) => mark.floor > 1);
}

/**
 * The building's elevation scale, like the one beside an architect's section:
 * drag it to choose a floor; coloured marks show where each view opens.
 */
export function FloorRail({
  floors,
  floor,
  metres,
  views,
  onFloorChange,
}: {
  floors: number;
  floor: number;
  /** Height of the chosen floor above the ground. */
  metres: number;
  views: BuildingViews | null;
  onFloorChange: (floor: number) => void;
}) {
  const at = (value: number) => `${((value - 1) / Math.max(1, floors - 1)) * 100}%`;
  return (
    <div className="flex h-full flex-col items-center gap-1 py-2 text-foreground">
      <span aria-hidden="true" className="text-xs font-semibold tabular-nums">
        {floors}
      </span>
      <div className="relative min-h-0 w-11 flex-1">
        <input
          type="range"
          min={1}
          max={floors}
          step={1}
          value={floor}
          aria-label={copy.label}
          aria-orientation="vertical"
          aria-valuetext={copy.value(floor, metres)}
          onChange={(event) => onFloorChange(Number(event.target.value))}
          className="peer absolute inset-0 m-0 h-full w-full cursor-pointer touch-none opacity-0 [direction:rtl] [writing-mode:vertical-lr]"
        />
        {/* The drawn scale runs between the centres of the thumb's end positions. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 inset-y-3">
          <div className="absolute inset-y-0 start-1/2 w-1 -translate-x-1/2 rounded-full bg-foreground/15 rtl:translate-x-1/2">
            <div className="absolute inset-x-0 bottom-0 rounded-full bg-primary" style={{ height: at(floor) }} />
          </div>
          {(views ? openings(views) : []).map((mark) => (
            <span
              key={`${mark.kind}-${mark.name}`}
              className="absolute start-0.5 h-1 w-3 translate-y-1/2 rounded-full"
              style={{ bottom: at(mark.floor), background: viewKindColor[mark.kind] }}
            />
          ))}
          <span
            className="absolute start-1/2 size-6 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white bg-primary shadow-md shadow-black/25 rtl:translate-x-1/2"
            style={{ bottom: at(floor) }}
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full outline-ring peer-focus-visible:outline-2"
        />
      </div>
      <span aria-hidden="true" className="text-xs font-semibold tabular-nums">
        1
      </span>
    </div>
  );
}
