/**
 * Which 3D city data to stream (docs/DECISIONS.md, ADR-012). Set in the
 * environment at build time; see `.env.example`.
 *
 * - `osm`: keyless. Building footprints and heights from OpenStreetMap,
 *   built by `npm run data:city` and served from `public/data/city/`.
 * - `google`: Google Photorealistic 3D Tiles. Needs a Google Maps Platform
 *   key with the Map Tiles API enabled; metered and with caching limits.
 * - `ion`: Cesium OSM Buildings and world terrain from Cesium ion. Needs an
 *   ion token; the free Community plan is for non-commercial use.
 * - `tileset`: our own hosted 3D Tiles (`tileset.json` URL), e.g.
 *   photogrammetry we license and host.
 *
 * A provider without its credential falls back to `osm`, so a missing key
 * degrades the view instead of breaking it.
 */
export const cityProviderIds = ["osm", "google", "ion", "tileset"] as const;
export type CityProviderId = (typeof cityProviderIds)[number];

export const cityConfig = {
  requestedProvider: process.env.NEXT_PUBLIC_CITY3D_PROVIDER,
  googleApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
  ionToken: process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN,
  tilesetUrl: process.env.NEXT_PUBLIC_CITY3D_TILESET_URL,
  osmDataUrl: "/data/city/osm-city.json",
} as const;

export function resolveCityProvider(): CityProviderId {
  const requested = cityProviderIds.find((id) => id === cityConfig.requestedProvider) ?? "osm";
  const hasCredential: Record<CityProviderId, boolean> = {
    osm: true,
    google: Boolean(cityConfig.googleApiKey),
    ion: Boolean(cityConfig.ionToken),
    tileset: Boolean(cityConfig.tilesetUrl),
  };
  return hasCredential[requested] ? requested : "osm";
}
