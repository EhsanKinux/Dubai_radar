"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { Suggestion } from "@/shared/api/generated/model";

const MIN_LETTERS = 2;

/** Waits until typing pauses, so each keystroke doesn't ask the server. */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * Suggestions for what is being typed (backend BE-031). With `places`, only
 * what the map can go to, metro stops and malls included (BE-034). `settled`:
 * the suggestions answer what is typed now, so none means there are none.
 */
export function useSuggestions(text: string, { places = false } = {}) {
  const typed = text.trim();
  const q = useSettled(typed, 150);
  const enabled = q.length >= MIN_LETTERS;
  const { data = [], isSuccess, isPlaceholderData } = useQuery({
    queryKey: ["suggest", q, places],
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}${places ? "&places=1" : ""}`, { signal });
      if (!response.ok) return [];
      return (await response.json()) as Suggestion[];
    },
  });
  return {
    suggestions: enabled && typed.length >= MIN_LETTERS ? data : [],
    settled: enabled && typed === q && isSuccess && !isPlaceholderData,
  };
}
