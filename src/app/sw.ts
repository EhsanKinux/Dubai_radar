/**
 * Service worker source. Bundled by `src/app/serwist/[path]/route.ts` and
 * served at `/serwist/sw.js`; not registered in development.
 *
 * Scope of what it does is deliberately narrow (docs/DECISIONS.md, ADR-002):
 *
 * - precaches the build's static assets and the offline page;
 * - keeps the HTML of pages the visitor has opened, for offline reloads;
 * - answers a failed page load with the offline page.
 *
 * It does not touch RSC, prefetch or Server Action requests. Those go to the
 * network so that Next.js' own offline handling (`experimental.useOffline`)
 * can hold and retry them.
 */
import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  Serwist,
  StaleWhileRevalidate,
  type PrecacheEntry,
  type RuntimeCaching,
  type SerwistGlobalConfig,
} from "serwist";

import { routes } from "@/config/routes";
import { vendorPathPrefix } from "@/config/vendor-paths";
import { cacheNames } from "@/features/pwa/lib/constants";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    // Replaced with the precache manifest at build time.
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const DAY_IN_SECONDS = 24 * 60 * 60;

const runtimeCaching: RuntimeCaching[] = [
  {
    // Build assets are content-hashed, so a cached copy is never stale.
    matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/_next/static/"),
    handler: new CacheFirst({
      cacheName: cacheNames.buildAssets,
      plugins: [new ExpirationPlugin({ maxEntries: 256, maxAgeSeconds: 30 * DAY_IN_SECONDS })],
    }),
  },
  {
    // Map engine files under versioned folders: never stale, fetched on first use.
    matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith(vendorPathPrefix),
    handler: new CacheFirst({
      cacheName: cacheNames.vendor,
      plugins: [new ExpirationPlugin({ maxEntries: 400, maxAgeSeconds: 60 * DAY_IN_SECONDS })],
    }),
  },
  {
    // City datasets: usable offline once loaded, refreshed in the background.
    matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/data/"),
    handler: new StaleWhileRevalidate({
      cacheName: cacheNames.cityData,
      plugins: [new ExpirationPlugin({ maxEntries: 16, maxAgeSeconds: 30 * DAY_IN_SECONDS })],
    }),
  },
  {
    matcher: ({ sameOrigin, url }) => sameOrigin && url.pathname === "/_next/image",
    handler: new StaleWhileRevalidate({
      cacheName: cacheNames.optimizedImages,
      plugins: [new ExpirationPlugin({ maxEntries: 64, maxAgeSeconds: 7 * DAY_IN_SECONDS })],
    }),
  },
  {
    // Full page loads only. Fresh when online; the last copy when not.
    matcher: ({ request, sameOrigin }) => sameOrigin && request.mode === "navigate",
    handler: new NetworkFirst({
      cacheName: cacheNames.pages,
      networkTimeoutSeconds: 5,
      plugins: [new ExpirationPlugin({ maxEntries: 32, maxAgeSeconds: 7 * DAY_IN_SECONDS })],
    }),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // A new worker waits until the visitor accepts the update prompt, which
  // posts SKIP_WAITING (handled by Serwist when this is false).
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: routes.offline,
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();
