import cesiumPackage from "cesium/package.json";
import maplibrePackage from "maplibre-gl/package.json";

import { vendorPathPrefix } from "./vendor-paths";

/**
 * URLs of library files served from `public/vendor/`, copied there by
 * `scripts/copy-vendor.mjs`. Versions come from the installed packages, so
 * the paths always match what the script copied.
 */
const maplibreBase = `${vendorPathPrefix}maplibre-${maplibrePackage.version}`;
const cesiumBase = `${vendorPathPrefix}cesium-${cesiumPackage.version}`;

export const vendor = {
  maplibreWorkerUrl: `${maplibreBase}/maplibre-gl-worker.mjs`,
  /** Cesium resolves its workers and assets relative to this. */
  cesiumBaseUrl: `${cesiumBase}/`,
  cesiumScriptUrl: `${cesiumBase}/Cesium.js`,
  cesiumStylesheetUrl: `${cesiumBase}/Widgets/widgets.css`,
} as const;
