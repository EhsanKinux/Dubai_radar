import { Box, Building2, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { buildingFacts } from "@/entities/catalogue/components/building-card";
import { BuildingMarket } from "@/entities/catalogue/components/building-market";
import { BuildingViewsPanel } from "@/entities/catalogue/components/building-views";
import { OutlineSvg } from "@/entities/catalogue/components/outline-svg";
import { RememberBuilding } from "@/entities/catalogue/components/remember-building";
import { SourcesNote } from "@/entities/catalogue/components/sources-note";
import { isInDistrict } from "@/entities/catalogue/lib/district";
import { kindLabel, outerRings } from "@/entities/catalogue/lib/format";
import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import { mapHref } from "@/entities/listings/lib/search-params";
import { SaveTextButton } from "@/entities/saved/components/save-button";
import { savedBuilding } from "@/entities/saved/lib/items";
import { getSessionToken } from "@/entities/session/server/session";
import { AuthGate } from "@/features/auth/components/auth-gate";
import type { BuildingDetail } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { BackButton } from "@/shared/layout/back-button";
import { Button } from "@/shared/ui/button";
import { ShareButton } from "@/shared/ui/share-button";

const copy = messages.building;

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const token = await getSessionToken();
  const building = token ? await catalogue.getBuilding(id, token) : null;
  return building && building !== "signed-out" ? { title: copy.metaTitle(building.name) } : {};
}

/**
 * A building (BE-023: building pages replace property pages): its facts, its
 * real outline, the market from registered sales and rents (or plainly none),
 * what is nearby, and the sources. Members only, like property pages were.
 */
export default function BuildingPage({ params }: { params: Params }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl pb-safe">
      <Suspense fallback={null}>
        <BuildingGate params={params} />
      </Suspense>
      <div className="flex justify-between px-safe pt-safe sm:px-5 sm:pt-5">
        <BackButton fallbackHref={routes.home} className="ms-0" />
        <Suspense fallback={null}>
          <Share params={params} />
        </Suspense>
      </div>
      <Suspense fallback={<BuildingSkeleton />}>
        <BuildingContent params={params} />
      </Suspense>
    </div>
  );
}

async function BuildingGate({ params }: { params: Params }) {
  const { id } = await params;
  return <AuthGate returnTo={routes.building(id)} />;
}

/** Asks for the building as the page itself does; Next.js sends that request once. */
async function Share({ params }: { params: Params }) {
  const { id } = await params;
  const token = await getSessionToken();
  const building = token ? await catalogue.getBuilding(id, token) : null;
  if (!building || building === "signed-out") return null;
  return <ShareButton title={building.name} path={routes.building(building.id)} />;
}

async function BuildingContent({ params }: { params: Params }) {
  const { id } = await params;
  const token = await getSessionToken();
  // The gate above sends visitors without a session to sign-up.
  if (!token) return <BuildingSkeleton />;
  const building = await catalogue.getBuilding(id, token);
  if (building === "signed-out") {
    redirect(`${routes.api.sessionEnded}?next=${encodeURIComponent(routes.building(id))}`);
  }
  if (!building) notFound();

  return (
    <main className="grid grid-cols-1 gap-8 px-safe pt-4 pb-8 sm:px-5">
      <header>
        <p className="text-sm font-semibold text-primary">{kindLabel(building.kind)}</p>
        <h1 className="mt-1 font-display text-[2.5rem] leading-[1.05] text-balance text-foreground">
          {building.name}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {building.areaName}
          {buildingFacts(building) ? ` · ${buildingFacts(building)}` : ""}
        </p>
        {building.location ? null : (
          <p className="mt-3 text-sm text-muted-foreground">{messages.catalogue.unplaced}</p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {building.location ? (
            <>
              <Button asChild size="sm">
                <Link href={routes.building3d(building.id)}>
                  <Box />
                  {messages.building3d.open}
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href={mapHref({}, { building: building.id })}>
                  <MapIcon />
                  {copy.openMap}
                </Link>
              </Button>
              {isInDistrict(building.location) ? (
                <Button asChild variant="secondary" size="sm">
                  <Link href={routes.creekHarbour(building.id)}>
                    <Building2 />
                    {messages.district3d.open}
                  </Link>
                </Button>
              ) : null}
            </>
          ) : null}
          <SaveTextButton item={savedBuilding(building)} />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Facts building={building} />
        <Outline building={building} />
      </div>

      <Views building={building} />
      <BuildingMarket building={building} />
      <Nearby building={building} />
      <SourcesNote sources={building.sources} />
      <Suspense fallback={null}>
        <RememberBuilding building={building} />
      </Suspense>
    </main>
  );
}

function Facts({ building }: { building: BuildingDetail }) {
  const rows: [string, string][] = [
    [copy.kind, kindLabel(building.kind)],
    [copy.floors, building.floors ? String(building.floors) : copy.unknown],
    [copy.height, building.heightMetres ? messages.catalogue.height(building.heightMetres) : copy.unknown],
    [copy.completed, building.completedYear ? String(building.completedYear) : copy.unknown],
    [copy.developer, building.developer ?? copy.unknown],
    [copy.project, building.project ?? copy.unknown],
  ];
  return (
    <section aria-labelledby="building-facts" className="rounded-2xl border border-border bg-card p-4">
      <h2 id="building-facts" className="font-semibold text-foreground">
        {copy.factsTitle}
      </h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Outline({ building }: { building: BuildingDetail }) {
  const rings = outerRings(building.footprint as { type?: string; coordinates?: unknown } | null);
  return (
    <section aria-labelledby="building-outline" className="rounded-2xl border border-border bg-card p-4">
      <h2 id="building-outline" className="font-semibold text-foreground">
        {copy.outlineTitle}
      </h2>
      {rings.length > 0 ? (
        <OutlineSvg rings={rings} label={copy.outlineLabel(building.name)} className="mt-3 h-44 w-full text-primary" />
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">{copy.noOutline}</p>
      )}
    </section>
  );
}

function Views({ building }: { building: BuildingDetail }) {
  const views = copy.views;
  const [outline] = outerRings(building.footprint as { type?: string; coordinates?: unknown } | null);
  return (
    <section aria-labelledby="building-views" className="grid grid-cols-1 gap-3">
      <div>
        <h2 id="building-views" className="font-display text-[1.75rem] leading-tight text-foreground">
          {views.title}
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">{views.intro}</p>
      </div>
      {building.views ? (
        <>
          <BuildingViewsPanel name={building.name} outline={outline ?? null} views={building.views} />
          {building.location ? (
            <Button asChild variant="secondary" size="sm" className="justify-self-start">
              <Link href={mapHref({}, { building: building.id })}>
                <MapIcon />
                {views.showOnMap}
              </Link>
            </Button>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{views.notCalculated}</p>
      )}
    </section>
  );
}

function Nearby({ building }: { building: BuildingDetail }) {
  return (
    <section aria-labelledby="building-nearby" className="grid grid-cols-1 gap-3">
      <h2 id="building-nearby" className="font-display text-[1.75rem] leading-tight text-foreground">
        {copy.nearbyTitle}
      </h2>
      {building.nearby.length === 0 ? (
        <p className="text-sm text-muted-foreground">{copy.nearbyEmpty}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {building.nearby.map((place, index) => (
            <li
              // Two shops of one chain can share a name and a category.
              key={`${place.category}-${place.name}-${index}`}
              className="flex min-h-12 items-center justify-between gap-3 rounded-xl px-3 py-2 odd:bg-card"
            >
              <span className="min-w-0">
                <span className="block truncate text-foreground">{place.name}</span>
                <span className="block text-xs text-muted-foreground">
                  {copy.placeKinds[place.category] ?? place.category}
                </span>
              </span>
              <span className="shrink-0 text-sm text-muted-foreground">{copy.distance(place.distanceMetres)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function BuildingSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-1 gap-3 px-safe pt-4 sm:px-5">
      <div className="h-5 w-24 animate-pulse rounded-md bg-card" />
      <div className="h-10 w-72 max-w-full animate-pulse rounded-lg bg-card" />
      <div className="h-5 w-48 animate-pulse rounded-md bg-card" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="h-56 animate-pulse rounded-2xl bg-card" />
        <div className="h-56 animate-pulse rounded-2xl bg-card" />
      </div>
    </div>
  );
}
