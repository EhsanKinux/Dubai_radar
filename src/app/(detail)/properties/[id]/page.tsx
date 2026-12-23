import { Box, Eye, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ListingPhoto } from "@/entities/listings/components/listing-photo";
import { PropertyFacts } from "@/entities/listings/components/property-card";
import { RecordView } from "@/entities/listings/components/recently-viewed";
import { formatFacing, formatPrice } from "@/entities/listings/lib/format";
import { photoUrl } from "@/entities/listings/lib/photo-url";
import { savedProperty } from "@/entities/listings/lib/saved-property";
import { mapHref } from "@/entities/listings/lib/search-params";
import { listingsService } from "@/entities/listings/services";
import { SaveButton } from "@/entities/saved/components/save-button";
import { AuthGate } from "@/features/auth/components/auth-gate";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { BackButton } from "@/shared/layout/back-button";
import { Button } from "@/shared/ui/button";
import { ShareButton } from "@/shared/ui/share-button";
import { GlassPlate } from "@/shared/ui/glass";

const copy = messages.property;

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const property = await listingsService.getProperty(id);
  if (!property) return {};

  return {
    title: property.title,
    description: property.description,
    openGraph: { images: [photoUrl(property.photo.src, 1200)] },
  };
}

/**
 * A home for sale or rent: a live ad. None exist until agency feeds and paid
 * listings arrive (backend BE-022), so today every id is "not found";
 * buildings have their own pages. The frame is a static shell and the home
 * streams into it.
 */
export default function PropertyPage({ params }: { params: Params }) {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl pb-safe">
      {/* Members only: anyone without a live session goes to sign-in and back. */}
      <Suspense fallback={null}>
        <PropertyGate params={params} />
      </Suspense>
      <Suspense fallback={<PropertySkeleton />}>
        <PropertyContent params={params} />
      </Suspense>
    </div>
  );
}

async function PropertyGate({ params }: { params: Params }) {
  const { id } = await params;
  return <AuthGate returnTo={routes.property(id)} />;
}

async function PropertyContent({ params }: { params: Params }) {
  const { id } = await params;
  const property = await listingsService.getProperty(id);
  if (!property) notFound();

  const location =
    property.floor === undefined
      ? property.areaName
      : messages.listings.areaAndFloor(property.areaName, property.floor);

  return (
    <>
      <RecordView property={property} />

      <div className="relative aspect-[4/3] bg-raised sm:mx-5 sm:mt-5 sm:aspect-[16/9] sm:overflow-hidden sm:rounded-3xl">
        <ListingPhoto photo={property.photo} sizes="(min-width: 768px) 728px, 100vw" preload />
        {/* Controls sit on the photo, below the status bar. */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-safe pt-safe sm:p-3">
          {/* Night glass, like the heart (ADR-015). */}
          <div className="relative isolate rounded-full">
            <GlassPlate material="photo" />
            <BackButton
              fallbackHref={routes.home}
              className="ms-0 rounded-full text-brand-ivory text-on-photo hover:bg-brand-night/40"
            />
          </div>
          <div className="flex gap-2">
            <div className="relative isolate rounded-full">
              <GlassPlate material="photo" />
              <ShareButton
                title={property.title}
                path={routes.property(property.id)}
                className="text-brand-ivory text-on-photo hover:bg-brand-night/40"
              />
            </div>
            <SaveButton look="photo" item={savedProperty(property)} />
          </div>
        </div>
      </div>

      <main className="grid gap-8 px-safe pt-6 pb-8">
        <div>
          <p className="font-display text-[2.5rem] leading-none text-foreground">
            {formatPrice(property.price)}
            {property.purpose === "rent" ? (
              <span className="font-sans text-base text-muted-foreground">
                {" "}
                {messages.listings.perYear}
              </span>
            ) : null}
          </p>
          <h1 className="mt-3 text-xl font-semibold text-balance text-foreground">
            {property.title}
          </h1>
          <p className="mt-1 text-muted-foreground">{location}</p>
          <PropertyFacts property={property} className="mt-4 text-base" />
          <Button asChild variant="secondary" size="sm" className="mt-5">
            <Link
              href={mapHref(
                { purpose: property.purpose },
                property.buildingId ? { building: property.buildingId } : { home: property.id },
              )}
            >
              <MapIcon />
              {messages.search.showOnMap}
            </Link>
          </Button>
        </div>

        {property.view ? (
          <section
            aria-labelledby="property-view-title"
            className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4"
          >
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-raised text-signal">
              <Eye aria-hidden="true" className="size-5" />
            </div>
            <div>
              <h2 id="property-view-title" className="font-semibold text-foreground">
                {messages.listings.view(property.view)}
              </h2>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">
                {formatFacing(property) ?? copy.viewBody}
                {property.unitNumber
                  ? `. ${messages.map.unit.label(property.unitNumber, property.floor ?? 0)}.`
                  : null}
              </p>
            </div>
          </section>
        ) : null}

        <section aria-labelledby="property-about-title">
          <h2
            id="property-about-title"
            className="font-display text-[1.75rem] leading-tight text-foreground"
          >
            {copy.aboutTitle}
          </h2>
          <p className="mt-2 max-w-prose text-pretty text-muted-foreground">
            {property.description}
          </p>
          <p className="mt-4 text-sm text-muted-foreground">
            {copy.listedBy} <span className="font-semibold text-foreground">{property.agency}</span>
          </p>
        </section>

        {property.hasTour3d ? (
          <section
            data-theme="dark"
            aria-labelledby="property-tour-title"
            className="flex flex-col gap-5 rounded-3xl border border-primary/30 bg-background p-5 text-foreground sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
                <Box aria-hidden="true" className="size-6" />
              </div>
              <div>
                <h2 id="property-tour-title" className="font-semibold">
                  {copy.tourTitle}
                </h2>
                <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">
                  {copy.tourBody}
                </p>
              </div>
            </div>
            <Button asChild variant="secondary" className="shrink-0">
              <Link href={routes.plus}>{messages.plus.seePlans}</Link>
            </Button>
          </section>
        ) : null}

      </main>
    </>
  );
}

function PropertySkeleton() {
  return (
    <div aria-hidden="true">
      <div className="relative aspect-[4/3] animate-pulse bg-card sm:mx-5 sm:mt-5 sm:aspect-[16/9] sm:rounded-3xl">
        <div className="absolute inset-x-0 top-0 px-safe pt-safe sm:p-3">
          <BackButton
            fallbackHref={routes.home}
            className="ms-0 rounded-full bg-brand-night/60 text-brand-ivory"
          />
        </div>
      </div>
      <div className="grid gap-3 px-safe pt-6">
        <div className="h-10 w-56 animate-pulse rounded-lg bg-card" />
        <div className="h-6 w-72 max-w-full animate-pulse rounded-md bg-card" />
        <div className="h-5 w-40 animate-pulse rounded-md bg-card" />
      </div>
    </div>
  );
}
