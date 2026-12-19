# Architecture decisions

Short records of decisions that are not obvious from the code. Add a new record
when a decision changes; do not rewrite history. Product context lives in
[PRODUCT_BRIEF.md](./PRODUCT_BRIEF.md), visual rules in
[DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

Status of the project at the time of writing: frontend only. There is no backend
yet, so anything that needs one sits behind an interface with a mock adapter.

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
