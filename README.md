# Dubai Radar

**A property app for Dubai, built around a 3D map.** It shows what homes were really
sold and rented for, community by community and, where the records name it, building by
building. It also works out what each side of a building looks out on, floor by floor.

It is a website that installs like an app, on phones and computers.

![The map: Downtown Dubai in 3D on satellite imagery, with Burj Khalifa in the middle](docs/images/map.jpg)

## What you can do today

- **Explore Dubai in 3D.** The city's buildings stand on satellite imagery, and a tap on
  one opens what is known about it.
- **See registered prices,** not asking prices: the middle price per square foot of sales
  and rent contracts at the Dubai Land Department.
- **Start with Dubai as it is now.** Home shows the skyline in the light of this hour, the
  communities coloured by their prices, and the buildings you opened last.
- **Find a view.** Pick the sea, a park or Burj Khalifa, and the buildings that see it
  light up. Each view says from which floor it opens and how sure that is.
- **Open a building in 3D.** Choose a floor, take the floors apart, and look out as if you
  stood at the window.
- **Fly over Creek Harbour,** a whole district by day, at sunset and at night. It shows the
  full master plan and names what is only planned.
- **Search** by price, size, view, floor, or distance to a metro stop or school. Typing
  mistakes are forgiven.
- **Save buildings** to an account. The list is the same on every device, and stays readable
  when the connection drops.
- **Install it** on a phone or a computer. It opens from its own icon and moves like an app
  made for the phone.

| Registered prices | Buildings that see the sea |
| --- | --- |
| ![Map of Dubai with communities coloured by their price per square foot](docs/images/map-prices.jpg) | ![Dubai Marina with the buildings that see the sea in green](docs/images/map-views.jpg) |
| **One building in 3D** | **Creek Harbour** |
| ![Princess Tower as a glass model with floor 51 marked and its views listed](docs/images/building-3d.jpg) | ![The island of Creek Harbour with its towers, marina and bridges](docs/images/creek-harbour.jpg) |
| **Home, in the light of the hour** | **The introduction, on the first visit** |
| ![Home: Dubai's skyline at night with the search field over the water, and pictures of places to explore in 3D](docs/images/home.jpg) | ![The last step of the introduction: a room with a view over Palm Jumeirah at sunset](docs/images/introduction.jpg) |

<p align="center">
  <img src="docs/images/phone-home.jpg" width="23%" alt="Home on a phone: Dubai's skyline at night, the search field, and places to explore in 3D">
  <img src="docs/images/phone-search.jpg" width="23%" alt="Search on a phone: 73 buildings found for marina">
  <img src="docs/images/phone-map.jpg" width="23%" alt="The map on a phone, with the prices of Princess Tower">
  <img src="docs/images/phone-building-3d.jpg" width="23%" alt="Princess Tower in 3D on a phone">
</p>

<sub>Pictures of the running app, taken on 23 December 2026. Imagery © Esri, Maxar,
Earthstar Geographics. Map © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap.</sub>

## What is real

Prices, buildings and places are real and name their source. Estimates are marked as
estimates, drawings as illustrations, and what is unknown is called unknown.

| Collected on 22 December 2026 | |
| --- | ---: |
| Registered sales, 1 January to 20 December 2026 | 147,376 |
| Rent contracts registered in 2026 | 622,159 |
| Named buildings | 6,047 |
| Communities | 441 |
| Buildings with at least one calculated view | 2,229 |

**There are no homes for sale or rent yet.** They come with agencies' own feeds, and until
then the app says so instead of showing samples. Nothing can be bought: the plans on the
Plus page are a design, without prices that are final or a way to pay.

## How it fits together

```mermaid
flowchart LR
  person([Browser or phone]) <--> web[This web app<br/>Next.js]
  web -- "private key and session" --> api[Backend<br/>Rust]
  api --> db[(PostgreSQL<br/>PostGIS)]
  sources[Open data] -- every night --> api
  tiles[Map tiles and imagery] --> person
```

The browser talks to this app's server only. The server asks the backend, which has its own
repository, `dubai_radar_backend`. More in [Architecture](docs/ARCHITECTURE.md).

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, MapLibre GL and Three.js.

## Quick start

You need [Node.js](https://nodejs.org) 22.21 or newer, and the backend running beside it:
its `docs/GETTING_STARTED.md` covers both, from an empty computer to an app with data.

```sh
cp .env.example .env.local
npm install
```

Open `.env.local` and set `DR_INTERNAL_API_KEY` to the `INTERNAL_API_KEY` from the backend's
`.env`. Then:

```sh
npm run dev
```

Open <http://localhost:3000>. [Getting started](docs/GETTING_STARTED.md) has the settings,
trying it on a phone, and fixes for the usual problems.

## Everyday commands

| Task | Command |
| --- | --- |
| Develop | `npm run dev` |
| Check types and rules, before every change is done | `npm run typecheck` and `npm run lint` |
| Build and run as in production | `npm run build`, then `npx next start -p 3100` |
| After the backend's API changed | `npm run api:generate` |
| Refresh the recorded part of Creek Harbour | `npm run data:district` |
| Draw the app's icons and launch pictures again | `npm run icons` |
| Draw the pictures of Home and the introduction again | `npm run pictures:data`, then `npm run pictures` |

## What is where

```
src/
  app/        addresses: pages, route handlers, the service worker
  features/   what a person does: map, search, account, building3d, district3d…
  entities/   what the app knows: session, saved, catalogue, listings
  shared/     controls, texts, settings, the API client, helpers
  proxy.ts    sends people without a session to sign-up
scripts/      icons, drawn pictures, map files, Creek Harbour's data, checks
public/       icons, pictures for installing and starting the app, the map engine's files
docs/         documentation and pictures
```

Each layer uses only what is below it, and `npm run lint` checks that.

## Documentation

| You want to | Read |
| --- | --- |
| Run it on your computer | [Getting started](docs/GETTING_STARTED.md) |
| Understand how it works | [Architecture](docs/ARCHITECTURE.md), [Map and 3D](docs/MAP_AND_3D.md) |
| Change the code | [Contributing](CONTRIBUTING.md) |
| Design a screen | [Design system](docs/DESIGN_SYSTEM.md) |
| Know what is planned, and why it is so | [Product brief](docs/PRODUCT_BRIEF.md), [Decisions](docs/DECISIONS.md) |

The full list is in [docs/README.md](docs/README.md).

## Status

Dubai Radar is in development and has no public address yet. Work happens in phases, and
each one starts only after the founder approves it.

| Phase | | |
| --- | --- | --- |
| 0 | Foundation | Done |
| 1, 2 | Sign-in and accounts | Done |
| 3 | Catalogue and market data | Done |
| 4 | Search and views | Done |
| 5 | Map | Done |
| 6 | Saved buildings and homes | Done |
| 7 | Plans and what they include | Next, waiting for approval |
| 8 | Homes for sale and rent, from agencies' feeds | Planned |
| 9 | Load test, backups, deployment, security review | Planned |

## Credits

- Buildings, streets and places: © [OpenStreetMap](https://www.openstreetmap.org/copyright)
  contributors, under the Open Database License. The pictures of Home and the introduction are
  drawn from them. Map tiles by
  [OpenFreeMap](https://openfreemap.org), in the
  [OpenMapTiles](https://www.openmaptiles.org/) format.
- Sales and rents: Dubai Land Department open data. Building facts also from
  [Wikidata](https://www.wikidata.org) (CC0).
- Satellite imagery: Esri, Maxar, Earthstar Geographics, for development only. The public
  app will use MapTiler.
- Glass controls: [Glassy UI](https://glassyui.com/) (MIT). Fonts: Manrope and Instrument
  Serif (SIL Open Font License).

## Licence and contact

Copyright © 2026 Dubai Radar. All rights reserved. This is not open-source software: nobody
may copy, use or sell it without written permission. See [LICENSE](LICENSE).

For permission, partnership or questions, contact the
[owner on GitHub](https://github.com/EhsanKinux). To report a security problem, follow
[SECURITY.md](SECURITY.md).
