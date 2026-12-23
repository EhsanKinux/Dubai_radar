# Architecture decisions

Short records of decisions that are not obvious from the code. Add a new record
when a decision changes; do not rewrite history. Product context lives in
[PRODUCT_BRIEF.md](./PRODUCT_BRIEF.md), visual rules in
[DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md), and how the app works today in
[ARCHITECTURE.md](./ARCHITECTURE.md).

Records before ADR-027 name files where they were then. Today `src/components`,
`src/config`, `src/i18n`, `src/hooks` and `src/lib` are in `src/shared`, and
the data parts of `features/auth`, `saved`, `catalogue` and `listings` are in
`src/entities`.

Records before ADR-017 were written while there was no backend, with invented
data behind each interface. Since ADR-018 the accounts are real, and since
ADR-020 all data is.

---

## ADR-001 · `src/` layout with feature folders

**Decision.** Code lives under `src/`. Routes stay thin and import from feature
folders.

```
src/
  app/            routes, layouts, metadata, service worker source
    (auth)/       sign-in, sign-up            shared split layout
    (onboarding)/ welcome                     first-visit introduction
    (main)/       the five tab screens        shared tab bar (ADR-010)
    (detail)/     a home, the plans           pushed over the tabs
  components/
    ui/           design-system primitives (button, input, chip, segmented, rail…)
    layout/       tab bar, screen frame and headers, back button
    brand/        logo, radar emblem, skyline
    theme/        theme switch
  features/
    <feature>/    components/ hooks/ lib/ store/ server/ services/ + actions, schemas, types
                  today: auth, billing, listings, map, onboarding, pwa, splash
  config/         site, routes, storage keys
  i18n/           locale config and message dictionaries
  lib/            cross-feature utilities (boot script, storage, theme, Dexie db)
  providers/      client providers mounted in the root layout
  proxy.ts        request proxy (Next.js 16 name for middleware)
```

**Rules.**

- A feature may import from `components/`, `config/`, `i18n/`, `lib/`, `hooks/`.
  A feature importing another feature is a smell; lift the shared part up.
- Anything under `features/*/server/` is server-only. Client components reach
  the server through Server Actions (`features/*/actions.ts`).
- Route strings come from `config/routes.ts`, storage keys from
  `config/storage-keys.ts`, user-facing copy from `i18n`. No literals in
  components.

**Why.** The map, 3D viewer, listings and offline library will each be large.
Grouping by feature keeps each one deletable and lazy-loadable, and keeps
`app/` readable as a route table.

---

## ADR-002 · PWA: Serwist on Turbopack, explicit offline scope

**Decision.** The service worker is built with `@serwist/turbopack`. Its source
is `src/app/sw.ts`; it is bundled by the route handler in
`src/app/serwist/[path]/route.ts` and served at `/serwist/sw.js`. It is not
registered in development.

**What the service worker does, and nothing more.**

| Request                         | Strategy                     | Cache              |
| ------------------------------- | ---------------------------- | ------------------ |
| Build output and `public/`      | Precache                     | Serwist precache   |
| `/_next/static/*`               | Cache first, 30 days         | `dr-build-assets`  |
| `/_next/image`                  | Stale while revalidate, 7 d  | optimized images   |
| Document navigations            | Network first (5 s timeout)  | `dr-pages`         |
| Failed document load            | Fallback to `/~offline`      | precache           |

It does not intercept RSC, prefetch or Server Action requests. Those go to the
network so that Next.js' own offline handling (`experimental.useOffline`, read
with `useOffline()` from `next/offline`) can hold and retry them. `useOffline()`
reports a failed request, which is more reliable than `navigator.onLine`.

**Product data is not cached by the service worker.** The product is offline
only for: previously viewed properties, saved properties, cached building
information, selected images, downloaded 3D models and downloaded regional geo
data. Structured records go in IndexedDB through Dexie
(`src/lib/db/app-db.ts`); binary payloads go in Cache Storage and are indexed
in Dexie so they can be listed, sized and evicted. TanStack Query is not
persisted wholesale, for the same reason.

**Updates.** `skipWaiting` is off. A new worker waits and the visitor sees an
update prompt; accepting posts `SKIP_WAITING` and the page reloads once the new
worker controls it. Swapping build assets under a running page breaks it.

The prompt listens for Serwist's `waiting` event **and** checks
`registration.waiting` when it mounts. The event alone is not enough: a worker
that finished installing on an earlier visit is already waiting at load, and
its event can fire before the listener is attached, so the prompt never showed
(found and fixed 2026-11-10).

**Offline indicator.** `useOffline()` flips back to "online" every time Next.js
retries a held request, roughly once a second on a dead connection. The banner
therefore reports offline immediately but waits three seconds of steady
connection before hiding, and it can be dismissed
(`features/pwa/components/offline-banner.tsx`).

**What works offline in practice.** Static tab screens are prefetched, so once
the app has loaded, moving between Home, Map and Saved works with no
connection. Screens with a server-rendered part (Profile, Search) show their
static frame and wait. Listing photos come from another origin and are not
cached yet; that belongs with the offline library (saved homes and their
images), not with the service worker's page cache.

**Privacy.** `dr-pages` can hold signed-in HTML, so it is deleted on sign-in and
sign-out (`features/pwa/lib/clear-private-caches.ts`).

**To revisit.**

- The precache takes everything in `.next/static` and `public/` except
  `public/vendor/` and `public/data/` (done 2026-11-13, see ADR-011/012): about
  2.4 MB, of which MapLibre is about 1 MB. Map is a core tab, so it stays
  precached. Cesium is not bundled; its files and the city data are cached on
  first use (`dr-vendor`, `dr-city-data`). Three.js chunks will need the same
  treatment when the building viewer lands.
- `/serwist/sw.js` is served with `Content-Security-Policy: default-src 'self'`.
  Fetching map tiles or 3D Tiles from another origin inside the worker needs a
  `connect-src` entry.
- `@serwist/turbopack` adds `esbuild` to `serverExternalPackages`.

---

## ADR-003 · Splash and first-visit gate without a server round trip

**Decision.** The splash is server-rendered into every page's static shell and
controlled by attributes on `<html>` that an inline boot script sets before
first paint (`src/lib/boot-script.ts`):

- `data-theme` from `localStorage["dr:theme"]`, default dark;
- `data-gate="onboarding"` when `dr:onboarded` is missing, which sends a first
  visit to `/welcome`;
- `data-splash`, so the splash shows once per browser session
  (`sessionStorage`) and never again on in-app navigation.

`SplashController` only removes it (`leaving` → `done`). A CSS animation hides
the splash after 8 s if JavaScript never runs, and `<noscript>` hides it
outright.

**Why.** With `cacheComponents` the shell is static, so reading a cookie in the
layout to decide theme or onboarding would make every page dynamic. Local
storage plus a pre-paint script keeps the shell cacheable and avoids a flash of
the wrong theme. The cost: onboarding state is per device, not per account,
which is the right scope for an introduction.

---

## ADR-004 · Auth: service interface, mock adapter, JWT cookie session

**Superseded by ADR-018** (2026-12-19): the mock and the JWT are gone; the
backend owns accounts and sessions. Kept for history.

**Decision.**

- `features/auth/services/auth-service.ts` defines `AuthService`. The only
  implementation today is `mock-auth-service.ts`: in memory, scrypt password
  hashes, constant-time comparison, a decoy hash for unknown emails, emails
  normalised to lower case. The real backend replaces this one file.
- Server Actions (`features/auth/actions.ts`) validate with the same Zod
  schemas the forms use, call the service, then set the session.
- The session is an HS256 JWT (jose) in an httpOnly cookie `dr_session`,
  `sameSite=lax`, `secure` in production, 30 days. `SESSION_SECRET` must be at
  least 32 characters.
- `src/proxy.ts` redirects signed-in visitors away from `/sign-in` and
  `/sign-up`. It is a convenience, not access control: anything protected must
  check the session where the data is read.
- "Continue with Google" is present in the UI and shows a notice. It will be
  wired when the backend provides the OAuth flow.

**Known limits of the mock.** Accounts disappear on server restart and are not
shared between instances, while already issued session cookies stay valid.
There is no rate limiting, email verification or password reset. None of this
is production auth; it exists so the screens, validation and session plumbing
are real.

**Server Action redirects.** Actions are called inside `startTransition`, and
the `catch` calls `unstable_rethrow(error)` first so the framework's redirect
is not swallowed.

---

## ADR-005 · Theme: CSS variables, dark first

**Decision.** Colours are CSS custom properties in `src/app/globals.css`,
mapped to Tailwind with `@theme inline`. `:root` holds the light theme,
`[data-theme="dark"]` the dark one, and the document defaults to dark. A subtree
can pin a theme with `data-theme` (the auth brand panel does). Brand constants
(`--brand-*`) are identical in both themes and are used where the surface must
not change: splash, icons, auth artwork.

Details and contrast figures are in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

---

## ADR-006 · UI primitives are owned, shadcn-style

**Decision.** `components/ui/*` are written in this repo following shadcn/ui
conventions (`cva` variants, `cn`, Radix `Slot`), with `components.json`
configured so more can be added with the shadcn CLI. They are edited to fit the
design system rather than used as shipped: 48 px controls, 16 px input text,
logical properties, tokens instead of the default palette.

**Why.** A native feel on phones needs different defaults from a desktop
dashboard kit, and owning the primitives is the point of shadcn.

---

## ADR-007 · i18n: English now, RTL-ready, no locale routing yet

**Decision.** All copy lives in `src/i18n/messages/en.ts` and is read through
`messages`. `i18n/config.ts` lists locales and their direction; the root layout
sets `lang` and `dir` from it. Layout uses logical properties (`ps-*`, `pe-*`,
`ms-*`, `border-e`, `inset-inline`) and directional icons carry
`rtl:rotate-180`.

Locale routing (`/[locale]/…`), a per-locale dictionary lookup and an Arabic
typeface are deferred until Arabic is scheduled.

**Why.** Adding a `[locale]` segment now would touch every route and the
service worker for no visible benefit. Keeping copy out of components and
layout direction-agnostic is the part that is expensive to retrofit, so that is
done now.

---

## ADR-008 · Listings: service interface, sample catalogue, URL-driven search

**Decision.**

- `features/listings/services/listings-service.ts` defines `ListingsService`
  (featured homes, areas, projects, search, one home, ids to prerender). The
  only implementation is `mock-listings-service.ts`, which reads
  `data/sample-listings.ts`. The Orval-generated client replaces the mock behind
  the same interface. The service is server-only; Client Components receive
  results as props.
- `schemas.ts` holds the Zod schemas; the `Property` and `SearchFilters` types
  are inferred from them. The same `propertySchema` validates snapshots read
  back from IndexedDB, so data written by an older build is dropped instead of
  crashing the screen.
- **Sample data is labelled as sample.** Areas are real; buildings, developers,
  agencies, prices and homes are invented, and the photos are stock images. The
  home screen and every property page say so.
- **Search state lives in the URL** (`/search?q=&purpose=&type=&beds=&area=`).
  The text field is a GET form (`next/form`) and every filter chip is a link to
  the same screen with one value changed. Nothing is held in React state, so a
  search can be shared, survives a reload and works without JavaScript. Filter
  links use `replace` so Back leaves search instead of undoing taps one by one.
  Bad values in a link fall back to defaults (`searchFiltersSchema` uses
  `.catch`).
- **Buy / Rent on the home screen** is client state (a small Zustand store), so
  the page stays one static shell: both featured rails are rendered on the
  server and the client shows one.
- **Property pages** are prerendered for every id from `generateStaticParams`
  and stream into a static frame behind `<Suspense>`, which keeps navigation
  into them instant (Next.js flags `params` read outside Suspense).
- **Saved and recently viewed homes** are stored on the device with Dexie
  (`lib/device-library.ts`) and read through TanStack Query with
  `staleTime: Infinity`; every write updates or invalidates the cache itself.
  Sign-out clears both tables and the query cache. There is no account sync
  yet: when the backend exists it becomes the source of truth for saved homes
  and the device copy becomes the offline cache.

**Photos.** `ListingPhoto` uses a `next/image` custom loader that asks the
image CDN (Unsplash today) for the width the browser needs. The built-in
optimiser is deliberately not used for remote photos: it makes the Next.js
server fetch the original, which adds a hop for an image a CDN already resizes,
and on a machine behind an HTTP proxy the server cannot reach the CDN at all
(Node's `fetch` ignores `HTTPS_PROXY` unless `NODE_USE_ENV_PROXY=1`; this
failed with `ECONNRESET` during development). `lib/photo-url.ts` is the one
function to change when the backend serves its own media.

**Update 2026-11-13.** The sample catalogue now has about 530 homes: the 12
hand-written ones plus a deterministic generator
(`data/generate-sample-listings.ts`, seeded, so ids and prices are stable
across servers and builds) that fills each community, with apartments placed
in 17 sample buildings and houses scattered around anchor points. Homes carry
`location` and, for apartments, `buildingId`; buildings are invented names
placed on real towers so they line up with OpenStreetMap footprints. Search
shows 24 results at a time with "Show more" (`?show=48`, capped at 240) and a
"Show on map" link with the same filters. Only the hand-written homes are
prerendered; generated ones render on first request. The Search tab now
returns to the last search (ADR-010 update).

**To revisit.** Sorting; a price and size filter; `"use cache"` on the service
calls once they are real network requests; JSON-LD on property pages.

---

## ADR-009 · Billing: plans are placeholders, entitlement is server-side

**Context.** The founder's model: free browsing, a subscription for more 3D
views, and in-app purchases for additional views.

**Decision (for now).**

- `features/billing/config/plans.ts` holds allowances and prices used by the
  Plans screen. **Every number in it is a placeholder.**
- No payment code exists. Purchase buttons show a notice that payments are not
  open and nothing was charged; they do not pretend to start a checkout.
- Nothing in the client grants access. When 3D viewing ships, the server
  decides whether a view is allowed and counts it; the client only displays
  the result. A counter kept in the browser would be trivially bypassed.

**Open questions for the founder.**

- Payment route. A PWA can take card payments directly (for example Stripe).
  If the app is later wrapped for the App Store or Google Play, digital goods
  sold inside it generally have to use the store's own billing, with its fees
  and review rules. This choice shapes the backend, so decide it before
  building checkout.
- What one "3D view" is (per home, per session, per day?) and whether unused
  views roll over.
- Prices, a yearly plan, a free trial, and what agents or agencies pay.

---

## ADR-010 · App shell: five tabs, detail screens pushed over them

**Decision.**

- `(main)/layout.tsx` renders the tab bar for Home, Search, Map, Saved and
  Profile. Map is the raised centre tab because the map is the product's
  signature. On phones and tablets it is a bottom bar; from `lg` up the same
  component is a rail on the start edge. There is one navigation component and
  one set of destinations at every size.
- Screens opened from a tab (`/properties/[id]`, `/plus`) live in `(detail)/`,
  outside the tab layout. They cover the bar and carry a Back button, like a
  pushed screen in a native app. `BackButton` goes back in history when the
  previous entry is ours (Navigation API) and otherwise links to a fallback, so
  a page opened from a shared link is never a dead end.
- Tapping the tab you are on scrolls its screen to the top.
- **State between tabs.** With Cache Components, Next.js hides a route it
  leaves instead of unmounting it (React `<Activity>`, up to three routes), so
  a tab keeps its state and Back restores scroll position. Two consequences:
  a hidden route's DOM is still in the document, so CSS `:has()` cannot tell
  whether the tab bar is on screen (the bar sets `data-tabbar` on `<html>` from
  an effect instead, which Activity cleans up); and transient UI (open menus)
  must be reset in an effect cleanup.
- `--overlay-bottom` (set when `data-tabbar` is present, below `lg`) lifts
  bottom-anchored overlays such as the update prompt above the bar.
- **Guests can use every tab.** Browsing, searching and saving on the device
  need no account; the Profile tab is where sign-in is offered. Listings pages
  must stay public for search engines anyway.
- ~~The Map tab is a stand-in.~~ Replaced by the live map on 2026-11-13
  (ADR-011, ADR-012).

**Update 2026-11-13: each tab returns to where it was left.** The tab bar
remembers the last URL of each tab's own screen for the session
(`components/layout/tab-memory.ts`) and links to it, so going back to Search
keeps the filters and going back to Map keeps the camera and the 2D/3D view.
Activity already kept component state; this keeps the URL-held state too.
Because the hidden Map tab stays mounted, its URL writer refuses to write
unless `/map` is the current path, and its resize handler ignores the
zero-size box a hidden route has. Without those guards a hidden map wrote its
camera into the Home page's URL.

---

## ADR-011 · The 2D map: MapLibre, OpenFreeMap tiles, GPU layers, viewport loading

**Decision.**

- **Engine and tiles.** MapLibre GL JS 6 with OpenStreetMap vector tiles in the
  OpenMapTiles schema from OpenFreeMap: no key, no usage limits, building
  heights included. Everything provider-specific (tile and glyph URLs, fonts,
  attribution, bounds) is in `features/map/config/map-config.ts`; switching to
  MapTiler or self-hosted Protomaps changes that file only.
- **Our own basemap style** (`lib/basemap-style.ts`), quiet so that homes and
  selections carry the colour. Map colours are CSS tokens (`--map-*` plus the
  app's `--primary`, `--signal`…), read at runtime (`lib/map-palette.ts`).
  A theme switch repaints the same layers with `setPaintProperty`
  (`applyPalette`) instead of reloading the style, so sources and selection
  survive.
- **No DOM markers.** Homes are one clustered GeoJSON source drawn by the GPU
  (circles, counts, price labels formatted by a style expression). Homes in one
  tower share a point, so they never split; tapping such a cluster opens the
  building instead of zooming forever. Amenity icons are Lucide outlines drawn
  into map images (`lib/amenity-icons.ts`).
- **Viewport loading.** On `moveend` the visible box is snapped outward to a
  0.02° grid and fetched from `GET /api/map/listings?bbox=…&filters`, cached
  for 60 s. Snapping makes panning repeat the same URLs, and TanStack Query
  keeps the previous points on screen while the next box loads. **At real
  scale** this endpoint becomes vector tiles from the backend (PostGIS
  `ST_AsMVT`, server-side clustering); the layer definitions stay and only the
  source changes from `geojson` to `vector`.
- **Density and price.** Density is a heatmap layer. Price is a grid of
  ~400 m cells coloured by the median price per square foot of the homes in
  each (`lib/price-grid.ts`). A heatmap can't show price because it sums
  weights: it would show where expensive homes are numerous, not what homes
  cost. At scale the grid should come precomputed from the backend (H3 cells).
- **Buildings.** 3D extrusions come from the tile's `building` layer. Tapping
  one selects it. If one of our sample buildings lies inside the tapped
  footprint, or within 60 m of the tap, the sheet shows that building and its
  homes. Otherwise it shows the tile's height and "no homes listed yet". The
  selected footprint is re-drawn in sand from the rendered tile feature (tile
  features can be clipped at tile edges; acceptable for a highlight).
- **Communities, amenities, geographic search.** Community outlines (the six
  sample areas, approximate) and amenities (30 real places, approximate
  positions) are sample data behind `PlacesService` / `ListingsService`,
  labelled as such. The search box searches areas, buildings and places
  locally and flies there; its last option hands the words to homes search.
  A real geocoder replaces it with the backend.
- **State in the URL.** Filters use the same keys as `/search`; the map adds
  `at=lng,lat,zoom,bearing,pitch`, `view=city`, and `home` or `building`.
  Written with `history.replaceState`, which Next.js syncs with
  `useSearchParams` without a navigation. Layer toggles are a per-device
  preference in `localStorage` (`dr:map-layers`), not in the URL.
- **Loading.** MapLibre and its CSS load with the Map tab only
  (`next/dynamic`, `ssr: false`). Its web worker is copied to
  `public/vendor/maplibre-<version>/` by `scripts/copy-vendor.mjs` (runs before
  `dev` and `build`), because the code-split library can't find it on its own.

**Gotchas found while building it.**

- MapLibre's stylesheet is unlayered, so it beats Tailwind's layered
  utilities: the map container's `position: relative` overrode `absolute`, and
  the map rendered 300 px tall. The container now sits inside a positioned
  wrapper.
- A home linked from another screen loaded before the lazily loaded map
  existed, so the fly-to was lost. The canvas now reports `onReady` and the
  explorer waits for it.
- The 2D map under the 3D city keeps its old camera. Leaving the city must use
  the camera the city reported, not the hidden map's.

**To revisit.** Server vector tiles and clustering at real volumes; terrain;
a "draw an area" search; locate-me (needs a permission prompt done well);
keyboard access to individual markers beyond the list in Search.

---

## ADR-012 · The 3D city: CesiumJS behind a data-provider adapter

> **Superseded by ADR-024 (2026-12-21):** the 3D city is removed. Kept for its
> research into 3D data providers. What later decisions say about the 3D city
> no longer applies.

**Context.** Realistic 3D Dubai data is not free. The options, as of
2026-11:

| Provider | Look | Access | Cost and terms |
| --- | --- | --- | --- |
| Google Photorealistic 3D Tiles | Photogrammetry, Google Earth look, Dubai covered | Google Maps Platform key, Map Tiles API | Metered per root-tile request after a free allowance; Google attribution required; caching beyond the session not allowed (no offline); restrictions on use with non-Google geocoders |
| Cesium ion (OSM Buildings, World Terrain, Bing imagery) | Grey OSM buildings on terrain and aerial imagery | ion token | Free Community plan is non-commercial only; commercial use needs a paid plan |
| Own hosted 3D Tiles | Whatever we license: photogrammetry from a survey provider, developer BIM/CAD models converted to 3D Tiles | Our CDN | Licence for the capture (usually the largest cost), conversion, storage and egress |
| OpenStreetMap footprints (keyless) | Extruded massing, accurate heights where tagged | None | Free, ODbL: attribution, share-alike for the derived database |

**Decision.**

- CesiumJS 1.147, loaded on demand from `public/vendor/cesium-<version>/` as a
  script (`city3d/lib/cesium-loader.ts`), not through the bundler: it is
  several MB, only the 3D city needs it, and its workers and assets must be
  served from a known base URL anyway. Types come from the package. Uses
  `CesiumWidget` (no Viewer UI) and `requestRenderMode`, so a still scene
  costs no GPU time.
- **Provider adapter** (`city3d/providers`): `osm` (default, keyless),
  `google`, `ion`, `tileset` (our own `tileset.json`). Chosen with
  `NEXT_PUBLIC_CITY3D_PROVIDER`; keys in `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`,
  `NEXT_PUBLIC_CESIUM_ION_TOKEN`, `NEXT_PUBLIC_CITY3D_TILESET_URL`. These are
  public by nature (the browser calls the provider), so each must be
  restricted to our domains in the provider's console. A provider without its
  key, or one that fails to load, falls back to `osm`. Only `osm` has been run;
  the other three are written against the Cesium API and untested until keys
  exist.
- **Keyless city data** is built by `npm run data:city`
  (`scripts/fetch-city-data.mjs`): OpenStreetMap buildings with a height or
  level tag, 12 m and taller, from Dubai Marina to Downtown, plus coastline,
  open water and the main roads, from the Overpass API. About 2,700 buildings,
  1.2 MB of JSON (about 350 KB gzipped), committed under `public/data/city/`.
  Building parts replace their outline, as in OSM's 3D convention. The
  provider extrudes them as one Cesium `Primitive` with per-instance colours,
  so selection and theme changes recolour instances instead of rebuilding
  geometry.
- **Overlays are ours and provider-independent** (`city3d/lib/city-overlays.ts`):
  a pin and a label over each sample building with homes (counted for the
  current Buy / Rent choice), community outlines clamped to the ground, and a
  selection marker for providers that can't single out a building
  (photogrammetry is one mesh). Positions come from our data, never from the
  model, so every marker maps to a real building id (brief, section D).
  Cesium has no label collision, so labels are decluttered in screen space
  after each camera move; the pins stay, so every building can be tapped.
- **One state for both views.** The explorer owns filters, camera and
  selection; the city reports taps and camera moves and takes the selection
  and "fly here" as props, exactly like the 2D map. Camera conversion between
  zoom / pitch / bearing and range / pitch / heading is in
  `city3d/lib/city-camera.ts` and `lib/camera.ts`.

**What this does not do yet.** Photorealism (needs a provider decision and a
key); terrain; shadows and time of day; buildings beyond the Marina to
Downtown strip in the keyless data; the sea as a filled surface (the keyless
ground shows the coastline as a line); the building interior viewer
(Three.js / React Three Fiber) and the view-from-apartment feature, which need
floor and unit data. They are the next step.

**Recommendation on data.** Ask Google for Map Tiles API pricing at the
expected traffic and confirmation that the terms allow this use, and, in
parallel, ask a Dubai survey or photogrammetry provider to quote licensed 3D
Tiles of the launch communities. Owning the data is the only route to offline
3D and to per-building selection in a realistic model.

**Update 2026-11-19.** The keyless city stands on satellite imagery (ADR-013)
and draws buildings only; the coastline, water and road lines were removed
from `osm-city.json` (now about 720 KB). Buildings are slightly translucent so
the ground reads between them, and a selected building turns see-through sand
so its apartments and cones stay visible. (Superseded the same day: towers are
opaque again so cones can be drawn through them; see ADR-014's update.)

---

## ADR-013 · The map is light-only, on satellite imagery

**Context.** The founder asked for the map to be light in every app theme and
for the ground to look like the real place, not a drawn map.

**Decision.**

- **Imagery** (`features/map/config/imagery.ts`), used by both the 2D map and
  the 3D city:
  - with `NEXT_PUBLIC_MAPTILER_KEY`, MapTiler Satellite (512 px tiles, z20).
    Commercial use is allowed on MapTiler's plans; the key is public by nature
    and must be restricted to our domains;
  - without it, Esri World Imagery, keyless, **for development only**: Esri's
    terms require an ArcGIS account for production apps. Set the MapTiler key
    before launch.
- **2D style** (`lib/basemap-style.ts`): imagery at the bottom, then thin
  main roads, 3D buildings at 82% opacity and place names in white with a dark
  halo. The drawn land, water and park fills were removed.
- **Light-only.** Map tokens live in `:root` with one value each; the light
  theme block also matches `[data-theme="light"]`, and the Map page, the
  explorer and both canvases pin `data-theme="light"`. The palette is read from
  the map's own element, so the theme switch no longer repaints the map (that
  code was removed from the canvas, the city view and the 3D providers). The
  `dark:` variant now ignores anything inside a light-pinned subtree.
- **3D city** gets the same imagery on its globe
  (`city3d/lib/imagery.ts`) and a daylight sky atmosphere. Google
  photorealistic tiles bring their own ground; Cesium ion uses its own imagery.

**Consequences.** Imagery is the heaviest part of the map's network use;
caching it offline is not allowed by Esri's terms and is limited on MapTiler's,
so the offline map stays out of scope (ADR-002). Text and outlines over photos
need a halo or a bright colour (`--map-highlight`), never the dark sand used on
paper.

---

## ADR-014 · Apartments on the building, and the view each one faces

**Context.** Every listed apartment should appear on its building, and
selecting a building should show which way each apartment looks.

**Decision.**

- **Data.** A home has `unitNumber` and `facing` (compass bearing of the main
  windows) besides `floor`. A building has a `footprint` and `heightMetres`.
  In the sample:
  - footprints and heights come from OpenStreetMap: `npm run data:city` now
    also runs `scripts/build-building-geometry.mjs`, which picks the tallest
    OSM building or part at each sample building and writes
    `listings/data/sample-building-geometry.json`;
  - `facing` points from the building to the landmark the listing names
    ("Burj Khalifa view" faces Burj Khalifa; "Sea" faces north-west), so the
    cone shows what the listing promises (`listings/data/unit-details.ts`);
  - unit numbers are floor plus a position around the plate, unique per
    building.

  The backend replaces all of this with surveyed unit data, keyed by the real
  unit id (brief, section D).
- **Geometry** (`map/lib/unit-geometry.ts`, pure and shared): the facade point
  is where a ray from the footprint's centre in the facing direction leaves the
  footprint (plus 2 m); its height is the floor's share of the building's real
  height. The cone is a 60° wedge from there at window height, 320 m long plus
  2 m for every metre of height, at most 900 m.
- **2D map.** fill-extrusion is the one MapLibre layer that can draw above the
  ground, so floors, cones and apartment markers are thin extrusions with a
  base: listed floors as sand bands just outside the walls, apartments as 5 m
  teal blocks (tappable). Cones were 1.5 m slabs at window height with other
  towers faded to 38%; replaced the same day (see the update below).
- **3D city** (`city3d/lib/unit-overlays.ts`): the same placements as extruded
  floor bands, points on the facade (tappable), translucent cones, and an
  outline and label for the singled-out apartment.
- **Selection.** A building selection can carry `focusHomeId`; the URL keeps
  it as `?building=…&home=…`. Tapping an apartment marker in either view, or
  its eye button in the sheet, singles it out.

**Limits.** The cone shows direction, not obstruction: nearby buildings that
would block the view are not tested yet. The facade point assumes windows on
the wall the unit faces, which real floor plans may contradict. Sample data
only.

**Next.** Obstruction check against OSM massing (ray-cast from the window to
the landmark), a "see the view" camera at window height, then the building
viewer with real floor plans.

**Update 2026-11-19 (cone visibility).** The founder did not want other towers
faded while a building is focused. Instead, cones are drawn _through_ towers:

- **Towers are never faded.** The 2D buildings keep their opacity; in 3D they
  are opaque (a selected tower is solid sand) so they write depth.
- **2D cones are a custom WebGL layer** (`map/lib/view-cone-layer.ts`,
  `renderingMode: "3d"`), not fill-extrusions. It shares MapLibre's depth
  buffer and draws each cone twice: where a building is in front (depth test
  GREATER) faint and hatched, elsewhere (LEQUAL) in full colour. Cones are
  flat fans at window height with anti-aliased, screen-constant edges.
- **3D cones** use Cesium's `depthFailAppearance` with a fainter
  `depthFailColor`; the focused apartment's marker ignores depth.
- **Focus.** With an apartment singled out, its cone is bright sand
  (`--map-highlight`) with a white rim, and the other cones drop to a trace.
- **Camera.** Singling out an apartment (eye button or marker) frames its cone
  side-on: bearing perpendicular to the facing (the shorter turn), pitch 45°,
  zoom fitted to the cone's length, centred 40% along the cone. In 3D, which
  has no screen offset, the target moves towards the viewer so the cone
  clears the sheet (`cameraOnUnit`, `liftAboveSheet` in `map/lib/camera.ts`).

Considered: drawing cones always on top (rejected: they look like they float in
front of towers they pass behind) and relying on the camera alone (rejected: a
cone behind a neighbour still vanished). Cost: one small shader program. The
layer sets its own depth and blend state each frame; the layers drawn after it
(clusters, labels) were checked to render normally.

---

## ADR-015 · Glass: Glassy UI's surface on the floating layer

**Status.** 2026-12-14. The founder asked to use [Glassy UI](https://glassyui.com/)
and chose to install it (option "Install Glassy UI anyway") over recreating its
material in our own CSS, with glass on the floating layer only. **Amended the
same day by ADR-016**: the glass is now clear, controls (buttons, switches,
chips) and sheets are glass too, and the tints below were replaced. The
installation, the plate pattern, the theme bridge and the limits here still
hold.

**Decision.** Glassy UI's `glass-surface` registry item is installed with the
shadcn CLI (`npx shadcn@4.14.1 add @glassyui/glass-surface`): ten files in
`src/components/glassyui/`, MIT licensed (notice in `LICENSE` there), kept
unedited so the CLI can update them. The CLI also registered `@glassyui` in
`components.json`; no npm package changed (its one dependency, `clsx`, was
already installed). App code uses it only through
`GlassPlate` (`components/ui/glass.tsx`), on the floating layer:

- the tab bar and the desktop rail;
- the Map tab's controls: place search, layers button, Buy/Rent and Map/3D
  switches, price legend, load-error note;
- the update and offline toasts;
- labels and round buttons on photos (card labels, the heart, the property
  page's back button).

Content stays solid: cards, forms, dialogs, the map's selection and layers
sheets. Long text over satellite imagery or photos loses contrast through glass,
and Apple's own guidance keeps glass to the controls that float over content.

**How it fits the app.**

- **A plate, not a wrapper.** `GlassSurface` is a `div` with
  `overflow: hidden` and `contain: paint`. Wrapping controls in it would clip
  the raised Map tab and every child's focus ring, and would put a `div` inside
  `<button>` and `<p>` (invalid HTML; in a `<p>` it breaks hydration).
  `GlassPlate` is a `GlassSurface` placed first inside the element that should
  be glass, `absolute inset-0 -z-10`, inheriting that element's radius. The
  element must be positioned and a stacking context (`relative isolate`).
  Buttons get the plate beside them in a wrapper (`SaveButton`, the layers
  button, the back button). Photo labels changed from `<p>` to `<div>`. The
  place search uses `relative z-10` instead of `isolate`, so its option list
  still opens above the switches below it.
- **One theme source.** Glassy's `GlassProvider` (in `AppProviders`, as
  `GlassBridge`) is given our theme as `defaultTheme`, and we never call its
  `setPreferences`, so it stores nothing. `data-lg-theme` mirrors `data-theme`:
  the root layout renders `dark`, the boot script sets the saved theme before
  paint, and `setTheme` sets both in the same frame. The boot script also sets
  `data-lg-quality` before paint with the provider's own rule (low with reduced
  transparency or at most 4 GB of memory, medium on touch screens or with
  reduced motion), so the blur does not change when the provider hydrates.
  The Map tab pins `data-lg-theme="light"` wherever it pins `data-theme="light"`.
- **Our colours, its physics.** Glassy's frost defaults to a 2 to 15% white
  veil, which does not keep text readable over a photo or the satellite map.
  Two utilities in `globals.css` tint the frost from our tokens:
  `glass-chrome` (`--glass-tint`: night at 75% with the backdrop dimmed to
  0.45 in dark, white at 88% in light) and `glass-photo` (night at 55%,
  backdrop at 0.7, in both themes). Each keeps 4.5:1 for its text over a pure
  white or black backdrop (`node scripts/glass-contrast.mjs`). Glassy's
  `--lg-foreground`, `--lg-border` and `--lg-opaque-surface` are mapped to our
  tokens (unlayered, so they win over its layered CSS). Everything else comes
  from the library: blur caps per preset, the lit rim and specular hairline,
  grain, the lens, and the fallbacks for reduced transparency (opaque, in our
  surface colour or brand night), increased contrast and forced colours.
- **Materials.** `bar` (preset prominent, no lens), `control` (preset control,
  lens on), `photo` (preset subtle, no lens). The lens is kept off large and
  numerous surfaces because it re-filters every frame the content behind it
  moves.
- **Types.** `src/types/view-timeline.d.ts` declares `ViewTimeline`, which the
  refraction hook uses and TypeScript's DOM types lack.

**Considered.** Recreating the material in our own CSS with no dependency (the
architect's recommendation: no second set of tokens, about 25 KB (gzipped)
less to download, the same look on iPhone and Android); the founder preferred
the library. Glassy's own controls (GlassButton, Segmented Control, Tabs, Dock,
Sheet): rejected, because they duplicate our primitives with other sizes, a
blue accent and their own focus style. Glass sheets and dialogs: rejected for
readability.

**Costs and limits.**

- `liquid.css` holds the styles of all 38 Glassy components and loads on every
  page: 102 KB minified, about 17 KB gzipped, render-blocking. The glass and
  lens code adds about 8 KB of gzipped JavaScript.
- The edge lens works only in Chromium (Chrome, Edge, Android). Safari,
  including the installed app on iPhone, and Firefox show the same frost
  without refraction.
- A blur sees nothing past its backdrop root. No ancestor of a plate may have
  a `filter`, an `opacity` below 1, a `mask`, a `clip-path` or a
  `backdrop-filter`. The two toasts fade in with `animate-rise`, so their blur
  appears when the 0.7 s fade ends.
- Glassy UI is pre-1.0 (0.1.0) with one maintainer. We own the copy; to update,
  re-run the CLI and check the glass again (`src/components/glassyui/README.md`).
- In the light theme the tab bar has no border: over plain paper its edge is
  the library's soft shadow.

**Not done.** The MapLibre attribution control (drawn by MapLibre, not React)
and the 3D city's credits block (small print) keep their plain translucent
styling. The close button inside the solid selection sheet is not glass.

## ADR-016 · Liquid glass: clear glass, glass controls and the sliding droplet

**Status.** 2026-12-14. Amends ADR-015. After the first pass the founder found
that buttons and screens did not read as liquid glass, and asked for tab
changes that feel like Glassy UI's site. Asked up front, they chose:

- clarity: **"Fully clear, like the demo"** (Glassy's own veil) over the
  recommended clear rim with a readable middle;
- tab bar: **a floating glass capsule** with a droplet that slides between tabs;
- the Map tab: **the middle tab with a sand icon**, no longer a raised circle;
- scope: **all controls and chrome**: buttons, switches, chips, the tab bar,
  the map controls, toasts and sheets. Cards, photos and text stay solid.

**Decision.**

- **Clear glass.** `--glass-tint` is now Glassy's veil: white at 2% in dark
  with the backdrop not dimmed, white at 15% in light. The tab bar, the map
  controls, switch tracks and photo labels are clear glass.
- **Denser glass where Glassy uses it.** Glassy itself keeps sheets, dialogs
  and toasts readable; so do we. Sheets and dialogs are its *slab*
  (`glass-sheet`: a 3 px frost that lets the page show through, night at 30%
  with the backdrop dimmed to 0.16 in dark, white at 87% in light). Toasts are
  its *overlay surface* (`glass-overlay`). Both keep 4.5:1.
- **Glass buttons.** `Button` renders Glassy's `GlassButton`: `default` is its
  *prominent* button (sand glass), `secondary` its *primary* (clear glass, lit
  rim), `ghost` its ghost; `link` stays text. A press sets the slab down and
  lights it from the fingertip. Buttons are capsules; heights stay 48 and 44 px.
- **The droplet.** `LiquidGroup` (`components/ui/liquid-group.tsx`) runs
  Glassy's `useLiquidIndicator`, the motion of its Tabs and Segmented Control:
  the droplet lifts, stretches toward the new option and lands with a small
  bounce; reduced motion jumps. It marks the current tab, every segmented
  switch (theme, home hero, search, the map's Buy/Rent and Map/3D city, the
  layers sheet's mode) and single-choice chip rows (search filters, the layers
  sheet's type and bedrooms). Switches and the phone tab bar also let a finger
  drag the droplet to another option.
- **The tab bar** is a capsule floating above the bottom edge (Glassy's dock
  shelf with the slate well of its light switches, so the white droplet shows
  in both themes), and a column on the start edge from `lg` up. A tapped tab
  shows as current at once, so the droplet sets off with the finger.
- **Glassy's switch** (`GlassSwitch`, knob turns to glass under a finger) for
  the layers sheet's on/off rows; the whole labelled row is the target.
- **Sheets.** `DialogSheet` and the map's selection sheet are slabs. The dialog
  slides up on open and down on close (`@starting-style`); the selection sheet
  and toasts enter with `animate-rise-glass`, which moves without fading.
- **Sand everywhere Glassy says blue.** Its accent, switch, focus ring, muted
  text and prominent button tokens are mapped to ours. The prominent face is
  the backdrop run through a filter chain: sepia's hue (about 39°) is sand's,
  so `grayscale contrast(0.2) brightness sepia saturate brightness` turns any
  backdrop into sand light enough for the dark label (9:1 or more) in dark, and
  bronze dark enough for the light label (5.6:1 or more) in light.

**How it fits the app.**

- **Our group, Glassy's motion.** Glassy's `GlassTabs` and
  `GlassSegmentedControl` hold state in Radix Tabs and RadioGroup with buttons.
  Our options are often links (state in the URL, tab routes), and the tab bar
  is navigation, not a tab list. `LiquidGroup` supplies the markup and keeps
  the selection where it already lives; options carry `liquidItem(selected)`
  (`lib/liquid.ts`: `data-liquid-item` and `data-state`, which the hook
  watches). It uses Glassy's own bubble classes (`lg-tabs-list`,
  `lg-tabs-indicator`), so the droplet keeps its glass and its
  reduced-transparency, increased-contrast and forced-colour fallbacks.
- **Chips are translucent** so the droplet shows through them as it slides.
  Multi-choice chips (nearby amenities) have no droplet and keep their tint.
- **Photo labels** are clear glass with a faint night veil (12%, backdrop at
  0.85) plus `text-on-photo`, a soft night shadow on the text and icons.
- **The map's attribution** was hidden behind the old opaque bar: MapLibre's
  unlayered `bottom: 0` beat the Tailwind offset meant to lift it. An unlayered
  rule in `globals.css` (`[data-map-canvas]`) now lifts the bottom controls
  above the tab bar, so the credit stays visible behind clear glass.
- **Files.** `glass-button.tsx` and `lib/liquid-motion.ts` were copied verbatim
  from Glassy's registry; `glass-switch.tsx` was added with the CLI, which
  confirmed the shared files identical. New npm dependency:
  `@radix-ui/react-switch`.

**Accessibility.** Clear glass means text on the tab bar, the map controls,
switch tracks and photo labels takes its contrast from whatever is behind it.
Over the navy pages it holds; over a white photo behind dark glass, or a dark
map behind light glass, it can drop to between 1 and 2.6:1
(`node scripts/glass-contrast.mjs` reports these and no longer enforces them).
This departs from the 4.5:1 rule on those surfaces by the founder's choice.
What still holds: sheets, dialogs, toasts and the prominent button keep 4.5:1
and the script fails if they drop; `prefers-contrast: more` turns every glass
nearly solid (5.3:1 or more); reduced transparency makes it opaque (Glassy's
guard); photo labels carry a text shadow. To make the bar and controls readable
everywhere, raise `--glass-tint` (ADR-015's values held 4.5:1).

**Considered.** A clear rim with a readable middle (Glassy's header technique;
recommended, declined). Glassy's `GlassTabs`, `GlassSegmentedControl` and
`GlassDock` as they are (see above). Keeping the raised Map circle (declined).
Glass cards over an ambient backdrop on every screen (declined: a bigger brand
change and heavier on phones).

**Costs and limits.**

- Filled glass buttons run Chromium's edge lens, an SVG filter each; a screen
  has a handful. Safari and Firefox show the frost without refraction.
- The dialog's exit slide needs `transition-behavior: allow-discrete` and the
  `overlay` property; where they are missing the sheet closes without it.
- The droplet drags along a row only: off on the desktop column and on chip
  rows that scroll sideways.
- In development the first visit to a route compiles it and stalls the page,
  so the droplet can jump instead of glide; production does not.
- Not yet checked on a real iPhone or Android phone.

**Not done.** Text inputs (the search fields, forms) are unchanged; Glassy's
input was not adopted. Cards stay solid.

## ADR-017 · Backend in Rust, called by the Next.js server through Orval

**Status.** 2026-12-19. The architect recommended NestJS (TypeScript: shared
Zod schemas, official payment SDKs, faster iteration). The founder chose Rust
for safety, speed and scalability, and approved the backend plan with every
recommended option. The schema and the backend's own decisions (BE-001 onwards)
live in its repository, `dubai_radar_backend`.

**Decision.**

- **Stack.** Rust, Axum, Tokio, PostgreSQL + PostGIS, SQLx (compile-time
  checked SQL), Redis for rate limits and caches, a PostgreSQL job queue run by
  a worker. OpenAPI 3.1 generated from the Rust handlers (utoipa), browsable at
  `/docs` (Scalar).
- **Own repository** (`dubai_radar_backend`), which commits `openapi.json`.
- **Only the Next.js server calls the backend.** Services stay server-only
  (ADR-008); Client Components keep using our `/api/*` routes. Every call goes
  through `src/lib/api/fetcher.ts` (server-only), which adds
  `X-Internal-Key`. From Phase 1 it also sends the end user's IP
  (`X-Client-IP`) and the session as `Authorization: Bearer`.
- **Sessions (from Phase 1).** The backend issues an opaque, revocable session
  token; this app keeps it in the existing `dr_session` cookie in place of
  today's self-signed JWT (ADR-004).
- **Generated client.** `npm run api:generate` runs Orval on
  `../dubai_radar_backend/openapi.json` (or `DR_OPENAPI`) into
  `src/lib/api/generated/` (committed, not edited, not linted). Each function
  returns `{ data, status, headers }`; every non-success status is typed as the
  backend's RFC 9457 `ProblemDetails` with a stable `code`.
- **Mocks are replaced phase by phase.** `HttpAuthService`,
  `HttpListingsService`, `HttpPlacesService` will implement the existing
  interfaces; each `services/index.ts` picks HTTP or mock from an environment
  variable, so UI work without a backend still runs on the mocks.

**Environment.** `DR_API_URL` and `DR_INTERNAL_API_KEY` (server-only).

**Phase 0 (this record).** Orval and the fetcher are set up and the client is
generated for the backend's system endpoints. Nothing in the app calls it yet,
so behaviour is unchanged.

**Phase 1 update (2026-12-19).** Auth uses the backend; see ADR-018. Auth has
no mock fallback, which departs from the "HTTP or mock" switch above:
sessions, email links and Google cannot be faked usefully, and a fallback
would let a misconfigured deployment accept fake accounts. Listings and
places keep their mocks until their phases.

---

## ADR-018 · Real accounts: phone at sign-up, members-only pages

**Status.** 2026-12-19, Phase 1. Founder's decisions; backend records
BE-009…BE-016.

**Decision.**

- **Sign-up** asks for full name, email, password and a UAE mobile number
  (050/052/054/055/056/058, any common format, stored `+9715XXXXXXXX`, one
  account per number, no SMS). The profile shows it as `+971 50 123 4567`.
  `lib/uae-phone.ts` mirrors the backend's rules so the form checks first.
- **Email: use now, confirm later.** The person is signed in at once; a
  confirmation link is emailed; the profile shows "Not confirmed yet" with a
  resend button. `/verify-email` confirms on a button press, never on load.
- **Google.** "Continue with Google" is a form POST to
  `/api/auth/google/start` (so a typed phone never lands in a URL). On
  sign-up it proceeds only with a valid phone. State and PKCE verifier wait in
  the httpOnly `dr_google_flow` cookie; `/api/auth/google/callback` checks
  state, then signs in, or sends a new person to `/sign-up/phone`
  (`dr_google_signup` cookie, 30 minutes). Without Google credentials on the
  backend the button reports "unavailable".
- **Passwords**: `/forgot-password` (same answer whether or not the account
  exists) and `/reset-password` (signs out everywhere). Pages that read a
  token from the URL set `referrer: no-referrer` and strip the token from
  the address bar once read.
- **Session.** `dr_session` holds the backend's opaque token (httpOnly,
  `sameSite=lax`, `secure` in production, 90 days; the backend expires it
  after 30 idle days). `getCurrentUser()` asks `/v1/me` once per request
  (React `cache`). Profile offers "Sign out" and "Sign out of all devices".
- **Members-only pages**: Saved, Profile, property pages (`/properties/*`)
  and Plus (`membersOnlyRoutes`). Home, map, search and welcome stay public.
  `proxy.ts` sends visitors without the cookie to `/sign-up?gate=1` and
  remembers the page (`dr_return_to`, only paths under `membersOnlyRoutes`
  are honoured). Each gated page renders `AuthGate` in `<Suspense>`, which
  asks the backend; a dead cookie goes through `/api/auth/session-ended`
  (clears it) to sign-in. After sign-in or sign-up the person lands back on
  the page they wanted.
- **Errors.** Backend problem codes map to copy in `fromProblem()`
  (`actions.ts`); Google failures arrive as `?error=` and show through
  `AuthNotice`.

**Environment.** `DR_API_URL`, `DR_INTERNAL_API_KEY` (required);
`NEXT_PUBLIC_SITE_URL` builds the Google redirect, which must be listed in
the backend's `GOOGLE_REDIRECT_URIS`. `SESSION_SECRET` and `MOCK_AUTH_*` are
gone, and so is the `jose` dependency.

**Consequences.** The app needs the backend running to sign anyone in.
Saved homes are still kept in the browser; they move to the account in
Phase 2.

---

## ADR-019 · The person's own account: edit, security, sign-out

**Status.** 2026-12-19, backend Phase 2. Founder's decisions; backend
records BE-017…BE-021.

**Decision.**

- **Edit profile.** "Edit" on the account card opens a sheet with name and
  mobile. The name saves freely; changing the mobile shows a "Current
  password" field (not for Google-only accounts). A number another account
  uses is refused. The account's email gets a notice of a new number.
- **Sign-in and security** on Profile: change email (link to the new
  address; the old one stays until it is opened, and Profile shows the
  pending address), change or add a password (other devices are signed
  out), Devices (`/profile/devices`: "Chrome on Windows", last active, sign
  out any other device), Download my data (`/api/account/export`, a JSON
  file), Delete account (password plus typing DELETE; removed at once).
  `/confirm-email` finishes an email change on a button press.
- **Sign-out.** Both buttons ask first ("Sign out?" / "Sign out
  everywhere?"). Then the session ends at the backend, the cookie goes, the
  device's private data and caches are wiped, and the app does a full load
  of Home (`window.location.replace`) showing "You're signed out." A full
  load replaces the page in history, so neither Back nor a tab can show the
  account again. Deletion ends the same way with "Your account was
  deleted.", and wipes the device only after the backend confirms.
- **Notices.** `FlashNotice` in the app shell shows `?notice=` messages on
  the glass overlay material, removes the parameter at once and fades after
  5 seconds.
- **Code.** `features/account/` (service, actions, schemas, components);
  backend problem codes map to copy in `features/auth/lib/action-errors.ts`,
  shared with auth. The proxy matcher covers `/profile/:path*`.

**Consequences.** Saved homes are still kept per device (Phase 6 moves them
to the account; until then deletion and export do not include them).

## ADR-020 · Real catalogue: buildings, communities and market data

- **Status:** accepted, 2026-12-20 (backend BE-022 to BE-026).
- Screens read the catalogue API through `features/catalogue` (server-only
  service over the Orval client). Building pages (`/buildings/<slug>`,
  members only) replace property pages; Home leads with recent sales,
  buildings and communities; Search finds every named building by name,
  community and kind with a plain GET form; the Map gets real communities,
  buildings and places through `lib/map-adapter.ts`.
- No sample or invented figures anywhere. Where there is no data the screen
  says so ("No registered sales yet"). Map types allow a building without
  floors, height or outline; apartments are placed only on real walls.
- `ListingsService` now covers live ads only and answers empty
  (`no-listings-service.ts`) until agency feeds and paid listings arrive.
- Open-data credits ("© OpenStreetMap contributors", Wikidata) show with
  the last update date on Home and on each building page.

## ADR-021 · Views per building side, and search filters

- **Status:** accepted, 2026-12-21 (backend BE-029 to BE-031).
- **Views.** A building page and the map sheet show what each side looks at
  from a chosen floor (`building-views.tsx`, `lib/views.ts`). On the 2D map
  and in the 3D city each side that sees something gets a cone. Cones and the
  compass share one colour per kind: sea, water, park, landmark. A view we are
  sure of decides the colour before one we are not. Apartment cones (ADR-014)
  still win when a building has listed apartments.
- **Wording.** Always "calculated", and per side, never per apartment. A view
  that is not sure reads "From floor N or higher" with the number of buildings
  of unknown height on the way. A failed request says so; it never reads as
  "no views".
- **Members only.** Views come with the building page's data, so on the map
  they need a session (`/api/buildings/[id]/views`).
- **Search.** Still a plain GET form that works without script; the field adds
  suggestions (ARIA combobox) once script loads. The form is keyed by its URL,
  so "Clear" resets every field. "Search this area" on the map opens Search
  with the visible box.

## ADR-022 · A page for one building in 3D

- **Status:** accepted, 2026-12-21 (backend BE-032). Look, surroundings,
  features and access were chosen by the founder.
- **Where.** `/buildings/[id]/3d`, not a layer of the map: one building fills
  the screen, with its facts beside it (under it on a phone). `?floor=` opens
  it at a floor. The map's own button is now "3D city".
- **How.** three.js with React Three Fiber (named in the brief), loaded only
  on this page. No drei: its environment maps come from a CDN. The sky and the
  reflections are made in code. three.js objects are changed only in classes
  in `building3d/lib/`; components pass them values. Frames are drawn on
  demand, not all the time.
- **Honest by design.** Shapes, heights and floors are recorded data. The
  glass is illustrative and marked so. No rooms, balconies or apartments. No
  height, no model.
- **Neighbours** in front of the building are cut off below the line of sight
  to its foot, shadow included, and whole again when looking out of a window.
- **Everything in the picture is also in the panel**, as text: the canvas is
  one image to a screen reader. The floor scale is a real range input.
- **Light theme only**, like the map.
- **Access.** Any member. The paid limit of the brief (section 5) comes with
  plans.

## ADR-023 · Creek Harbour in 3D

- **Status:** accepted, 2026-12-21. The founder chose the look (built by hand
  after five pictures of the master plan), the whole skyline including what is
  not built, the area (the island and Creek Beach), and a page of its own.
- **Where.** `/districts/creek-harbour`, members only. The map and the 3D city
  offer it when the camera is over the district, and so do the map sheet and
  the page of a building there. `?building=` opens it at a building.
- **Three kinds of building**, named in the panel when one is tapped.
  *Recorded*: outline and height from OpenStreetMap. *Approximate*: stands, but
  placed by eye (Creek Beach, the lagoons, the marina hotel); no height is
  given. *Planned*: from the master plan; no height is given, and the design
  can change. A note says the page shows the full plan.
- **Files.** `npm run data:district` writes the recorded part
  (`data/creek-harbour.json`). Everything placed by hand is in
  `data/artwork.ts`, never mixed in. Materials are in `data/looks.ts`: they are
  colours of things, not of the interface, so they are not design tokens.
- **No developer names or signs** on the buildings, and the pictures are not
  shipped: we have no licence for either.
- **Light.** Day, sunset and night. Opens in daylight.
- **Moving about** (2026-12-21, the founder's choice). A drag with the mouse or
  one finger moves over the district. A Move / Turn switch makes the same drag
  turn it, for people without a second button or finger free; the right button
  and two fingers always turn. Zoom goes to the pointer, a touch ends a flight,
  and a north button turns back. The camera stays over the model.
- **Light-weight.** No downloaded models or textures: shapes and windows are
  made in code, in few meshes. Frames are drawn on demand; the water moves for
  a short while after the last touch, and not at all with reduced motion. A
  device that cannot keep up gets fewer pixels, then no reflections of the city.
- **The 3D city** (removed since, ADR-024) stopped west of the district. Its recorded towers
  are now in it, in the city's plain style, without planned or estimated ones
  (`scripts/add-district-to-city.mjs`, run by both data scripts).

## ADR-024 · One map in 3D, and a 3D page for every building

- **Status:** accepted, 2026-12-21 (backend BE-033). Supersedes ADR-012. The
  founder asked to drop the "3D city" button, because each building gets its
  own 3D page, and chose the four points below.
- **One map.** The Map tab has no second view. It takes over what was good in
  the 3D city: solid buildings lit by an afternoon sun, a blue sky with haze
  at the horizon, and a camera that goes down to 82° (75° before). Old
  `?view=city` links open the map.
- **Tap a building: its sheet first.** Name, facts and views, with one main
  button, "Open in 3D". The map stays where it is.
- **Every building has a 3D page.** Without a recorded height it shows the
  ground outline in sand among its neighbours, with "Height not recorded yet",
  and no floors or views. Without an outline either, a mark shows the place.
  Heights are never guessed.
- **Removed:** `city3d/`, the `cesium` package and its 14 MB of files, the city
  data and its scripts, the 3D provider settings. Realistic licensed city data
  (Google 3D Tiles, Cesium ion) is no longer planned; it would need a new
  decision.
- **The chosen building is lit whole**, in bright sand, with its floor band
  darker. A band alone was lost once buildings became solid.
- **Which building was tapped** is worked out from the camera's line of sight
  (`map/lib/pick-building.ts`). MapLibre's own answer was wrong in two ways:
  tiles merge neighbours of the same height into one shape (a third of the
  shapes Downtown), and at low angles it reports buildings that are not under
  the finger. A tap takes a name only from the same mapped shape or its
  podium; before, an unnamed tower took the nearest name within 60 m.
- **A floor count that contradicts the height is not shown** on the sheet: a
  tower's podium is sometimes recorded under the tower's name.

## ADR-025 · The map draws from vector tiles, and shows prices and views

- **Status:** accepted, 2026-12-21 (backend BE-034). The founder chose the four
  points marked (F).
- **Tiles.** Communities, buildings, places and homes are vector tiles from our
  API, passed on by `/api/map/tiles`. The page itself only gets the communities
  to fly to and a summary of what there is. Tiles are sent uncompressed:
  Next.js drops a `Content-Encoding` set by a route. The CDN compresses them.
- **Modes sit on the map**, not in the layers sheet: Map, Prices, Views.
- **Prices (F):** communities when zoomed out, single buildings when zoomed in.
  Paler means fewer than 5 records; without records there is no colour. No
  hexagon grid: it would colour streets and sand where nothing was sold.
- **Views (F):** the chosen view lights up every building that has it, and
  "not sure" has its own, paler colour.
- **Lit buildings keep their real shape.** The tiles say which buildings are
  lit; the shapes drawn are the basemap's (`map/lib/lit-buildings.ts`).
- **Only modes with data (F).** Homes and Density appear when the first home is
  listed (`modesFor`); a device that had chosen one falls back until then.
- **Which building was tapped:** the shape under the finger comes from the
  camera (ADR-024), its name from the backend.
- **Search on the map** is the backend's, places included. The list built in
  the browser is gone.
- **Own colours for data** (`--map-price-*`, `--map-view-*`): the theme's teal,
  sand and deep sand are too close to each other, and sand means selection.
- **Controls over the map have a light ground** under the glass: clear glass
  could not be read over dark sea.

## ADR-026 · Saved buildings and homes belong to the account

- **Status:** accepted, 2026-12-21 (backend BE-035). The founder chose
  buildings and homes, not homes only. Replaces the saved part of ADR-002.
- **The account holds the list; the device keeps a copy** in IndexedDB
  (`savedItems`) and shows only that. A heart changes the device at once and
  queues the change (`savedChanges`); `features/saved/lib/sync.ts` sends the
  queue to `/api/saved` and takes over the answer, which is the whole list.
- **When it syncs:** at the start, after signing in, a moment after a change,
  when the connection returns, on coming back to the app after a minute, and on
  opening the Saved tab. Failed sends are tried again every 30 seconds.
- **Visitors can save.** Their list waits on the device and joins the account
  they sign in to. `/api/saved` answers `signed-out` with status 200, because
  for a visitor that is not an error.
- **Whose list it is** is kept beside it (`savedOwner`). If someone else signs
  in, the old list is removed first. If the session ended elsewhere, the
  account's list leaves the device and only unsent changes stay.
- **Signing out** sends what waits first, and warns once if it cannot.
- **No TanStack Query here:** Dexie's `liveQuery` feeds one small store, so
  hearts agree in every tab and each redraws alone (`useIsSaved`).
- **Database version 2** moves homes saved by version 1 into the new tables.
- **Recently viewed homes stay on the device only:** the account does not need
  to know what someone looked at.
- **Cards with a heart are not one big link:** a button may not sit inside a
  link. The title's link is stretched over the card and the heart lies above.

## ADR-027 · Four layers, checked by the linter, and lighter pages

- **Status:** accepted, 2026-12-22 (backend BE-036). The founder chose both
  the new folders and the lighter pages. Replaces the layout of ADR-001.
- **Layers:** `app` → `features` → `entities` → `shared`. Each uses only what is
  below it. The idea is that of bulletproof-react and Feature-Sliced Design,
  with their extra layers left out.
- **`entities`** are what the app knows, with no screen of their own: `saved`,
  and above it `session`, `catalogue` and `listings`. Before, features imported
  each other's data, partly in circles.
- **Checked, not hoped for:** `import/no-restricted-paths` in
  `eslint.config.mjs` holds the layers, `scripts/check-cycles.mjs` finds
  circles. ESLint's own `import/no-cycle` took 40 seconds, the script takes one.
- **The saved list loads after the page.** Its code (Dexie, Zod and the
  exchange with the account) was part of every page. `lib/store.ts` and
  `lib/commands.ts` load it with `import()`; the Saved tab still has it at once.
- **Glass styles are trimmed while building.** `liquid.css` styles all of Glassy
  UI's components and the app uses a few. `scripts/trim-glass-css.mjs`, a
  Turbopack loader, drops rules that need a class no source file mentions. The
  copied file is untouched, so re-installing works as before.
- **Less to load, gzipped:** JavaScript of Home 253 → 189 KB, Search
  257 → 193, Map 284 → 252, sign-in 269 → 236; styles of every page
  30 → 21 KB. The Map and the forms still need Zod at once.
- **Nothing looks different.** The computed styles, places and text of every
  element were compared between the builds before and after, dark and light, on
  12 pages, with dialogs, sheets and messages open.

## ADR-028 · Documentation for developers and partners

- **Status:** accepted, 2026-12-23 (backend BE-037). The founder chose the
  readers, the licence, the contact and the pictures.
- **Readers:** developers and partners. The README opens with what the app is,
  what is real in it and what comes next. Set-up and guides follow.
- **Licence:** all rights reserved, copyright "Dubai Radar". Libraries, fonts,
  map data and imagery keep their own licences.
- **Contact:** the owner of the repository on GitHub. No email address is
  written down.
- **Pictures** come from the running app with its real data, in `docs/images/`.
  Next to them stand the credits that the map requires.
- **One subject has one place**, and other pages link to it. `docs/README.md`
  lists them all. Guides describe today and change together with the code; this
  file describes the day each decision was written.
- **Limits are written down, too:** what does not work without a connection
  after a cold start, and that there are no automated tests yet.

## ADR-029 · Our own error page, and tabs that open without a connection

- **Status:** accepted, 2026-12-23 (backend BE-038). Small problems that writing the
  documentation brought up; the founder asked to have them fixed before Phase 7.
- **Error pages.** Without an answer from the backend, people saw the plain page of
  Next.js. Now each tab has our message and keeps its tab bar, and every other page has
  the message with a way to Home. `global-error.tsx` covers a failure of the app's frame
  itself, so it uses neither providers nor glass. "Not found" and "offline" are the same
  screen, `StatusScreen`.
- **Tabs after a start without a connection.** Next.js holds a navigation until the
  connection is back. After such a start it has nothing in memory, so tapping a tab did
  nothing. Now the tab opens as a whole page after 300 ms, and the service worker answers
  with its copy or with `/~offline`. Other links are still held, as ADR-002 describes, and
  so is everything while the connection drops in an open app.
- **Copies of tabs.** The service worker sees only pages that are loaded as a whole
  (ADR-002), and moving between tabs is not one. So the app asks for a copy itself: of a
  tab that stays open for 3 seconds, at most once an hour. For the server that is one more
  page for each tab and hour, 20 to 60 KB. Rejected: copying every page that was visited
  (Serwist's `cacheOnNavigation`), and all five tabs whether they were opened or not.
- **Copies go** on signing in, signing out and deleting the account, as before, and now
  also with a new version of the app. A copy names the script files of its version, and
  without them it stayed behind the splash screen (tried out).
- **`/~offline` opens the wanted page by itself** once the connection is back, as the
  message at the top promises.
- **"Biggest sales, last 30 days".** The list on Home said "this month".
- **Found, not changed: the page a visitor wanted.** Next.js asks for the links on the
  screen in advance, and for a visitor each such request overwrites `dr_return_to`. So
  after signing up, someone who tapped Saved may land on Profile or on a building. It shows
  only in the production build. Leaving these requests out of `proxy.ts` makes it worse:
  the browser then keeps the answer "session ended" for the page and uses it after the
  sign-up, which ends the new session. The wanted page has to travel in the address.
  Done in ADR-030.

## ADR-030 · The page a visitor wanted travels in the address

- **Status:** accepted, 2026-12-23. The founder asked to have the fault at the end of
  ADR-029 fixed. Replaces the cookie that `proxy.ts` wrote (ADR-018).
- **The address says it:** `/sign-up?gate=1&next=/saved`. Neither the proxy nor
  `session-ended` writes a cookie for it any more, so a link that Next.js asks for in
  advance changes nothing. The sign-in pages themselves put the page into `dr_return_to`,
  for 30 minutes, because the way there can lead through Google, or through an email about
  a forgotten password.
- **Anyone can write such an address,** so `safeReturnTo` reads it as a browser does and
  checks it then. Only members-only pages of this app pass. `/saved/..//elsewhere.com`
  begins like one of them and leads to another website.
- **`session-ended` asks the backend once more** before it removes the session. The browser
  can remember this redirect from before someone signed in, and a link from elsewhere can
  lead to it. Neither may sign anyone out.
- **Found on the way, and fixed.** With a proxy in front of the app, "Continue with Google"
  was refused (403), and "Download my data" led to the server's inner address once the
  session had ended.
- **Tried in a browser:** 15 ways to arrive at signing in or up, and 21 crafted addresses.

## ADR-031 · Installing: suggested after real use, possible at any time

- **Status:** accepted, 2026-12-23. The founder asked for a professional way to install the
  app and chose the moment. Replaces the card that stood on Home and Profile from the first
  visit on.
- **When.** A sheet opens by itself once someone has saved something, or when they come back
  on another day. Only on pages to read, and only where nothing else is going on: not over
  the map or a 3D page, not over another sheet, not while someone types, not without a
  connection. Once in a sitting at most, and not for 30 days after it was closed. Members
  always find "Install the app" in Profile.
- **Each browser has its own way** (`install-way.ts`). Where the browser has a dialog of its
  own, the button opens it. Elsewhere the sheet gives the steps in that browser's words. A
  browser inside another app cannot install anything, and the sheet says how to get out of
  it. The sheet comes by itself only where the way is short: with a dialog, in Safari, and in
  Chrome on an iPhone.
- **The manifest** now has icons for round masks and for one colour, shortcuts to Search,
  Map and Saved behind a long press, and pictures for the browser's install window. An
  address opens in the window that is already there (`launch_handler`).
- **The status bar takes the colour of the page below it** (`followThemeColor`), and is light
  on the map and the 3D pages. Before, the page lay under a white clock
  (`black-translucent`), which nobody could read in the light theme, and which has open
  faults in Safari (WebKit bug 301994, for one). iOS reads this setting when the app is
  added: whoever has it on the home screen already must add it again.
- **Launch pictures for iPhone and iPad.** Without one, iOS shows an empty screen while the
  app starts. `npm run icons` draws one for each screen size, and the boot script names the
  one that fits.
- **The installed app looks after itself.** It stays open for days and has no reload button.
  After an hour out of sight it asks for fresh data and for a newer version of itself. It
  asks the browser to keep the saved list when the device runs out of space.
- **On Apple's systems the installed app has its own sign-in,** apart from the browser's.
  Where that can happen, the sheet says so.
- **Later:** notifications, as a phase of their own (the founder's choice).
- **Tried** in Edge, under the names and screen sizes of ten browsers and as an app window.
  Not on a real iPhone or Android phone yet.

## ADR-032 · Pages move as in a phone's own apps

- **Status:** accepted, 2026-12-23. The founder chose "slide like a phone app".
- **What moves.** A page opened from another slides over it, and going back slides it off
  again, in about 0.4 seconds. Changing tabs is a short, soft fade, because tabs lie side by
  side. On large screens a slide is a small step with a fade. Whoever has turned motion off
  on their device sees none.
- **One place decides.** `PageMotion` in the root layout compares the two addresses
  (`page-motion.ts`): deeper is forward, the page above is back, a tab or the other sign-in
  form is a fade. No page and no link has to know about it. It uses React's
  `<ViewTransition>`. A browser without it changes the page at once.
- **The browser's own Back is left alone.** When someone swipes back, the phone moves the
  page itself, and a second movement would follow.
- **Our back button asks the browser directly** (`slideBack`), because React does not animate
  the history. A page that needs more than 0.4 seconds to arrive comes without the slide.
- **The fade is a sheet in the page's colour that lifts.** Fading the page itself would take
  the blur from its glass (ADR-016).
- **A tab comes back to where it was left,** now also how far down (`tab-memory.ts`).
- **A link to the page above goes back to it** (`ParentLink`), if someone came from there. As
  a new step it would make the phone's Back lead in a circle.
- **Rejected:** a library for movement, because React and the browser do it. And telling each
  link its direction (`transitionTypes`), because every new link would have to remember it.

## ADR-033 · What else a phone app does: sheets, refresh, search, sharing

- **Status:** accepted, 2026-12-23. Part of the same request.
- **Sheets can be pulled down to close them,** the dialogs and the map's building sheet
  alike: by about a third of their height, or with a quick pull. The close button, Esc and
  Android's back gesture do the same. Dialogs stay above the keyboard.
- **Pulling a page down refreshes it,** in the installed app only. A browser has its own way.
  Tapping the open tab at the top of its page does the same.
- **A search changes its results, not the page.** Before, each search loaded the whole page
  again. The form is Next.js' `<Form>`: before its script has arrived it is still a plain
  form with an address to share. What this costs: a search made inside the app leaves no
  copy of its page for a reload without a connection.
- **Sharing** opens the phone's own sheet. On a computer it copies the link.
- **A short vibration** when something is saved and when a pull is far enough. iPhones offer
  websites none.
- **A page that failed never replaces a good copy.** When the backend is away, our error page
  arrives as a good answer (200), and the service worker kept it in place of the last copy.
  `isWorthKeeping` looks for the mark that React leaves where a part failed.
- **Old faults, fixed.** A long name made a page wider than the phone, because a grid of one
  column grows with its longest line: such a grid now says `grid-cols-1`. And the page slid
  along under the finger at its top, because `overscroll-behavior` belongs on `<html>`.
- **What it weighs.** With ADR-029 to ADR-033 each page loads 6 to 10 KB more JavaScript
  (compressed), and 1 KB more styles.

## ADR-034 · The introduction is one flight over our own Dubai

- **Status:** accepted, 2026-12-23. The founder asked for modern pictures with light movement
  on the three welcome slides, and chose "our real Dubai in 3D" and "one camera flight".
- **What one sees.** The camera starts at dusk over the sea off Dubai Marina, flies to Cayan
  Tower, and ends inside a home, at its window over the Palm: city, building, home. Night in
  both themes, because the pictures are.
- **The finger flies the camera.** The three slides are a row that scrolls sideways, and every
  layer is tied to how far (`flight.css`, scroll-driven animations). The browser moves the
  layers by itself, and only their place and their opacity change. The buttons take 1.4 seconds
  for a step: the browser's own smooth scrolling is over in a third of a second, too fast to
  see where the flight goes.
- **Then one short moment, and rest.** The lights of the city come on. Light climbs the tower,
  and one storey slides out. The sun goes down, and somebody turns on a lamp. Each is over
  within five seconds, so nothing needs a button to stop it (WCAG 2.2.2).
- **Older browsers** fly too: the slides tell the same animations how far they are scrolled.
  With reduced motion the pictures change places, and nothing flies.
- **The pictures are drawn from our own data.** `npm run pictures` builds the city from some
  290,000 outlines, every recorded height, the shore, the parks and the main roads, and adds up
  the light of 64 to 224 directions. What is drawn by hand, such as the room, is listed in
  `scripts/pictures/README.md`. The slides name the place and credit OpenStreetMap.
- **Flat layers, not live 3D.** Seven still pictures, some of them see-through, move apart as
  the camera does. Live 3D would need the engine and the city before anything shows, and it
  would keep the phone's processor busy.
- **What it weighs.** The whole flight is 233 KB on a phone and 375 KB on a computer. The first
  picture is 41 KB, and the others wait until it is there. On a slow phone (1.6 Mbit/s, a
  processor four times slower than the computer's) it shows after 1.0 second, and the flight
  runs at 117 to 119 frames a second. Measured in Edge on 23 December 2026.
- **Rejected:** a film, because it weighs megabytes, has one shape only and does not follow the
  finger. Lottie and Rive, which bring a player of their own and are made for flat drawings.
  Bought photographs, and generated pictures, which would show a Dubai that does not exist.

## ADR-035 · Home shows the city first

- **Status:** accepted, 2026-12-23. The founder found Home too plain. They chose Dubai in its
  light now for the top, and below it places in 3D, a map of prices, buildings as small
  drawings, and where one left off. The biggest sales, buildings and communities stay.
- **The skyline in the light of this hour.** Morning, day, sunset or night, by how high the sun
  stands over Dubai (`dubai-light.ts`), wherever the visitor is. The boot script works it out
  before the first paint, so only that picture is loaded. No weather or time service is asked.
- **The colours of that sky lie behind the picture,** so the words can be read before it is
  there, and when that light was never loaded and the connection is gone.
- **Buildings are small drawings** of their real outlines and heights (backend, BE-039): plain
  SVG, made on the server, without 3D in the browser. The height stands beside a building when it
  is recorded. Without height and floors, only the plan on the ground is drawn.
- **A map of prices** colours the communities by the middle price of a square foot. By day it uses
  the colours of the big map. On night their dark blue would vanish, so there more light means
  a higher price; the key names both ends. A finger picks the nearest community, and the card
  names it. For the keyboard and for screen readers, those with the most sales are in the list
  below it, and all of them in the search.
- **Places in 3D** are four cards with pictures of the very models they open. A tower that is no
  longer in our data loses its card.
- **"Where you left off"** shows the last six buildings one opened. They stay on the device,
  without prices, which would be old by the next visit. "Clear", signing out and deleting the
  account remove them. They are in `localStorage` and not in the device database, because the
  boot script must know before the first paint whether to keep a place for them.
- **Under the tab bar Home fades into its own colour** (`TabBarFade`). The bar stays the clear
  glass that the founder chose (ADR-016), but over the new pictures its words vanished.
- **Movement happens once.** The colours come into the map, and the drawings rise, when they are
  first seen (`WhenSeen`). What is on screen when the page opens stands still, except that the
  view of the skyline comes to rest within 2.4 seconds.
- **Pictures are kept when they were first shown,** not in advance. A device needs one shape of
  each, and the service worker cannot know which.
- **What it weighs.** 6 KB more JavaScript, and 133 KB of pictures on a phone or 153 KB on a
  computer. On the slow phone of ADR-034, Home shows after 1.1 seconds and its picture after
  1.9, and nothing jumps.
- **Rejected:** live 3D on Home, and a photograph of the skyline, which has one light only.
