import { Map as MapIcon, SearchX } from "lucide-react";
import Link from "next/link";

import { messages } from "@/i18n";

import { Button } from "@/components/ui/button";

import { hasActiveFilters, mapHref, searchHref } from "../lib/search-params";
import { maxSearchLimit, searchPageSize } from "../schemas";
import type { SearchFilters, SearchPage } from "../types";
import { PropertyCard } from "./property-card";

const copy = messages.search;

export function SearchResults({
  filters,
  page: { properties, total },
  limit,
}: {
  filters: SearchFilters;
  page: SearchPage;
  limit: number;
}) {
  const clearHref = searchHref({ purpose: filters.purpose });
  const nextLimit = Math.min(limit + searchPageSize, maxSearchLimit);
  const canShowMore = properties.length < total && limit < maxSearchLimit;

  return (
    <section aria-labelledby="search-results-title">
      <div className="flex min-h-11 items-center justify-between gap-4">
        {/* Announced when a filter changes the count. */}
        <h2 id="search-results-title" aria-live="polite" className="font-semibold text-foreground">
          {copy.results[filters.purpose](total)}
        </h2>
        {hasActiveFilters(filters) ? (
          <Link
            href={clearHref}
            replace
            scroll={false}
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            {copy.clear}
          </Link>
        ) : null}
      </div>

      {total > 0 ? (
        <Button asChild variant="secondary" size="sm" className="mt-2">
          <Link href={mapHref(filters)}>
            <MapIcon />
            {copy.showOnMap}
          </Link>
        </Button>
      ) : null}

      {properties.length === 0 ? (
        <div className="flex flex-col items-center py-14 text-center">
          <div className="grid size-16 place-items-center rounded-full bg-raised text-primary">
            <SearchX aria-hidden="true" className="size-7" />
          </div>
          <p className="mt-5 font-display text-[1.75rem] leading-tight text-foreground">
            {copy.emptyTitle}
          </p>
          <p className="mt-2 max-w-xs text-pretty text-muted-foreground">{copy.emptyBody}</p>
        </div>
      ) : (
        <ul className="mt-3 grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
          {properties.map((property, index) => (
            <li key={property.id}>
              <PropertyCard
                property={property}
                sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 100vw"
                preload={index === 0}
              />
            </li>
          ))}
        </ul>
      )}

      {canShowMore ? (
        <div className="mt-8 grid justify-items-center gap-2">
          <p className="text-sm text-muted-foreground">
            {copy.showing(properties.length, total)}
          </p>
          <Button asChild variant="secondary">
            {/* Replaces the entry and keeps the scroll position: it extends the list in place. */}
            <Link href={searchHref(filters, nextLimit)} replace scroll={false}>
              {copy.showMore}
            </Link>
          </Button>
        </div>
      ) : null}
    </section>
  );
}

/** Placeholder for the whole search screen while the URL's filters are read. */
export function SearchSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-3">
      <div className="h-14 animate-pulse rounded-2xl bg-card" />
      <div className="h-[3.25rem] w-44 animate-pulse rounded-[0.875rem] bg-card" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="h-11 animate-pulse rounded-full bg-card" />
      ))}
      <div className="mt-8 aspect-[4/3] animate-pulse rounded-2xl bg-card sm:w-1/2" />
    </div>
  );
}
