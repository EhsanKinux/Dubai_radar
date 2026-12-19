"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";

import { routes } from "@/config/routes";
import {
  filtersToParams,
  mapSelectionParams,
  parseSearchFiltersFrom,
  searchParamNames,
} from "@/features/listings/lib/search-params";
import type { SearchFilters } from "@/features/listings/types";

import { parseCamera, serializeCamera } from "../lib/camera";
import type { MapCamera, MapView } from "../types";

/** Map-only query keys; the filter keys are shared with search. */
export const mapParamNames = {
  camera: "at",
  view: "view",
  ...mapSelectionParams,
} as const;

/**
 * Everything the map screen keeps in the URL: filters (same keys as search),
 * the camera, 2D or 3D, and the selected home or building. Writes use the
 * native History API with `replaceState`, which Next.js syncs with
 * `useSearchParams` without a navigation: panning must not fill the history
 * or re-render the server page.
 */
export function useMapUrlState() {
  const params = useSearchParams();

  const state = useMemo(
    () => ({
      filters: parseSearchFiltersFrom(new URLSearchParams(params.toString())),
      camera: parseCamera(params.get(mapParamNames.camera)),
      view: (params.get(mapParamNames.view) === "city" ? "city" : "map") as MapView,
      homeId: params.get(mapParamNames.home) ?? undefined,
      buildingId: params.get(mapParamNames.building) ?? undefined,
    }),
    [params],
  );

  const update = useCallback((changes: Record<string, string | undefined>) => {
    // The Map tab stays mounted while hidden (React Activity); never write its
    // state into another screen's URL.
    if (window.location.pathname !== routes.map) return;
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }, []);

  const setFilters = useCallback(
    (filters: SearchFilters) => {
      const filterParams = filtersToParams(filters);
      // Every filter key is written, so a cleared filter is removed from the URL.
      const keys = [
        searchParamNames.query,
        searchParamNames.purpose,
        searchParamNames.type,
        searchParamNames.bedrooms,
        searchParamNames.area,
      ];
      update(Object.fromEntries(keys.map((key) => [key, filterParams.get(key) ?? undefined])));
    },
    [update],
  );

  const setCamera = useCallback(
    (camera: MapCamera) => update({ [mapParamNames.camera]: serializeCamera(camera) }),
    [update],
  );

  const setView = useCallback(
    (view: MapView) => update({ [mapParamNames.view]: view === "city" ? "city" : undefined }),
    [update],
  );

  const setSelection = useCallback(
    (selection: { home?: string; building?: string }) =>
      update({ [mapParamNames.home]: selection.home, [mapParamNames.building]: selection.building }),
    [update],
  );

  return { ...state, setFilters, setCamera, setView, setSelection };
}
