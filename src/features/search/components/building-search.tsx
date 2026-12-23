import { SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";

import { BuildingRow } from "@/entities/catalogue/components/building-card";
import {
  buildingSearchHref,
  maxSearchLimit,
  searchPageSize,
  searchParamNames,
  viewLandmarks,
  type BuildingSearchParams,
  searchFieldId,
} from "@/entities/catalogue/lib/format";
import type { Area, BuildingPage } from "@/shared/api/generated/model";
import { routes } from "@/shared/config/routes";
import { messages } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

import { SearchForm, ShowMoreLabel } from "./search-form";
import { SearchSuggest } from "./search-suggest";

const copy = messages.search;
const refine = copy.refine;
const catalogueCopy = messages.catalogue;
const names = searchParamNames;
const kinds = ["residential", "commercial", "mixed", "hotel", "other", "unknown"] as const;
const viewKinds = ["sea", "water", "park"] as const;
const nearKinds = ["metro", "tram", "school", "hospital", "mall", "supermarket", "park", "beach"] as const;
const nearDistances = [250, 500, 1000, 2000] as const;
const sorts = ["relevance", "records", "price", "price_desc", "psf", "psf_desc", "tallest"] as const;

export interface BuildingSearchState extends BuildingSearchParams {
  q: string;
  limit: number;
  purpose: "buy" | "rent";
  sort: string;
}

/** How many of the filters behind "More filters" are set. */
function refinements(state: BuildingSearchState): number {
  return [
    state.purpose === "rent" ? 1 : undefined,
    state.minPrice ?? state.maxPrice,
    state.minSize ?? state.maxSize,
    state.bedrooms,
    state.type,
    state.view,
    state.fromFloor,
    state.viewSure ? 1 : undefined,
    state.near,
  ].filter((value) => value !== undefined).length;
}

const selectClass =
  "h-12 w-full min-w-0 rounded-xl border border-input bg-card px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25";
// grid-cols-1 is minmax(0, 1fr): fields shrink to the phone instead of widening it.
const labelClass = "grid min-w-0 grid-cols-1 gap-1 text-sm text-muted-foreground";
const fieldsetClass = "grid min-w-0 grid-cols-1 gap-2";
const legendClass = "mb-1 text-sm font-semibold text-foreground";

function Select({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value: string | number | undefined;
  children: React.ReactNode;
}) {
  return (
    <label className={labelClass}>
      {label}
      <select name={name} defaultValue={value === undefined ? "" : String(value)} className={selectClass}>
        {children}
      </select>
    </label>
  );
}

function NumberField({ label, name, value }: { label: string; name: string; value?: number }) {
  return (
    <label className={labelClass}>
      {label}
      <Input name={name} type="number" inputMode="numeric" min={0} step="any" defaultValue={value ?? ""} />
    </label>
  );
}

/** The field, which suggests names as you type, and all filters. */
export function BuildingSearchForm({ state, areas }: { state: BuildingSearchState; areas: Area[] }) {
  const refined = refinements(state);
  const anything = Boolean(state.q || state.area || state.kind || state.bbox || refined || state.sort !== "relevance");
  return (
    <SearchForm className="grid grid-cols-1 gap-3">
      <label htmlFor={searchFieldId} className="sr-only">
        {copy.fieldLabel}
      </label>
      <div className="flex gap-2">
        <SearchSuggest id={searchFieldId} name={names.query} defaultValue={state.q} placeholder={copy.placeholder} />
        <Button type="submit">{copy.submit}</Button>
      </div>
      {state.bbox ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
          <input type="hidden" name={names.bbox} value={state.bbox} />
          <span className="rounded-full bg-raised px-3 py-1">{copy.inThisArea}</span>
          <Link
            href={buildingSearchHref({ ...state, bbox: undefined, limit: undefined })}
            className="inline-flex min-h-10 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline"
          >
            <X aria-hidden="true" className="size-4" />
            {copy.removeArea}
          </Link>
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Select label={catalogueCopy.areaFilter} name={names.area} value={state.area}>
          <option value="">{catalogueCopy.anyArea}</option>
          {areas.map((area) => (
            <option key={area.id} value={area.id}>
              {area.name}
            </option>
          ))}
        </Select>
        <Select label={catalogueCopy.kindFilter} name={names.kind} value={state.kind}>
          <option value="">{catalogueCopy.anyKind}</option>
          {kinds.map((kind) => (
            <option key={kind} value={kind}>
              {catalogueCopy.kinds[kind]}
            </option>
          ))}
        </Select>
        <div className="col-span-2 sm:col-span-1">
          <Select label={refine.sort} name={names.sort} value={state.sort}>
            {sorts.map((sort) => (
              <option key={sort} value={sort}>
                {refine.sorts[sort]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <details open={refined > 0} className="group rounded-2xl border border-border bg-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal aria-hidden="true" className="size-4 text-primary" />
          {copy.more}
          {refined > 0 ? (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
              {copy.activeFilters(refined)}
            </span>
          ) : null}
        </summary>
        <div className="grid grid-cols-1 gap-5 border-t border-border p-4">
          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>{refine.purpose}</legend>
            <div className="flex gap-4">
              {(["buy", "rent"] as const).map((purpose) => (
                <label key={purpose} className="flex min-h-12 items-center gap-2 text-foreground">
                  <input
                    type="radio"
                    name={names.purpose}
                    value={purpose}
                    defaultChecked={state.purpose === purpose}
                    className="size-5 accent-primary"
                  />
                  {refine[purpose]}
                </label>
              ))}
            </div>
            <p className="text-xs text-pretty text-muted-foreground">{refine.recordsHint}</p>
          </fieldset>

          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>{state.purpose === "rent" ? refine.rentPrice : refine.price}</legend>
            <div className="grid grid-cols-2 gap-2">
              <NumberField label={refine.min} name={names.minPrice} value={state.minPrice} />
              <NumberField label={refine.max} name={names.maxPrice} value={state.maxPrice} />
            </div>
          </fieldset>

          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>{refine.size}</legend>
            <div className="grid grid-cols-2 gap-2">
              <NumberField label={refine.min} name={names.minSize} value={state.minSize} />
              <NumberField label={refine.max} name={names.maxSize} value={state.maxSize} />
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-2">
            <Select label={refine.bedrooms} name={names.bedrooms} value={state.bedrooms}>
              <option value="">{refine.anyBedrooms}</option>
              <option value="0">{refine.studio}</option>
              {[1, 2, 3, 4, 5, 6, 7].map((count) => (
                <option key={count} value={count}>
                  {refine.bedroomCount(count)}
                </option>
              ))}
            </Select>
            <Select label={refine.type} name={names.type} value={state.type}>
              <option value="">{refine.anyType}</option>
              <option value="apartment">{refine.apartment}</option>
              <option value="villa">{refine.villa}</option>
            </Select>
          </div>

          <fieldset className={fieldsetClass}>
            <legend className={legendClass}>{refine.view}</legend>
            <div className="grid grid-cols-2 gap-2">
              <Select
                label={refine.view}
                name={names.view}
                value={state.viewName ? `${state.view}:${state.viewName}` : state.view}
              >
                <option value="">{refine.anyView}</option>
                {viewKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {messages.building.views.kinds[kind]}
                  </option>
                ))}
                <optgroup label={refine.landmarks}>
                  <option value="landmark">{refine.anyLandmark}</option>
                  {viewLandmarks.map((name) => (
                    <option key={name} value={`landmark:${name}`}>
                      {name}
                    </option>
                  ))}
                </optgroup>
              </Select>
              <label className={labelClass}>
                {refine.fromFloor}
                <Input
                  name={names.fromFloor}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={300}
                  defaultValue={state.fromFloor ?? ""}
                />
              </label>
            </div>
            <label className="flex min-h-12 items-center gap-2 text-foreground">
              <input
                type="checkbox"
                name={names.viewSure}
                value="1"
                defaultChecked={state.viewSure}
                className="size-5 accent-primary"
              />
              {refine.viewSure}
            </label>
            <p className="text-xs text-pretty text-muted-foreground">{refine.viewHint}</p>
          </fieldset>

          <div className="grid grid-cols-2 gap-2">
            <Select label={refine.near} name={names.near} value={state.near}>
              <option value="">{refine.anywhere}</option>
              {nearKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {messages.building.placeKinds[kind] ?? kind}
                </option>
              ))}
            </Select>
            <Select label={refine.within} name={names.nearWithin} value={state.nearWithin ?? 1000}>
              {nearDistances.map((metres) => (
                <option key={metres} value={metres}>
                  {refine.metres(metres)}
                </option>
              ))}
            </Select>
          </div>

          <Button type="submit" className="justify-self-start">
            {refine.apply}
          </Button>
        </div>
      </details>

      {anything ? (
        <Link
          href={routes.search}
          className="inline-flex min-h-12 items-center justify-self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.clear}
        </Link>
      ) : null}
    </SearchForm>
  );
}

export function BuildingResults({ state, page }: { state: BuildingSearchState; page: BuildingPage }) {
  if (page.total === 0) {
    return (
      <div className="grid gap-1 rounded-2xl border border-dashed border-border p-6 text-center">
        <p className="font-semibold text-foreground">{copy.emptyTitle}</p>
        <p className="text-sm text-muted-foreground">{copy.emptyBody}</p>
      </div>
    );
  }

  const shown = page.buildings.length;
  return (
    <section aria-labelledby="search-results" className="grid grid-cols-1 gap-2">
      <h2 id="search-results" className="text-sm font-semibold text-muted-foreground" aria-live="polite">
        {copy.results(page.total)}
      </h2>
      {/* Dimmed while the next search is under way, unless that takes no time. */}
      <ul className="grid grid-cols-1 gap-1 transition-opacity duration-200 group-has-data-searching/search:opacity-50 group-has-data-searching/search:delay-150">
        {page.buildings.map((building) => (
          <li key={building.id}>
            <BuildingRow building={building} purpose={state.purpose} />
          </li>
        ))}
      </ul>
      <div className="grid justify-items-center gap-2 pt-3">
        <p className="text-sm text-muted-foreground">{copy.showing(shown, page.total)}</p>
        {shown < page.total && state.limit < maxSearchLimit ? (
          <Button asChild variant="secondary">
            <Link href={buildingSearchHref({ ...state, limit: state.limit + searchPageSize })} scroll={false}>
              <ShowMoreLabel />
            </Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export function SearchSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-3">
      <div className="h-12 animate-pulse rounded-xl bg-card" />
      <div className="grid grid-cols-2 gap-2">
        <div className="h-12 animate-pulse rounded-xl bg-card" />
        <div className="h-12 animate-pulse rounded-xl bg-card" />
      </div>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="h-16 animate-pulse rounded-2xl bg-card" />
      ))}
    </div>
  );
}
