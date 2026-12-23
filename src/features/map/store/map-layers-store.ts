import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { storageKeys } from "@/shared/config/storage-keys";

import type { AmenityCategory, MapMode, ViewTarget } from "../types";

interface MapLayersState {
  /** Shown only when it has data; see `modesFor`. */
  mode: MapMode;
  view: ViewTarget;
  buildings3d: boolean;
  communities: boolean;
  amenities: AmenityCategory[];
  setMode: (mode: MapMode) => void;
  setView: (view: ViewTarget) => void;
  setBuildings3d: (on: boolean) => void;
  setCommunities: (on: boolean) => void;
  toggleAmenity: (category: AmenityCategory) => void;
}

/**
 * Which layers the map shows. A per-device preference, so it is kept in
 * localStorage rather than the URL; a shared link opens with the recipient's
 * own layers. Rehydrated by the map explorer after mount
 * (`skipHydration`), so server and first client render agree.
 */
export const useMapLayersStore = create<MapLayersState>()(
  persist(
    (set) => ({
      mode: "homes",
      view: "sea",
      buildings3d: true,
      communities: true,
      amenities: ["metro"],
      setMode: (mode) => set({ mode }),
      setView: (view) => set({ view }),
      setBuildings3d: (buildings3d) => set({ buildings3d }),
      setCommunities: (communities) => set({ communities }),
      toggleAmenity: (category) =>
        set((state) => ({
          amenities: state.amenities.includes(category)
            ? state.amenities.filter((item) => item !== category)
            : [...state.amenities, category],
        })),
    }),
    {
      name: storageKeys.mapLayers,
      // `window.` so the server (where Node has its own experimental
      // localStorage) never touches storage.
      storage: createJSONStorage(() => window.localStorage),
      skipHydration: true,
      partialize: ({ mode, view, buildings3d, communities, amenities }) => ({
        mode,
        view,
        buildings3d,
        communities,
        amenities,
      }),
    },
  ),
);
