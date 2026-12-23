# The drawn pictures

The pictures of the introduction and of Home are drawn from what the app knows
about Dubai: outlines and heights of buildings, sea, waters, parks and main
roads. No photograph, no picture library and no outside service is involved. Why
and how they are used: ADR-034 and ADR-035 in
[Decisions](../../docs/DECISIONS.md).

```sh
npm run pictures:data                  # once, and again after the city changed
npm run pictures                       # all of them, into the app; about two minutes
npm run pictures tower room            # those with one of these words in their name
npm run pictures tower to=../compare   # into another folder, to look at them first
```

`pictures:data` needs the backend's Postgres with its data (it only reads) and the
internet for the roads. `pictures` needs Chrome or Edge and a graphics card; it
starts the browser without a window and closes it again.

| File | What is in it |
| --- | --- |
| `list.mjs` | Every picture: what it shows, in which light, its size and quality |
| `studio/places.js` | Where the camera stands, the lights, the furniture |
| `studio/city.js`, `city-shapes.js`, `city-light.js` | The city |
| `studio/room.js`, `storey.js` | The home on the last step, and the storey that slides out |
| `studio/creek.js` | The app's own model of Creek Harbour |
| `studio/page.js` | What they share: light added up pass by pass, shadows, handing in |
| `price-map.mjs` | The sea and the communities on Home's map of prices |
| `data.mjs`, `draw.mjs` | The two commands |

## What is real and what is drawn by hand

- **Real:** where buildings, shores, parks and roads are, their outlines, and
  every height that is recorded.
- **Kept low:** some 260,000 buildings without a recorded height are boxes of 6 to
  18 metres.
- **By hand, from public knowledge:** the wheel of Ain Dubai and the turn of Cayan
  Tower, which the data has as a flat outline only.
- **Illustration:** façades, lit windows, the room and the storey.

## After drawing again

- The tower prints the outlines of its lit storeys. Copy them into
  `src/features/onboarding/data/tower-bands.ts` if the camera moved.
- The room prints where its lamp is: `--lamp-x` and `--lamp-y` in
  `src/features/onboarding/components/flight.css`.
- The pictures must keep their credit, "© OpenStreetMap contributors": on the
  slides themselves, and on Home under "Where this comes from".
