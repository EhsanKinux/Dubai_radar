import type { LngLat, Ring } from "@/shared/lib/geo";

/**
 * A named building from the catalogue (BE-023). The map uses
 * `location` to find its footprint; `id` is its page's slug. Facts that no
 * source records are left out, never guessed.
 */
export interface Building {
  id: string;
  name: string;
  areaId: string;
  areaName: string;
  location: LngLat;
  floors?: number;
  /** Outline at ground level (OpenStreetMap), for placing apartments on it. */
  footprint?: Ring;
  heightMetres?: number;
}
