import type { CityProviderId } from "../config";
import { osmProvider } from "./osm-provider";
import { googleProvider, hostedTilesetProvider, ionProvider } from "./tileset-providers";
import type { CityProvider } from "./types";

export const cityProviders: Record<CityProviderId, CityProvider> = {
  osm: osmProvider,
  google: googleProvider,
  ion: ionProvider,
  tileset: hostedTilesetProvider,
};

export type { CityLayer, CityProvider, IdentifiedBuilding } from "./types";
