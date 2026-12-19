"use client";

import { Box, Eye, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { GlassPlate } from "@/components/ui/glass";
import { PropertyCard } from "@/features/listings/components/property-card";
import { PropertyRow } from "@/features/listings/components/property-row";
import { formatFacing } from "@/features/listings/lib/format";
import type { BuildingSummary, Property, SearchFilters } from "@/features/listings/types";
import { messages } from "@/i18n";
import type { LngLat } from "@/lib/geo";
import { cn } from "@/lib/utils";

import { useBuildingProperties, usePropertiesById } from "../hooks/use-map-data";
import type { MapSelection, MapView } from "../types";

const copy = messages.map.sheet;

function HomesList({
  properties,
  onShowView,
}: {
  properties: Property[];
  /** When set, apartments with a known facing get a button that singles out their view. */
  onShowView?: (propertyId: string) => void;
}) {
  return (
    <ul className="-mx-2 grid gap-1">
      {properties.map((property) => (
        // min-w-0: grid items otherwise grow to fit the title instead of truncating it.
        <li key={property.id} className="flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">
            <PropertyRow property={property} />
          </div>
          {onShowView && property.facing !== undefined ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={messages.map.unit.showView(property.unitNumber)}
              title={messages.map.unit.showView(property.unitNumber)}
              onClick={() => onShowView(property.id)}
              className="shrink-0 text-signal"
            >
              <Eye />
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** The apartment whose view cone is singled out, above the rest of the list. */
function FocusedHome({ property }: { property: Property }) {
  const facing = formatFacing(property);
  return (
    <div className="mb-5">
      <p className="mb-2 text-sm font-semibold text-foreground">
        {messages.map.unit.label(property.unitNumber, property.floor ?? 0)}
      </p>
      <PropertyCard property={property} compact sizes="(min-width: 640px) 420px, 100vw" />
      {facing ? (
        <p className="mt-2 flex items-center gap-2 text-sm text-foreground">
          <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
          {facing}
        </p>
      ) : null}
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label={copy.loading} className="grid gap-2">
      {[0, 1].map((key) => (
        <div key={key} className="h-20 animate-pulse rounded-2xl bg-raised" />
      ))}
    </div>
  );
}

function HomeContent({ id }: { id: string }) {
  const { data } = usePropertiesById([id]);
  const property = data?.[0];
  if (!property) return <Loading />;
  return <PropertyCard property={property} compact sizes="(min-width: 640px) 420px, 100vw" />;
}

function HomesContent({ ids }: { ids: string[] }) {
  const { data } = usePropertiesById(ids);
  return (
    <>
      <h2 className="font-display text-[1.75rem] leading-tight text-foreground">
        {copy.homesHere(ids.length)}
      </h2>
      <div className="mt-3">{data ? <HomesList properties={data} /> : <Loading />}</div>
    </>
  );
}

function BuildingContent({
  building,
  heightMetres,
  location,
  filters,
  view,
  focusHomeId,
  onFocusHome,
  onViewIn3d,
}: {
  building?: BuildingSummary;
  heightMetres?: number;
  location: LngLat;
  filters: SearchFilters;
  view: MapView;
  focusHomeId?: string;
  onFocusHome: (propertyId: string) => void;
  onViewIn3d: (location: LngLat, heightMetres?: number) => void;
}) {
  const { data, isPending } = useBuildingProperties(building?.id, filters);
  const focused = data?.find((property) => property.id === focusHomeId);
  const others = focused ? data?.filter((property) => property.id !== focused.id) : data;
  const facts = [
    building?.areaName,
    building ? copy.floors(building.floors) : undefined,
    heightMetres ? copy.height(heightMetres) : undefined,
  ].filter(Boolean);

  return (
    <>
      <h2 className="font-display text-[1.75rem] leading-tight text-foreground">
        {building?.name ?? copy.building}
      </h2>
      {facts.length > 0 ? <p className="mt-1 text-sm text-muted-foreground">{facts.join(", ")}</p> : null}

      {view === "map" ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => onViewIn3d(location, heightMetres ?? building?.heightMetres)}
        >
          <Box />
          {copy.viewIn3d}
        </Button>
      ) : null}

      <div className="mt-4">
        {!building ? (
          <p className="text-sm text-pretty text-muted-foreground">{copy.noHomes}</p>
        ) : isPending ? (
          <Loading />
        ) : data && data.length > 0 ? (
          <>
            {focused ? <FocusedHome property={focused} /> : null}
            {others && others.length > 0 ? (
              <>
                <p className="mb-2 text-sm font-semibold text-foreground">
                  {focused ? messages.map.unit.otherHomes : copy.homesHere(data.length)}
                </p>
                <HomesList properties={others} onShowView={onFocusHome} />
              </>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-pretty text-muted-foreground">
            {building.homeCount > 0 ? copy.noMatches : copy.noHomes}
          </p>
        )}
      </div>
    </>
  );
}

/**
 * What was tapped on the map or in the 3D city: one home, a group of homes,
 * or a building. Non-modal, so the map stays usable behind it.
 */
export function SelectionSheet({
  selection,
  buildings,
  filters,
  view,
  onClose,
  onFocusHome,
  onViewIn3d,
  className,
}: {
  selection: MapSelection;
  buildings: BuildingSummary[];
  filters: SearchFilters;
  view: MapView;
  onClose: () => void;
  onFocusHome: (propertyId: string) => void;
  onViewIn3d: (location: LngLat, heightMetres?: number) => void;
  className?: string;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const focusHomeId = selection.kind === "building" ? selection.focusHomeId : undefined;

  // Singling out an apartment moves it to the top of the sheet; show it.
  useEffect(() => {
    if (!focusHomeId) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sheetRef.current?.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
  }, [focusHomeId]);

  // Glass (ADR-016): Glassy's slab on a wrapper that does not scroll, so the
  // glass stays put while the list scrolls inside it.
  return (
    <div
      className={cn(
        "pointer-events-auto relative isolate animate-rise-glass rounded-3xl shadow-2xl shadow-black/30",
        className,
      )}
    >
      <GlassPlate material="sheet" />
      <section
        ref={sheetRef}
        aria-label={copy.building}
        className="relative max-h-[min(46dvh,30rem)] overflow-y-auto overscroll-contain rounded-[inherit] p-4"
      >
        <Button
          type="button"
          variant="secondary"
          size="icon"
          aria-label={copy.close}
          onClick={onClose}
          className="absolute end-2 top-2 z-20 text-muted-foreground"
        >
          <X />
        </Button>

        {selection.kind === "home" ? (
          // Room above the card, so its heart and the close button don't overlap.
          <div className="pt-10">
            <HomeContent id={selection.id} />
          </div>
        ) : selection.kind === "homes" ? (
          <div className="pe-10">
            <HomesContent ids={selection.ids} />
          </div>
        ) : (
          <div className="pe-10">
            <BuildingContent
              building={buildings.find((building) => building.id === selection.buildingId)}
              heightMetres={selection.heightMetres}
              location={selection.location}
              filters={filters}
              view={view}
              focusHomeId={selection.focusHomeId}
              onFocusHome={onFocusHome}
              onViewIn3d={onViewIn3d}
            />
          </div>
        )}
      </section>
    </div>
  );
}
