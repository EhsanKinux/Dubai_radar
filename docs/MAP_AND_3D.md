# Map and 3D

Dubai can be seen in 3D in three places: one map of the whole city, a page for each building,
and a page for one district, Creek Harbour. The map and the buildings are always in daylight,
whatever the app's theme. Creek Harbour also has sunset and night.

| | Address | Made with | Code |
| --- | --- | --- | --- |
| The map | `/map` | MapLibre GL | `src/features/map/` |
| One building | `/buildings/[id]/3d` | Three.js | `src/features/building3d/` |
| Creek Harbour | `/districts/creek-harbour` | Three.js | `src/features/district3d/` |

The map answers "where, and how does it compare?". Detail belongs to the building's own page
(ADR-024).

<sub>Pictures on this page: the running app on 23 December 2026. Imagery © Esri, Maxar,
Earthstar Geographics. Shapes and places © OpenStreetMap contributors.</sub>

## The map

### Where the picture comes from

| Layer | Source |
| --- | --- |
| Ground | Satellite imagery: MapTiler with a key, otherwise Esri, for development only |
| Buildings, roads, water, names | OpenStreetMap, as vector tiles from [OpenFreeMap](https://openfreemap.org) |
| Communities, prices, views, places | Our backend, as vector tiles through `/api/map/tiles/…` |

Vector tiles hold shapes and numbers instead of pictures. Changing from prices to views only
paints the same tiles differently and loads nothing new.

### What it can show

| Mode | Shows |
| --- | --- |
| Map | The city, with places such as metro stops and schools |
| Prices | Each community in the colour of its middle price per square foot, for sales or rents. Closer up, single buildings |
| Views | Buildings that see the sea, water, a park or a landmark: dark green for a clear view, light green for "not sure" |
| Homes, Density | Appear with the first home for sale or rent |

A mode is offered only when it has real data (`modesFor`). A building or community without
records of its own is never coloured.

![Dubai Marina with the buildings that see the sea in green](images/map-views.jpg)

### Rules worth knowing

The files named here are in `src/features/map/`.

- **The address holds the state.** `?at=` is the camera (longitude, latitude, zoom, bearing,
  pitch), `building=` the chosen building. A link opens the same picture.
- **Which building was tapped** is worked out in `lib/pick-building.ts`, by following the line
  of sight from the camera. MapLibre's own answer (`queryRenderedFeatures`) is wrong at low
  angles, because its tiles merge neighbours.
- **No page elements for single homes or buildings.** Everything is drawn by the graphics card.
- **Colours** are the `--map-*` tokens in `globals.css`, read with `readMapPalette`.
- **The limits** (zoom 9 to 19, tilt up to 82°, greater Dubai only) and the first view
  (Downtown) are in `config/map-config.ts`, imagery in `config/imagery.ts`.
- **Credits stay visible** on the map. The licences of the data and the imagery require it.

## One building

![Princess Tower as a glass model, with floor 51 marked and its views listed](images/building-3d.jpg)

The backend sends the building's recorded outline, floors and height, its neighbours, and its
calculated views. The page draws them (ADR-022):

- **Real:** the outline, the height, the number of floors, and what stands around it.
- **Illustration:** the glass and its window lines. The page says so.
- **Missing on purpose:** rooms, balconies and apartments, because no source has them.
- **Without a recorded height,** only the outline lies on the ground among its neighbours.
  Without an outline, a mark shows where the building stands. Nothing is guessed.

People can choose a floor, take the floors apart, hide the surroundings, and look out from a
side at the height of the chosen floor. Everything in the picture is also in the panel as text,
for screen readers.

When only the number of floors is recorded, each counts as 3.3 m, and the page calls the
height an estimate.

## Creek Harbour

| Day | Sunset |
| --- | --- |
| ![The island of Creek Harbour in daylight](images/creek-harbour.jpg) | ![The same island at sunset, seen from the other side](images/creek-harbour-sunset.jpg) |

The island and Creek Beach, by day, at sunset and at night. What is not recorded was built by
hand after pictures of the master plan (ADR-023). It holds three kinds of building, and the
page names the kind when one is tapped:

| Kind | Meaning | Height shown |
| --- | --- | --- |
| Recorded | Outline and height from OpenStreetMap | Yes |
| Approximate | Stands, but its shape or height is not recorded, so it was placed by eye | No |
| Planned | In the master plan, not built. The design can change | No |

| File in `district3d/data/` | Holds | To change it |
| --- | --- | --- |
| `creek-harbour.json` | The recorded part: shore, roads, parks, 394 buildings | `npm run data:district`, then commit. Never by hand |
| `artwork.ts` | What was placed by hand, and how each tower looks | By hand, always marked approximate or planned |
| `looks.ts` | Colours of materials for each time of day | By hand |

No developer's name or sign is on the buildings, because we have no licence for them.

**Another district** would be a new page of this kind. The code for shapes, light and camera
can be used again; the recorded data and the artwork are new work for each district.

## Keeping 3D light

- No models or textures are downloaded. Shapes and windows are made in code.
- Floors of a building are copies of one shape, drawn together.
- A new picture is drawn only when something changes.
- A device that cannot keep up gets fewer pixels first, then fewer reflections.
- Objects of Three.js are changed only by the classes in each feature's `lib/`. Components
  hand them values.

## When you change something here

1. Look at it on a phone width (375 px) and on a computer.
2. Try the mouse, one finger, two fingers and the keyboard.
3. Check that nothing is shown which no source supports.
4. Keep the credits in sight.

Homes on a building and the cones of their views are worked out once, in
`map/lib/unit-geometry.ts`, and drawn by a layer of our own, `map/lib/view-cone-layer.ts`
(hatched where the view is hidden). Towers are never faded to show a cone. A colour token can
reach the code in its short form (`#fff`), so read colours with the helpers in
`map-palette.ts`.
