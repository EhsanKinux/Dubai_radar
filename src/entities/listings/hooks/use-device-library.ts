"use client";

import { useQuery } from "@tanstack/react-query";

import { listViewed } from "../lib/device-library";

export const libraryKeys = {
  viewed: ["library", "viewed"] as const,
};

/**
 * IndexedDB only changes through this app, so cached results never go stale
 * on their own; writes update or invalidate the cache themselves.
 */
const deviceQuery = { staleTime: Infinity, retry: false } as const;

export function useViewedProperties() {
  return useQuery({ queryKey: libraryKeys.viewed, queryFn: listViewed, ...deviceQuery });
}
