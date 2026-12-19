import type * as CesiumNamespace from "cesium";

import { vendor } from "@/config/vendor";

/** The CesiumJS API, as the prebuilt bundle exposes it on `window.Cesium`. */
export type Cesium = typeof CesiumNamespace;

declare global {
  interface Window {
    Cesium?: Cesium;
    CESIUM_BASE_URL?: string;
  }
}

let loading: Promise<Cesium> | null = null;

/**
 * Loads CesiumJS on demand from `public/vendor/` (docs/DECISIONS.md, ADR-012).
 * It is not imported through the bundler: it is several megabytes, only the
 * 3D city needs it, and its workers and assets must be served from a known
 * base URL anyway. Types come from the package; nothing else does.
 */
export function loadCesium(): Promise<Cesium> {
  if (window.Cesium) return Promise.resolve(window.Cesium);

  loading ??= new Promise<Cesium>((resolve, reject) => {
    window.CESIUM_BASE_URL = vendor.cesiumBaseUrl;

    if (!document.querySelector(`link[href="${vendor.cesiumStylesheetUrl}"]`)) {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = vendor.cesiumStylesheetUrl;
      document.head.append(stylesheet);
    }

    const script = document.createElement("script");
    script.src = vendor.cesiumScriptUrl;
    script.async = true;
    script.onload = () => {
      if (window.Cesium) resolve(window.Cesium);
      else reject(new Error("CesiumJS loaded but did not register itself"));
    };
    script.onerror = () => {
      // Let a later attempt (after reconnecting) try again.
      loading = null;
      script.remove();
      reject(new Error("CesiumJS could not be downloaded"));
    };
    document.head.append(script);
  });

  return loading;
}
