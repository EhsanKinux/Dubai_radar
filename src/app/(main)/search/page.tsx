import type { Metadata } from "next";
import { Suspense } from "react";

import { Screen, ScreenHeader } from "@/components/layout/screen";
import { SearchField } from "@/features/listings/components/search-field";
import { SearchFilters } from "@/features/listings/components/search-filters";
import { SearchResults, SearchSkeleton } from "@/features/listings/components/search-results";
import { parseSearchFilters, parseSearchLimit } from "@/features/listings/lib/search-params";
import { listingsService } from "@/features/listings/services";
import { messages } from "@/i18n";

const copy = messages.search;

export const metadata: Metadata = { title: copy.metaTitle };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Search. The frame is static; everything that depends on the URL's filters
 * streams in behind the Suspense boundary.
 */
export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Screen>
      <ScreenHeader title={copy.title} />
      <main className="pt-5">
        <Suspense fallback={<SearchSkeleton />}>
          <SearchContent searchParams={searchParams} />
        </Suspense>
      </main>
    </Screen>
  );
}

async function SearchContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const filters = parseSearchFilters(params);
  const limit = parseSearchLimit(params);
  const [areas, page] = await Promise.all([
    listingsService.getAreas(),
    listingsService.search(filters, limit),
  ]);

  return (
    <div className="grid gap-3">
      <SearchField filters={filters} />
      <SearchFilters filters={filters} areas={areas} />
      <div className="mt-3">
        <SearchResults filters={filters} page={page} limit={limit} />
      </div>
    </div>
  );
}
