# Documentation

Start with the [project README](../README.md) for what Dubai Radar is. This page lists every
document of the web app. The backend has its own set, in the `docs/` folder of
`dubai_radar_backend`.

## Find what you need

**Set it up**

- [Getting started](GETTING_STARTED.md): run it, every setting and command, try it on a phone,
  run it for others, and fixes for the usual problems.

**Understand it**

- [Architecture](ARCHITECTURE.md): the layers, the pages, how a page is drawn, signing in, the
  saved list, the installed app, what works offline, and how it stays light.
- [Map and 3D](MAP_AND_3D.md): the map, a building in 3D and Creek Harbour. What is recorded,
  and what is drawn by hand.

**Change it**

- [Contributing](../CONTRIBUTING.md): how work happens, and step-by-step recipes.
- [Design system](DESIGN_SYSTEM.md): colours, type, glass, spacing, touch, movement and wording.

**Know why**

- [Product brief](PRODUCT_BRIEF.md): what we are building, what is decided and what is open.
- [Decisions](DECISIONS.md): ADR-001 onwards, each with its reason.
- [Security](../SECURITY.md): reporting a problem, and what the app keeps about people.

**In the backend's repository**

- `docs/DATA_SOURCES.md`: where each figure comes from, how it is worked out, and its limits.
- `docs/API.md`: how this app's server talks to the backend.
- `docs/README.md`: the words we use, such as community, median and off-plan.

When documents disagree, the code is right, then the guides above. Decisions describe the day
they were written and are not rewritten later: a new one replaces an old one.

## The pictures

`images/` holds pictures of the running app with its real data, taken on 23 December 2026 at
1440 × 900 for a computer and 390 × 844 for a phone. Take them again when the app looks
different, and say when. Pictures with a map must name the owners of the imagery and the map
data, in the picture or beside it.

The browser's install window shows six more, in `public/screenshots/`. Their sizes and texts are
in `src/app/manifest.ts`: 780 × 1688 for a phone, 1920 × 1200 for a computer.
