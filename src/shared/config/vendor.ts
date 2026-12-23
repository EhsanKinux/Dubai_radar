import maplibrePackage from "maplibre-gl/package.json";

import { vendorPathPrefix } from "./vendor-paths";

/**
 * URLs of library files served from `public/vendor/`, copied there by
 * `scripts/copy-vendor.mjs`. Versions come from the installed packages, so
 * the paths always match what the script copied.
 */
const maplibreBase = `${vendorPathPrefix}maplibre-${maplibrePackage.version}`;

export const vendor = {
  maplibreWorkerUrl: `${maplibreBase}/maplibre-gl-worker.mjs`,
} as const;
