# Dubai Radar — Product Brief

> Source of truth for what we are building and with which technologies.
> Captured from the founder's master prompt on 2026-11-09. Update this file when
> the product direction changes; record _why_ in `docs/DECISIONS.md`.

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
- Google Earth-style 3D city visualisation.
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

### C. Realistic 3D Dubai city experience

Engine: **CesiumJS** — immersive, city-scale, Google Earth-style.

Features: 3D city navigation, photogrammetry where licensed data is available,
3D Tiles streaming, geographic camera positioning, building identification and
selection, property overlays, community visualisation, camera transitions
between locations, nearby buildings and geographic context.

Data rules:

- **Do not assume** realistic 3D Dubai datasets are freely available.
- Investigate sources, commercial licensing, coverage, quality and hosting cost
  before committing to a provider.
- The system must support **both** third-party 3D datasets **and** our own
  hosted 3D Tiles.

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

| Technology         | Role                                |
| ------------------ | ----------------------------------- |
| MapLibre GL JS     | Primary map                         |
| CesiumJS           | Realistic city visualisation        |
| Three.js           | Custom 3D rendering                 |
| React Three Fiber  | React-based 3D scenes               |
| Drei               | Three.js helpers                    |
| deck.gl            | Advanced geographic visualisation   |
| glTF / GLB         | Building and apartment models       |
| 3D Tiles           | City-scale 3D datasets              |

### PWA

- Serwist
- IndexedDB
- Dexie

Offline access is supported for:

- Previously viewed properties
- Saved properties
- Cached building information
- Selected images
- Previously downloaded 3D models
- Downloaded regional geographic data

Do **not** try to make the whole application work offline. Contacting agents,
booking appointments and live property availability require connectivity.

### Backend

Not started. The frontend comes first; the backend will be designed later. Until
then the frontend talks to typed service interfaces backed by mock adapters, so
swapping in the real (Orval-generated) client does not touch UI code.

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
Profile**, with Map as the raised centre tab. Home shows the search bar with a
Buy / Rent switch, featured homes, neighbourhoods, recently viewed homes and
off-plan projects.

## 7. Delivery order

1. PWA structure. _Done._
2. Folder structure; pages and features added step by step. _Done._
3. Splash screen and entering (onboarding) pages. _Done._
4. Sign-in and sign-up pages. _Done (mock auth)._
5. App shell with tabs, home, search, saved, profile, plans. _Done (sample data)._
6. The live map (MapLibre) and the 3D city (CesiumJS, keyless OpenStreetMap
   buildings, providers pluggable). _Done 2026-11-13 (sample data)._
7. Light-only map on satellite imagery, start at Downtown, listed apartments
   on their buildings with the direction each faces. _Done 2026-11-19 (sample
   data)._
8. View obstruction check and a "see the view" camera; then the building
   viewer (Three.js / React Three Fiber): floors, units, exploded view.
   _Next; needs unit data._
9. Remaining features, one at a time.

Open decisions for the founder: which 3D data provider to license
(ADR-012), payment route (ADR-009), MapTiler plan and key for production
imagery (ADR-013).
