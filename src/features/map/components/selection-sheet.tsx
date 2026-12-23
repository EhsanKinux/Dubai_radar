"use client";

import { Box, Building2, Eye, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { BuildingViewsPanel } from "@/entities/catalogue/components/building-views";
import { isInDistrict } from "@/entities/catalogue/lib/district";
import { PropertyCard } from "@/entities/listings/components/property-card";
import { PropertyRow } from "@/entities/listings/components/property-row";
import { formatFacing } from "@/entities/listings/lib/format";
import type { Property, SearchFilters } from "@/entities/listings/types";
import { SaveButton } from "@/entities/saved/components/save-button";
import { savedMapBuilding } from "@/entities/saved/lib/items";
import type { MapBuilding, MapPrice } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { useCloseRequest } from "@/shared/hooks/use-close-request";
import { useDragDown } from "@/shared/hooks/use-drag-down";
import { messages } from "@/shared/i18n";
import type { LngLat } from "@/shared/lib/geo";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { GlassPlate } from "@/shared/ui/glass";
import { SheetGrabber } from "@/shared/ui/sheet-grabber";

import { useBuildingProperties, usePropertiesById, type BuildingViewsAnswer } from "../hooks/use-map-data";
import type { MapSelection } from "../types";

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

/** What the building's sides look at, with the floor shared with the map's cones. */
function ViewsSection({
  name,
  views,
  loading,
  failed,
  floor,
  onFloorChange,
}: {
  name: string;
  views?: BuildingViewsAnswer;
  loading: boolean;
  failed: boolean;
  floor?: number;
  onFloorChange: (floor: number) => void;
}) {
  const viewsCopy = messages.map.buildingViews;
  return (
    <section aria-label={viewsCopy.title} className="mt-4 grid gap-2">
      <p className="text-sm font-semibold text-foreground">{viewsCopy.title}</p>
      {loading ? (
        <div role="status" aria-label={viewsCopy.loading} className="h-20 animate-pulse rounded-2xl bg-raised" />
      ) : failed ? (
        <p role="alert" className="text-sm text-muted-foreground">{viewsCopy.failed}</p>
      ) : views === "signed-out" ? (
        <p className="text-sm text-muted-foreground">{viewsCopy.signIn}</p>
      ) : views?.views ? (
        <BuildingViewsPanel
          name={name}
          outline={views.outline}
          views={views.views}
          floor={floor}
          onFloorChange={onFloorChange}
          compact
        />
      ) : (
        <p className="text-sm text-muted-foreground">{viewsCopy.none}</p>
      )}
    </section>
  );
}

const number = new Intl.NumberFormat("en-AE", { maximumFractionDigits: 0 });

/** Its registered prices, as the map colours them. */
function Prices({ building }: { building: MapBuilding }) {
  const lines = (["buy", "rent"] as const).flatMap((purpose) => {
    const price: MapPrice | null | undefined = building[purpose];
    return price ? [{ purpose, text: copy.price[purpose](number.format(price.aedPerSqft), price.recordCount) }] : [];
  });
  if (lines.length === 0) return null;
  return (
    <ul className="mt-1 text-sm text-muted-foreground">
      {lines.map(({ purpose, text }) => (
        <li key={purpose}>{text}</li>
      ))}
    </ul>
  );
}

/** Taller than any real storey: the floor count belongs to something else. */
const MAX_STOREY_METRES = 12;

function BuildingContent({
  building,
  loading,
  heightMetres,
  location,
  filters,
  focusHomeId,
  onFocusHome,
  views,
  viewsLoading,
  viewsFailed,
  viewFloor,
  onViewFloorChange,
}: {
  building?: MapBuilding;
  /** Still looking up which building this is. */
  loading: boolean;
  heightMetres?: number;
  location?: LngLat;
  filters: SearchFilters;
  focusHomeId?: string;
  onFocusHome: (propertyId: string) => void;
  views?: BuildingViewsAnswer;
  viewsLoading: boolean;
  viewsFailed: boolean;
  viewFloor?: number;
  onViewFloorChange: (floor: number) => void;
}) {
  const { data, isPending } = useBuildingProperties(building?.id, filters);
  const focused = data?.find((property) => property.id === focusHomeId);
  const others = focused ? data?.filter((property) => property.id !== focused.id) : data;
  // A podium's floor count is sometimes recorded for the whole tower: the
  // calculated floors win, and a count that contradicts the height is left out.
  const known = views && views !== "signed-out" ? views.views?.floors : undefined;
  const recorded = building?.floors && (heightMetres ?? 0) / building.floors <= MAX_STOREY_METRES ? building.floors : undefined;
  const floors = known ?? recorded;
  const facts = [
    building?.areaName,
    floors ? copy.floors(floors) : undefined,
    heightMetres ? copy.height(heightMetres) : undefined,
  ].filter(Boolean);

  if (loading) return <Loading />;
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-[1.75rem] leading-tight text-foreground">
            {building?.name ?? copy.building}
          </h2>
          {facts.length > 0 ? <p className="mt-1 text-sm text-muted-foreground">{facts.join(", ")}</p> : null}
        </div>
        {building ? <SaveButton item={savedMapBuilding(building)} className="-mt-1" /> : null}
      </div>
      {building ? <Prices building={building} /> : null}

      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {/* The main way on: every building we know has a 3D page (ADR-024). */}
        {building ? (
          <Button asChild className="w-full">
            <Link href={routes.building3d(building.id, viewFloor)}>
              <Box />
              {messages.building3d.open}
            </Link>
          </Button>
        ) : null}
        {building ? (
          <Button asChild variant="secondary" size="sm">
            <Link href={routes.building(building.id)}>
              <Building2 />
              {copy.buildingPage}
            </Link>
          </Button>
        ) : null}
        {location && isInDistrict(location) ? (
          <Button asChild variant="secondary" size="sm">
            <Link href={routes.creekHarbour(building?.id)}>
              <Building2 />
              {messages.district3d.open}
            </Link>
          </Button>
        ) : null}
      </div>

      {building ? (
        <ViewsSection
          name={building.name}
          views={views}
          loading={viewsLoading}
          failed={viewsFailed}
          floor={viewFloor}
          onFloorChange={onViewFloorChange}
        />
      ) : null}

      <div className="mt-4">
        {!building ? (
          <p className="text-sm text-pretty text-muted-foreground">{copy.unnamed}</p>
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
            {filters.type || filters.bedrooms !== undefined ? copy.noMatches : copy.noHomes}
          </p>
        )}
      </div>
    </>
  );
}

/**
 * What was tapped on the map: one home, a group of homes, or a building.
 * Non-modal, so the map stays usable behind it. A pull down, Android's back
 * gesture and Esc close it, like the button.
 */
export function SelectionSheet({
  selection,
  building,
  buildingLoading,
  filters,
  onClose,
  onFocusHome,
  views,
  viewsLoading = false,
  viewsFailed = false,
  viewFloor,
  onViewFloorChange = () => {},
  className,
}: {
  selection: MapSelection;
  /** The selected building; none when we know no name for it. */
  building?: MapBuilding;
  buildingLoading: boolean;
  filters: SearchFilters;
  onClose: () => void;
  onFocusHome: (propertyId: string) => void;
  views?: BuildingViewsAnswer;
  viewsLoading?: boolean;
  viewsFailed?: boolean;
  viewFloor?: number;
  onViewFloorChange?: (floor: number) => void;
  className?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  useDragDown(panelRef, onClose, { leave: true });
  useCloseRequest(onClose);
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
      ref={panelRef}
      className={cn(
        "pointer-events-auto relative isolate animate-rise-glass rounded-3xl shadow-2xl shadow-black/30",
        className,
      )}
    >
      <GlassPlate material="sheet" />
      <SheetGrabber className="absolute inset-x-0 top-1.5 z-10" />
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
              building={building}
              loading={buildingLoading}
              heightMetres={selection.heightMetres}
              location={selection.location ?? (building?.location as LngLat | undefined)}
              filters={filters}
              focusHomeId={selection.focusHomeId}
              onFocusHome={onFocusHome}
              views={views}
              viewsLoading={viewsLoading}
              viewsFailed={viewsFailed}
              viewFloor={viewFloor}
              onViewFloorChange={onViewFloorChange}
            />
          </div>
        )}
      </section>
    </div>
  );
}
