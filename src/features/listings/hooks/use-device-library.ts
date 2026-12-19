"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { listSaved, listViewed, toggleSaved } from "../lib/device-library";
import type { Property } from "../types";

export const libraryKeys = {
  saved: ["library", "saved"] as const,
  viewed: ["library", "viewed"] as const,
};

/**
 * IndexedDB only changes through this app, so cached results never go stale
 * on their own; writes update or invalidate the cache themselves.
 */
const deviceQuery = { staleTime: Infinity, retry: false } as const;

export function useSavedProperties() {
  return useQuery({ queryKey: libraryKeys.saved, queryFn: listSaved, ...deviceQuery });
}

export function useViewedProperties() {
  return useQuery({ queryKey: libraryKeys.viewed, queryFn: listViewed, ...deviceQuery });
}

/** Saves or removes a home. The heart flips immediately, then the write runs. */
export function useToggleSaved() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleSaved,
    onMutate: async (property: Property) => {
      await queryClient.cancelQueries({ queryKey: libraryKeys.saved });
      const previous = queryClient.getQueryData<Property[]>(libraryKeys.saved);
      queryClient.setQueryData<Property[]>(libraryKeys.saved, (saved = []) =>
        saved.some((item) => item.id === property.id)
          ? saved.filter((item) => item.id !== property.id)
          : [property, ...saved],
      );
      return { previous };
    },
    onError: (_error, _property, context) => {
      queryClient.setQueryData(libraryKeys.saved, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: libraryKeys.saved }),
  });
}
