import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

import { routes } from "@/shared/config/routes";

/**
 * Bundles `src/app/sw.ts` with esbuild and serves it (and its source map)
 * under `/serwist/`. Prerendered at build time via `generateStaticParams`.
 *
 * `createSerwistRoute` also returns `dynamic`, `dynamicParams` and
 * `revalidate`; they are left out because route segment config is not
 * compatible with `cacheComponents`.
 */

// The offline page has no content hash, so it needs an explicit revision to
// be refreshed on deploy. The commit is stable across server instances.
const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

export const { generateStaticParams, GET } = createSerwistRoute({
  swSrc: "src/app/sw.ts",
  additionalPrecacheEntries: [{ url: routes.offline, revision }],
  globIgnores: [
    // The map engine is large and only some visitors need it;
    // it is cached on first use instead (runtime caching in sw.ts, ADR-011).
    "public/vendor/**/*",
    // Only the phone or the browser asks for these, while the app is installed.
    "public/icons/**/*",
    "public/launch/**/*",
    "public/screenshots/**/*",
    // Every picture is there for upright and wide screens and in two file types,
    // and a device needs one of the four. Kept on first use (sw.ts, ADR-035).
    ".next/static/media/**/*.{avif,webp}",
  ],
  useNativeEsbuild: true,
});
