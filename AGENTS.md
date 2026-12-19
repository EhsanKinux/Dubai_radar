<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Dubai Radar

A web-first, installable (PWA) 3D real-estate marketplace for Dubai that should
feel like a native mobile app. Frontend only so far; the backend comes later.

Read before working:

- `docs/PRODUCT_BRIEF.md`: what the product is, the agreed stack, offline scope.
- `docs/DECISIONS.md`: architecture decisions (folder layout, service worker,
  splash gate, auth, theme, i18n). Add a record when a decision changes.
- `docs/DESIGN_SYSTEM.md`: tokens, contrast, layout and touch rules.
- `.claude/skills/`: `frontend-design`, `web-design-guidelines`,
  `ui-ux-pro-max`. Consult them before building or reviewing UI.

Conventions:

- Routes are thin; code lives in `src/features/<feature>/`. Shared primitives
  are in `src/components/ui`.
- No literals for routes (`src/config/routes.ts`), storage keys
  (`src/config/storage-keys.ts`) or user-facing copy (`src/i18n/messages/en.ts`).
- Colours come from tokens only. Controls are 48 px, touch targets at least
  44 px, inputs 16 px. Use logical properties and `rtl:rotate-180` on
  directional icons. Use the `*-safe` utilities on screen edges.
- `cacheComponents` is on: read cookies only behind `<Suspense>`, and do not
  export `dynamic` or `revalidate`.
- The app is not offline-first. Offline data goes through Dexie
  (`src/lib/db/app-db.ts`), not the service worker. See ADR-002.
- Auth is a mock behind `AuthService`; do not build on its in-memory store.
- Listings come from `listingsService` (server-only, mock today, ADR-008).
  Sample data is invented and the UI says so; keep that label until real data
  arrives. Search state lives in the URL, not in React state.
- Liquid glass (ADR-015, ADR-016) is for controls and chrome: the tab bar,
  buttons, switches, segmented controls and chip rows, map controls, toasts,
  sheets, labels on photos. Cards, photos and text stay solid. `Button` is
  already glass (Glassy's `GlassButton`); give it no radius or background.
  For other surfaces use `GlassPlate` (`components/ui/glass`) first inside a
  `relative isolate` element, never inside a button, link or `<p>`, and never
  under an ancestor with a filter, opacity below 1 or backdrop-filter (enter
  with `animate-rise-glass`, not a fade). A set with one current option uses
  `LiquidGroup` and `liquidItem(selected)` for the sliding droplet; keep the
  selection in the URL or store as before. `src/components/glassyui/` is
  copied Glassy UI code (MIT): do not edit it; colours come from the
  `--glass-*` tokens. Bars and controls are clear by the founder's choice;
  after changing a tint, run `node scripts/glass-contrast.mjs` (sheets,
  toasts and the sand button must stay at 4.5:1).
- Listing photos go through `ListingPhoto` (CDN loader). Do not point
  `next/image`'s built-in optimiser at remote hosts (ADR-008 explains why).
- Billing numbers in `src/features/billing/config/plans.ts` are placeholders
  and no payment code exists. Entitlements are decided on the server, never in
  the client (ADR-009).
- Tab screens go in `src/app/(main)/` and use `Screen`; screens opened from a
  tab go in `src/app/(detail)/` and start with `BackButton` (ADR-010).
- Hidden routes keep their DOM and state (React Activity). Reset transient UI
  in an effect cleanup, and do not use CSS `:has()` to detect what is on screen.
- Files that export a React component export only components, or Fast Refresh
  falls back to a full reload. Put shared constants in `lib/`.
- Do not replace anything in the agreed stack without explaining why first.

Commands:

- `npm run dev`: development server. The service worker is not registered here.
  Only one `next dev` can run per project; if one is already running on port
  3000, use it instead of starting another.
- `npm run build` then `npm run start`: production build; needed to test the
  service worker, offline behaviour and the update prompt.
- `npm run typecheck`, `npm run lint`: both must pass before a change is done.
- `npm run icons`: regenerate the PWA icons from `scripts/generate-icons.mjs`.
- `npm run vendor`: copy MapLibre's worker and CesiumJS into `public/vendor/`
  (git-ignored). Runs automatically before `dev` and `build`.
- `npm run data:city`: rebuild `public/data/city/osm-city.json` from
  OpenStreetMap (Overpass), then the sample buildings' footprints and heights
  (`sample-building-geometry.json`). Commit both; don't edit them by hand.

Map and 3D (ADR-011, ADR-012):

- The map feature is `src/features/map/`; the 3D city is `src/features/map/city3d/`.
  `MapExplorer` owns filters, camera, selection and 2D/3D; `MapCanvas`
  (MapLibre) and `CityView` (Cesium) are views that take props and report taps.
- Never import `cesium` at runtime: it is loaded as a script by
  `city3d/lib/cesium-loader.ts`. Type-only imports are fine.
- Homes on the map are GPU layers from one clustered source. Don't add DOM
  markers per home.
- The Map tab is always light and stands on satellite imagery (ADR-013). Read
  colours with `readMapPalette(element)` from inside the map's
  `data-theme="light"` subtree; add a `--map-*` token rather than a hex value.
  Imagery comes from `config/imagery.ts` (MapTiler with a key, Esri keyless
  for development only).
- Apartments on buildings and their view cones (ADR-014) are computed once in
  `map/lib/unit-geometry.ts` and drawn by both views; don't duplicate the
  geometry in a view. Don't fade towers to reveal cones: 2D cones are the
  custom WebGL layer `map/lib/view-cone-layer.ts` (hatched where hidden), 3D
  cones use a depth-fail appearance.
- Map tokens can reach JS minified (`#fff`); parse colours with the helpers in
  `map-palette.ts`, not by hand.
- 3D data providers are chosen with `NEXT_PUBLIC_CITY3D_PROVIDER` and fall back
  to the keyless `osm` provider. Only `osm` has been run.
- MapLibre's CSS is unlayered and wins over Tailwind utilities on its own
  elements; position the map from a wrapper.

Environment: copy `.env.example` to `.env.local`. `SESSION_SECRET` must be at
least 32 characters.
