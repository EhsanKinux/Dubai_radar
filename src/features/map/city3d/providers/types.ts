import type { CesiumWidget } from "cesium";

import type { LngLat } from "@/lib/geo";

import type { MapPalette } from "../../lib/map-palette";
import type { Cesium } from "../lib/cesium-loader";
import type { CityProviderId } from "../config";

export interface CityContext {
  Cesium: Cesium;
  widget: CesiumWidget;
  palette: MapPalette;
  /** Sample buildings that have homes, so a provider can mark them. */
  homeBuildings: LngLat[];
}

/** What a provider can say about the thing under a tap. */
export interface IdentifiedBuilding {
  location: LngLat;
  heightMetres?: number;
  name?: string;
}

/**
 * One source of 3D city data, behind a common surface so the view, the
 * overlays and the selection logic don't care where buildings come from.
 */
export interface CityLayer {
  /**
   * The building under a tap. `picked` is what `scene.pick` returned and
   * `position` the ground or surface point under the tap, when there is one.
   */
  identify(picked: unknown, position: LngLat | null): IdentifiedBuilding | null;
  /**
   * Marks the building at a location, or clears the mark. Returns false when
   * the provider can't single out buildings (photorealistic meshes); the view
   * then draws its own marker.
   */
  highlight(location: LngLat | null): boolean;
  destroy(): void;
}

export interface CityProvider {
  id: CityProviderId;
  /** Shown under the view; required by every data licence involved. */
  attribution: string;
  load(context: CityContext): Promise<CityLayer>;
}
