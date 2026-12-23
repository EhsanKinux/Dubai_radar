import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.56.1'],
  experimental: {
    // Failed navigations and Server Actions stay pending and retry when the
    // connection returns, instead of throwing. Pairs with `useOffline()`.
    useOffline: true,
  },
  // Off: every corner holds an app control (tab bar, map search and layers).
  // Build and runtime errors still show in development.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        // Last one first: the glass styles are trimmed to what the app uses, then Tailwind runs.
        loaders: ["@tailwindcss/turbopack", "./scripts/trim-glass-css.mjs"],
        as: "*.css",
      },
    },
    // Turbopack cannot make AVIF pictures smaller and says so for each of them.
    // Ours are finished files; it puts them into the build as they are.
    ignoreIssue: [{ path: "**/pictures/*.avif", title: "AVIF image not supported" }],
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        // The service worker must never be served stale, otherwise clients
        // can get stuck on an old build.
        source: "/serwist/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

// Adds `esbuild` to `serverExternalPackages`; the service worker itself is
// bundled by the route handler in `src/app/serwist/[path]/route.ts`.
export default withSerwist(nextConfig);
