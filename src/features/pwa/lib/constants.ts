/**
 * Cache Storage names shared by the service worker (`src/app/sw.ts`) and the
 * page. Changing a name orphans the old cache, so bump deliberately.
 */
export const cacheNames = {
  /** HTML of pages the visitor has opened. May contain signed-in content. */
  pages: "dr-pages",
  /** Hashed build assets under `/_next/static/`. */
  buildAssets: "dr-build-assets",
  /** Output of the Next.js image optimiser. */
  optimizedImages: "dr-optimized-images",
  /** Map engine files from `public/vendor/` (versioned paths). */
  vendor: "dr-vendor",
  /** 3D city datasets from `public/data/`. */
  cityData: "dr-city-data",
} as const;

/** Where the service worker is served from (see `src/app/serwist/[path]`). */
export const serviceWorkerUrl = "/serwist/sw.js";

/** How long a dismissed install suggestion stays hidden. */
export const installDismissalMs = 14 * 24 * 60 * 60 * 1000;
