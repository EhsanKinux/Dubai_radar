import type { Metadata } from "next";
import { Suspense } from "react";

import {
  buildingSearchHref,
  maxSearchLimit,
  searchPageSize,
  searchParamNames,
  viewLandmarks,
} from "@/entities/catalogue/lib/format";
import * as catalogue from "@/entities/catalogue/services/catalogue-service";
import {
  BuildingResults,
  BuildingSearchForm,
  type BuildingSearchState,
  SearchSkeleton,
} from "@/features/search/components/building-search";
import { messages } from "@/shared/i18n";
import { Screen, ScreenHeader } from "@/shared/layout/screen";

const copy = messages.search;

export const metadata: Metadata = { title: copy.metaTitle };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const names = searchParamNames;

const viewKinds = ["sea", "water", "park", "landmark"];
const nearKinds = ["metro", "tram", "school", "hospital", "mall", "supermarket", "park", "beach"];
const sorts = ["relevance", "records", "price", "price_desc", "psf", "psf_desc", "tallest"];
const nearDistances = [250, 500, 1000, 2000];

/** A whole number in a range, or nothing. */
function count(raw: string | undefined, min: number, max: number): number | undefined {
  if (!raw) return undefined;
  const value = Number(raw);
  return Number.isInteger(value) && value >= min && value <= max ? value : undefined;
}

/** A positive amount, or nothing. */
function amount(raw: string | undefined, max: number): number | undefined {
  if (!raw) return undefined;
  const value = Number(raw.replaceAll(",", ""));
  return Number.isFinite(value) && value > 0 && value <= max ? Math.round(value) : undefined;
}

/** A min/max pair, swapped if given the wrong way round. */
function range(min?: number, max?: number): [number | undefined, number | undefined] {
  return min !== undefined && max !== undefined && min > max ? [max, min] : [min, max];
}

const oneOf = (raw: string | undefined, options: string[]) => (raw && options.includes(raw) ? raw : undefined);

/** A map box the API accepts: at most 1° a side, shrunk around its centre if wider. */
function cleanBBox(raw: string | undefined): string | undefined {
  const parts = raw?.split(",").map(Number);
  if (!parts || parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return undefined;
  let [west, south, east, north] = parts;
  if (west >= east || south >= north) return undefined;
  const shrink = (low: number, high: number) => {
    const middle = (low + high) / 2;
    return high - low > 1 ? [middle - 0.5, middle + 0.5] : [low, high];
  };
  [west, east] = shrink(west, east);
  [south, north] = shrink(south, north);
  return [west, south, east, north].map((value) => value.toFixed(4)).join(",");
}

/** Reads the URL. Unknown or malformed values fall back to defaults. */
function parseState(params: Record<string, string | string[] | undefined>): BuildingSearchState {
  const get = (key: string) => first(params[key])?.trim() || undefined;
  const q = (get(names.query) ?? "").slice(0, 100);
  const requested = Number(get(names.limit));
  const pages = Number.isFinite(requested) ? Math.ceil(requested / searchPageSize) : 1;
  const [minPrice, maxPrice] = range(amount(get(names.minPrice), 1e10), amount(get(names.maxPrice), 1e10));
  const [minSize, maxSize] = range(amount(get(names.minSize), 1e6), amount(get(names.maxSize), 1e6));
  // "sea", or one landmark as "landmark:Burj Khalifa".
  const [view, viewName] = (get(names.view) ?? "").split(":");
  const near = oneOf(get(names.near), nearKinds);
  const within = count(get(names.nearWithin), 100, 3000);
  return {
    q,
    area: get(names.area),
    kind: get(names.kind),
    limit: Math.min(Math.max(pages, 1) * searchPageSize, maxSearchLimit),
    purpose: get(names.purpose) === "rent" ? "rent" : "buy",
    minPrice,
    maxPrice,
    minSize,
    maxSize,
    bedrooms: count(get(names.bedrooms), 0, 7),
    type: oneOf(get(names.type), ["apartment", "villa"]) as BuildingSearchState["type"],
    view: oneOf(view, viewKinds),
    viewName: view === "landmark" ? oneOf(viewName, [...viewLandmarks]) : undefined,
    fromFloor: count(get(names.fromFloor), 1, 300),
    viewSure: get(names.viewSure) === "1",
    near,
    nearWithin: near ? (within && nearDistances.includes(within) ? within : 1000) : undefined,
    sort: oneOf(get(names.sort), sorts) ?? "relevance",
    bbox: cleanBBox(get(names.bbox)),
  };
}

/**
 * Search: every named building in Dubai, by any of its names, community,
 * kind, registered prices and sizes, calculated views, what is nearby and the
 * map area (backend BE-031). The frame is static; results stream in behind
 * the Suspense boundary.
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
  const state = parseState(await searchParams);
  const areas = await catalogue.getAreas();
  // An area or kind the catalogue doesn't know is dropped rather than refused.
  const area = areas.some((item) => item.id === state.area) ? state.area : undefined;
  const kind = state.kind && state.kind in messages.catalogue.kinds ? state.kind : undefined;
  const clean = { ...state, area, kind };
  const page = await catalogue.listBuildings({
    q: clean.q || undefined,
    area,
    kind,
    limit: clean.limit,
    purpose: clean.purpose,
    minPrice: clean.minPrice,
    maxPrice: clean.maxPrice,
    minSize: clean.minSize,
    maxSize: clean.maxSize,
    bedrooms: clean.bedrooms,
    propertyType: clean.type,
    view: clean.view,
    viewName: clean.viewName,
    fromFloor: clean.fromFloor,
    viewSure: clean.viewSure || undefined,
    near: clean.near,
    nearWithin: clean.nearWithin,
    sort: clean.sort,
    bbox: clean.bbox,
  });

  return (
    <div className="group/search grid grid-cols-1 gap-6">
      {/* Keyed by the search, so "Clear" and a picked suggestion also reset the fields. */}
      <BuildingSearchForm key={buildingSearchHref({ ...clean, limit: undefined })} state={clean} areas={areas} />
      <BuildingResults state={clean} page={page} />
    </div>
  );
}
