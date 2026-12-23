# Dubai Radar — Product Brief

> Source of truth for what we are building and with which technologies.
> Written down with the founder on 2026-11-09. Update this file when the product
> direction changes; record _why_ in `docs/DECISIONS.md`.
>
> It describes the goal, not only what exists. What works today is in the
> [README](../README.md), and how in [ARCHITECTURE.md](./ARCHITECTURE.md).

## 1. Engineering stance

This is a serious commercial product, not a demo. Every contribution should:

- Make sound, documented architectural decisions; understand the architectural
  implications of a feature before implementing it.
- Keep systems modular and maintainable so the app can evolve without rewrites.
- Ship production-quality code; choose technology from actual requirements.
- Optimise performance, especially 3D rendering and geospatial queries.
- Preserve security and data integrity.
- Avoid unnecessary complexity.

## 2. Product overview

A next-generation real-estate marketplace for **Dubai, UAE**: discover, explore,
rent and buy apartments, villas, houses and other properties.

It is **not** a conventional listing site. The differentiator is an immersive,
interactive, geographic 3D experience that ties each real property to its actual
location, building, apartment, interior, surroundings and market information.

It combines:

- A modern real-estate marketplace.
- Google Maps-style geographic exploration.
- One 3D map of the city, with a 3D page for each building.
- Interactive architectural building models.
- Virtual apartment tours.
- Real-estate investment intelligence.

**Ultimate vision:** explore Dubai → select a building → inspect its floors →
choose an apartment → view its details → understand the view you would have
living there, before deciding to rent or buy.

**Platform:** web-first, PWA-enabled, designed to feel exactly like a native
mobile app. Native mobile apps may be introduced later.

## 3. Main product capabilities

### A. Real-estate marketplace

Property categories: apartments, villas, townhouses, penthouses, studios,
residential buildings, commercial properties, land, off-plan developments.
Both **rental** and **purchase** listings.

Each listing supports:

- Title and description
- Sale price or rental price; currency (AED)
- Property category
- Bedrooms and bathrooms
- Area in square feet and square metres
- Floor number
- Building information
- Community and subcommunity
- Developer information
- Agent and agency information
- Images and videos
- Floor plans
- Balcony and parking information
- Amenities
- Geographic coordinates
- Verification status
- Advertising permit information
- Listing publication and expiration dates

Advanced filtering: location, price range, rental/sale, category, bedrooms,
bathrooms, area, furnished/unfurnished, building, community, developer,
amenities, verified listings, off-plan/ready.

### B. Interactive geographic map

The map is a **central** part of the product, not an add-on.
Engine: **MapLibre GL JS**.

Features: interactive Dubai map, property markers, marker clustering, building
footprints, 3D building extrusions, community and subcommunity boundaries,
nearby amenities (metro stations, schools, hospitals, restaurants, shopping
centres), geographic search, viewport-based property loading, dynamic filters,
property density visualisation, price heatmaps, building selection.

Performance rules:

- Must stay performant with large numbers of properties.
- **Never** render thousands of independent DOM markers.
- Prefer vector layers, GPU rendering, clustering and vector tiles.

### C. The city in 3D

_Changed by the founder on 2026-12-21 (ADR-024): no separate 3D city. It was a
second map (CesiumJS)._

The one map (section B) is in 3D: solid buildings in daylight, sky at the
horizon, a low camera. A tap on a building opens its information, and from
there its own 3D page (section D). Whole districts can have a detailed page of
their own, as Creek Harbour does (ADR-023).

### D. Detailed individual building visualisation

Engine: **Three.js + React Three Fiber** for custom architectural visualisation.

Selecting a building opens a detailed viewing experience: interactive 3D model,
rotation and zoom, floor-by-floor selection, exploded building view, apartment
selection, available-apartment highlighting, building amenities, elevators and
common areas (where model data supports them), apartment-specific information,
floor plans.

Data rules:

- Every apartment shown in a 3D model **must map to a real property/unit
  identifier in the backend**.
- **Never hardcode** property information inside 3D model components.

### E. Virtual apartment tours

_Not specified in detail yet._ The overview lists virtual apartment tours and
apartment interiors as part of the experience; the detailed section was not
provided. Confirm scope with the founder before designing it.

### F. Apartment view visualisation (important future feature)

Let users understand what they would actually see standing inside a specific
apartment — e.g. Dubai Marina view, Burj Khalifa view, Palm Jumeirah view, sea
view, city skyline view.

Eventually supports: apartment floor elevation, window and balcony orientation,
camera positioning, nearby building geometry, potential visual obstructions.

### G. Real-estate intelligence (future)

Prepare the platform for investment and market analytics: historical sale
prices, rental prices, average price per square foot, rental yields, community
comparisons, building comparisons, price trends, transaction history, nearby
amenities, developer projects, investment analysis.

Use **official and authorised data sources** wherever possible.

## 4. Technology stack (default baseline)

Do **not** replace these without explaining the technical reason and proposing
an alternative.

### Frontend

- Next.js App Router
- React
- TypeScript (strict mode)
- Tailwind CSS
- shadcn/ui
- TanStack Query
- Zustand
- React Hook Form
- Zod
- Orval for generated API clients

Rendering rules:

- Use Server Components where appropriate.
- Use Client Components only where browser interaction, state, WebGL or user
  interaction requires them.
- Keep SEO-critical property pages server-renderable.

### Mapping and 3D

| Technology         | Role                                | Today (2026-12-23) |
| ------------------ | ----------------------------------- | ------------------ |
| MapLibre GL JS     | Primary map                         | In use |
| Three.js           | Custom 3D rendering                 | In use |
| React Three Fiber  | React-based 3D scenes               | In use |
| Drei               | Three.js helpers                    | Not in use: its light comes from another company's server (ADR-022) |
| deck.gl            | Advanced geographic visualisation   | Not needed so far: MapLibre draws prices and views itself (ADR-025) |
| glTF / GLB         | Building and apartment models       | No models yet: shapes are made in code from recorded data (ADR-022, ADR-023) |
| 3D Tiles           | City-scale 3D datasets              | Not in use since the separate 3D city was removed (ADR-024) |

### PWA

- Serwist
- IndexedDB
- Dexie

Offline access is supported for:

- Previously viewed properties
- Saved buildings and homes
- Cached building information
- Selected images
- Previously downloaded 3D models
- Downloaded regional geographic data

Today that is the saved list, the tabs and other pages that were loaded before
([what works and what does not](./ARCHITECTURE.md#installed-and-offline)).

Do **not** try to make the whole application work offline. Contacting agents,
booking appointments and live property availability require connectivity.

Decided with the founder on 2026-12-23:

- **Installing** is suggested after real use, not on the first visit: when
  someone has saved something or comes back on another day (ADR-031).
- **Movement:** pages slide as in a phone's own apps, tabs change with a short
  fade (ADR-032).
- **Notifications** come later, as a phase of their own.

### Backend

Rust (Axum, Tokio, PostgreSQL + PostGIS, SQLx, Redis), in its own repository
`dubai_radar_backend`, chosen by the founder on 2026-12-19 (ADR-017). It is
built in approved phases (foundation, auth, profiles, catalogue, search, map,
saved homes, plans, ingestion, operations); each ends with frontend
integration and a stop for approval. Phases 0 to 6 are done, and no mock data
is left. The app's server talks to it through a client that Orval generates.

## 5. Monetisation

Added by the founder on 2026-11-10.

- The app is free to browse. **3D viewing is the paid part.**
- A **subscription** (working name: Dubai Radar Plus) gives more 3D views.
- **In-app purchases** sell additional 3D views on top of a plan.
- Not yet decided: prices, how many 3D views each tier includes, what exactly
  counts as one "view", and the payment route (web checkout vs. app-store
  billing if native apps ship). The numbers in
  `src/features/billing/config/plans.ts` are placeholders for design only.
  See ADR-009 in `docs/DECISIONS.md`.

## 6. App structure

Decided with the founder on 2026-11-10: five tabs, **Home, Search, Map, Saved,
Profile**, with Map as the raised centre tab.

Home shows Dubai's skyline in the light of the hour with the search field over
it, the buildings one opened last, places to explore in 3D, the communities on a
map of prices, buildings as small drawings, the biggest registered sales and the
sources (ADR-020, 2026-12-20; ADR-035, 2026-12-23). The first idea, with a
Buy / Rent switch, featured homes, recently viewed homes and off-plan projects,
needs homes for sale or rent, which come with agencies' feeds.

## 7. Delivery order

How the app grew. The phases that count now, and where we are, stand in the
[README](../README.md).

1. PWA structure. _Done; installing, page movement and the rest of the native
   feel from 2026-12-23 (ADR-031 to ADR-033)._
2. Folder structure; pages and features added step by step. _Done._
3. Splash screen and entering (onboarding) pages. _Done; one camera flight over
   the real Dubai, from the city to a tower to a home, from 2026-12-23
   (ADR-034)._
4. Sign-in and sign-up pages. _Done; real accounts from 2026-12-19 (backend
   Phase 1): email, password and a UAE mobile number, Google, email
   confirmation, password reset. Saved, Profile, property pages and Plus need
   an account (ADR-018). Profile editing (name, mobile), email and password
   changes, devices, data download, account deletion and a confirmed
   sign-out from 2026-12-19 (ADR-019)._
5. App shell with tabs, home, search, saved, profile, plans. _Done; saved
   buildings and homes are in the account, the same on every device, from
   2026-12-21 (ADR-026); Home with the city first from 2026-12-23 (ADR-035)._
6. The live map (MapLibre). _Done 2026-11-13; one map in 3D, without the
   separate 3D city, from 2026-12-21 (ADR-024); registered prices and views on
   the map from 2026-12-21 (ADR-025)._
7. Light-only map on satellite imagery, start at Downtown, listed apartments
   on their buildings with the direction each faces. _Done 2026-11-19 (sample
   data)._
8. View obstruction check and a "see the view" camera; then the building
   viewer (Three.js / React Three Fiber): floors, units, exploded view.
   _Views per side, the window camera and the viewer with floors done
   2026-12-21 (ADR-021, ADR-022), and Creek Harbour as a whole district
   (ADR-023). Units still need unit data._
9. Remaining features, one at a time.

Open decisions for the founder: payment route (ADR-009), MapTiler plan and key
for production imagery (ADR-013), hosting, and an email provider (backend Phase 9).
