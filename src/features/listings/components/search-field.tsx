"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useEffect, useRef } from "react";

import { Input } from "@/components/ui/input";
import { routes } from "@/config/routes";
import { messages } from "@/i18n";

import { searchFieldId, searchParamNames } from "../lib/search-params";
import type { SearchFilters } from "../types";

const copy = messages.search;

/**
 * The text part of the search. A GET form, so the query lives in the URL with
 * the other filters (carried over as hidden fields) and works without script.
 */
export function SearchField({ filters }: { filters: SearchFilters }) {
  const inputRef = useRef<HTMLInputElement>(null);

  // The home screen's search bar links here with the fragment set.
  useEffect(() => {
    if (window.location.hash === `#${searchFieldId}`) inputRef.current?.focus();
  }, []);

  return (
    <Form action={routes.search} replace scroll={false} role="search" className="relative">
      {filters.purpose === "rent" ? (
        <input type="hidden" name={searchParamNames.purpose} value={filters.purpose} />
      ) : null}
      {filters.type ? (
        <input type="hidden" name={searchParamNames.type} value={filters.type} />
      ) : null}
      {filters.bedrooms !== undefined ? (
        <input type="hidden" name={searchParamNames.bedrooms} value={filters.bedrooms} />
      ) : null}
      {filters.area ? (
        <input type="hidden" name={searchParamNames.area} value={filters.area} />
      ) : null}

      <label htmlFor={searchFieldId} className="sr-only">
        {copy.fieldLabel}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-primary"
      />
      <Input
        ref={inputRef}
        // Remount when the URL's query changes (e.g. "Clear filters"), since an
        // uncontrolled field would keep showing the old text.
        key={filters.query}
        id={searchFieldId}
        name={searchParamNames.query}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        defaultValue={filters.query}
        placeholder={copy.placeholder}
        // The margin keeps the screen title in view when the fragment scrolls here.
        className="h-14 scroll-mt-32 rounded-2xl ps-12"
      />
    </Form>
  );
}
