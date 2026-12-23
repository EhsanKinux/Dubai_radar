"use client";

import { Building2, MapPin, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";

import { useSuggestions } from "@/entities/catalogue/hooks/use-suggestions";
import { searchHref } from "@/entities/listings/lib/search-params";
import type { ListingPurpose } from "@/entities/listings/types";
import { messages } from "@/shared/i18n";
import type { LngLat } from "@/shared/lib/geo";
import { cn } from "@/shared/lib/utils";
import { GlassPlate } from "@/shared/ui/glass";

const copy = messages.map.search;

/** Something the search can take the map to. */
export interface MapPlace {
  id: string;
  /** `area`, `building`, or the kind of place (`metro`, `mall`…). */
  kind: string;
  name: string;
  /** Second line: the community, or the other name that matched. */
  detail?: string;
  location: LngLat;
}

const kinds: Record<string, string> = copy.kinds;

/**
 * Geographic search: type an area, building or place, by any name it is known
 * by (BE-034), and the map flies there. An ARIA combobox: arrow keys move through the list, Enter picks,
 * Esc closes. The last option hands the words to the homes search instead.
 */
export function PlaceSearch({
  purpose,
  onSelect,
  className,
}: {
  purpose: ListingPurpose;
  onSelect: (place: MapPlace) => void;
  className?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const trimmed = query.trim();
  const { suggestions, settled } = useSuggestions(query, { places: true });
  const results = suggestions.flatMap(({ id, kind, name, location, areaName, matchedName }): MapPlace[] =>
    location ? [{ id, kind, name, location: [location[0], location[1]], detail: matchedName ?? areaName ?? undefined }] : [],
  );
  // One extra option at the end: search homes for these words.
  const optionCount = trimmed ? results.length + 1 : 0;
  const expanded = open && optionCount > 0;

  function choose(index: number) {
    if (index < results.length) {
      onSelect(results[index]);
      setQuery(results[index].name);
    } else if (trimmed) {
      router.push(searchHref({ query: trimmed, purpose }));
    }
    setOpen(false);
    inputRef.current?.blur();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && optionCount > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (index + 1) % optionCount);
    } else if (event.key === "ArrowUp" && optionCount > 0) {
      event.preventDefault();
      setActive((index) => (index - 1 + optionCount) % optionCount);
    } else if (event.key === "Enter" && expanded) {
      event.preventDefault();
      choose(active);
    } else if (event.key === "Escape" && expanded) {
      // Only the list: Esc would also close the sheet below it.
      event.preventDefault();
      setOpen(false);
    }
  }

  const optionId = (index: number) => `${listId}-option-${index}`;

  return (
    // Glass (ADR-015). `z-10` rather than `isolate`: the stacking context must
    // also lift the option list above the controls below it.
    <div className={cn("relative z-10 rounded-2xl", className)}>
      <GlassPlate material="control" />
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-4 top-1/2 z-10 size-5 -translate-y-1/2 text-primary"
      />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={copy.label}
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded ? optionId(active) : undefined}
        enterKeyHint="search"
        autoComplete="off"
        placeholder={copy.placeholder}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        // Lets a tap on an option land before the list closes.
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={onKeyDown}
        className="h-12 w-full min-w-0 rounded-2xl bg-transparent ps-12 pe-12 text-base text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {query ? (
        <button
          type="button"
          aria-label={messages.common.clear}
          onClick={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
          className="absolute end-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground hover:text-foreground"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      ) : null}

      <ul
        id={listId}
        role="listbox"
        aria-label={copy.places}
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-30 mt-2 max-h-[50dvh] overflow-y-auto rounded-2xl border border-border bg-card p-1.5 shadow-xl shadow-black/25"
      >
        {results.map((place, index) => (
          <li
            key={`${place.kind}:${place.id}`}
            id={optionId(index)}
            role="option"
            aria-selected={index === active}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => choose(index)}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2",
              index === active && "bg-raised",
            )}
          >
            {place.kind === "building" ? (
              <Building2 aria-hidden="true" className="size-5 shrink-0 text-primary" />
            ) : (
              <MapPin aria-hidden="true" className="size-5 shrink-0 text-signal" />
            )}
            <span className="min-w-0">
              <span className="block truncate font-semibold text-foreground">{place.name}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {[kinds[place.kind], place.detail].filter(Boolean).join(", ")}
              </span>
            </span>
          </li>
        ))}
        {settled && results.length === 0 ? (
          <li role="presentation" className="px-3 py-2 text-sm text-muted-foreground">
            {copy.noPlaces}
          </li>
        ) : null}
        {trimmed ? (
          <li
            id={optionId(results.length)}
            role="option"
            aria-selected={active === results.length}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => choose(results.length)}
            className={cn(
              "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 font-semibold text-primary",
              active === results.length && "bg-raised",
            )}
          >
            <Search aria-hidden="true" className="size-5 shrink-0" />
            <span className="truncate">{copy.searchHomes(trimmed)}</span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
