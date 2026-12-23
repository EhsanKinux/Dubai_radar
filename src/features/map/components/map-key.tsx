"use client";

import { useEffect, useId, useRef, useState } from "react";

import type { PriceScale } from "@/entities/catalogue/lib/price-scale";
import type { ListingPurpose } from "@/entities/listings/types";
import type { MapView } from "@/shared/api/generated/model";
import { messages } from "@/shared/i18n";
import { liquidItem } from "@/shared/lib/liquid";
import { cn } from "@/shared/lib/utils";
import { chipVariants } from "@/shared/ui/chip";
import { GlassPlate } from "@/shared/ui/glass";
import { LiquidGroup } from "@/shared/ui/liquid-group";

import { viewTarget } from "../lib/map-key";
import type { ViewTarget } from "../types";

const copy = messages.map.key;
const number = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });

const viewName = ({ kind, name }: MapView) => name ?? copy.views[kind as keyof typeof copy.views] ?? kind;

/** The card both keys sit on, in glass (ADR-015). On phones its note waits behind a button: the map needs the room. */
function Key({
  title,
  note,
  onShowAll,
  className,
  children,
}: {
  title: string;
  note: string;
  onShowAll: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const noteId = useId();
  return (
    <div className={cn("pointer-events-auto relative isolate grid w-64 gap-2 justify-self-start rounded-2xl px-3 pt-2.5 pb-1", className)}>
      {/* Denser than a control: small text, over sea as dark as it gets. */}
      <GlassPlate material="sheet" />
      <p className="text-xs font-semibold text-foreground">{title}</p>
      {children}
      <p id={noteId} className={cn("text-xs text-pretty text-muted-foreground", !open && "max-lg:hidden")}>
        {note}
      </p>
      <div className="flex justify-between">
        <button type="button" onClick={onShowAll} className="h-11 text-sm font-semibold text-primary">
          {copy.showAll}
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={noteId}
          onClick={() => setOpen(!open)}
          className="h-11 min-w-11 text-sm font-semibold text-primary lg:hidden"
        >
          {open ? copy.lessInfo : copy.moreInfo}
        </button>
      </div>
    </div>
  );
}

/** What the price colours mean: the same ramp as the map, with its end values. */
export function PriceKey({
  purpose,
  scale,
  withoutPlace,
  onShowAll,
}: {
  purpose: ListingPurpose;
  scale: PriceScale;
  /** Communities with prices that no source places on the map. */
  withoutPlace: number;
  onShowAll: () => void;
}) {
  return (
    <Key title={copy.priceUnit[purpose]} note={copy.priceNote(withoutPlace)} onShowAll={onShowAll}>
      <div
        aria-hidden="true"
        className="h-2 rounded-full bg-linear-to-r from-map-price-low via-map-price-mid to-map-price-high rtl:bg-linear-to-l"
      />
      <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
        <span>{copy.upTo(number.format(scale.low))}</span>
        <span>{copy.from(number.format(scale.high))}</span>
      </div>
    </Key>
  );
}

/** Choose a view; every building that has it lights up. */
export function ViewKey({
  views,
  selected,
  sheetOpen,
  onSelect,
  onShowAll,
}: {
  views: MapView[];
  selected: MapView;
  /** The building sheet is open below: on a low window the card gives way. */
  sheetOpen: boolean;
  onSelect: (view: ViewTarget) => void;
  onShowAll: () => void;
}) {
  // The row scrolls on phones: the view in use must not wait outside it.
  const selectedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);
  return (
    <>
      <LiquidGroup
        as="ul"
        aria-label={copy.viewsLabel}
        // Edge to edge on phones, so the row shows that it scrolls.
        className="pointer-events-auto -mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0"
      >
        {views.map((view) => {
          const on = view === selected;
          return (
            <li key={viewTarget(view)}>
              <button
                ref={on ? selectedRef : undefined}
                type="button"
                aria-pressed={on}
                {...liquidItem(on)}
                onClick={() => onSelect(viewTarget(view))}
                className={cn(chipVariants({ selected: on }), !on && "bg-background/85 hover:bg-background")}
              >
                {viewName(view)}
              </button>
            </li>
          );
        })}
      </LiquidGroup>
      <Key
        title={copy.viewTitle(viewName(selected))}
        note={copy.viewNote}
        onShowAll={onShowAll}
        className={sheetOpen ? "[@media(max-height:57rem)]:hidden" : undefined}
      >
        <ul className="grid gap-1 text-sm text-foreground">
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-full bg-map-view-clear" />
            {copy.viewClear(selected.sure)}
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-full bg-map-view-unsure" />
            {copy.viewUnsure(selected.notSure)}
          </li>
        </ul>
      </Key>
    </>
  );
}
