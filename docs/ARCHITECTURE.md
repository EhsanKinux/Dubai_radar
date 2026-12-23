# Architecture

How the web app is built and why it stays light. The map and the 3D pages have a page of
their own: [Map and 3D](MAP_AND_3D.md). The reasons behind each choice are in
[Decisions](DECISIONS.md), named here as ADR-nnn.

## The parts

```mermaid
flowchart LR
  db[(Device database)] <--> pages[Pages<br/>React]
  tiles[Map tiles and<br/>satellite imagery] --> pages
  pages <--> sw[Service worker]
  sw <--> server[This app's server<br/>Next.js]
  server -- "private key, session" --> api[Backend<br/>Rust]
```

- **The person's device** runs the pages, a service worker that keeps copies, and a small
  database for the saved list.
- **The browser never calls the backend.** It talks to this app's server, which adds a
  private key and passes on the session, the visitor's address and the browser's name
  (ADR-017).
- **The server keeps nothing.** Accounts, saved lists and market data live in the backend, so
  more servers can be added freely.

## Layers

The code in `src/` has four layers. Each uses only what is below it, and `npm run lint` fails
otherwise (ADR-027).

| Layer | What it is | Rule |
| --- | --- | --- |
| `app` | Addresses: pages, route handlers, the service worker | Thin: puts features on pages |
| `features` | What a person does | No feature uses another one |
| `entities` | What the app knows, with small pieces to show it | `saved` is the lowest; the others may use it, and nothing else beside them |
| `shared` | Basics that know nothing of property | Uses none of the above |

What two features both need moves down, to `entities` or `shared`.

| Feature | What it holds |
| --- | --- |
| `home` | Dubai's skyline with the search field, where one left off, places in 3D, the map of prices, buildings, biggest sales, sources |
| `search` | Suggestions, filters, results |
| `map` | The map with its modes, layers and selection |
| `building3d` | One building in 3D |
| `district3d` | Creek Harbour in 3D |
| `saved` | The Saved tab, and keeping the list the same everywhere |
| `auth` | Sign-in, sign-up, Google, password reset |
| `account` | Profile, devices, data download, deletion |
| `billing` | The Plus page: a design with numbers that are not final, and no payment |
| `pwa` | Installing the app, pulling to refresh, offline message, update message |
| `onboarding`, `splash` | The introduction on the first visit ([ADR-034](DECISIONS.md)), and the start of the app |

| Entity | What it knows |
| --- | --- |
| `session` | Who is signed in, the cookies, the rules of the forms |
| `catalogue` | Communities, buildings and their small drawings, market figures, views, and the buildings opened last |
| `saved` | The saved list on this device and in the account |
| `listings` | Homes for sale or rent. Ready, and empty until agencies' feeds arrive (ADR-020) |

In `shared`: `api` (the client for the backend), `config` (paths, storage names), `i18n` (all
texts), `ui` and `glassyui` (controls), `layout` (tab bar, page frame, full-screen messages),
`three` (3D basics), `db` (device database), `lib` and `hooks`.

## Pages

| Address | What it is | Who |
| --- | --- | --- |
| `/` | Home | Everyone |
| `/search` | Buildings, with filters | Everyone |
| `/map` | The map in 3D | Everyone |
| `/saved` | Saved buildings and homes | Members |
| `/profile`, `/profile/devices` | Account, and where it is signed in | Members |
| `/buildings/[id]` | Facts, market figures, views and places nearby | Members |
| `/buildings/[id]/3d` | The building in 3D. `?floor=` opens a floor | Members |
| `/districts/creek-harbour` | The district in 3D. `?building=` picks a building | Members |
| `/properties/[id]` | One home. None exist yet | Members |
| `/plus` | The plans | Members |
| `/sign-in`, `/sign-up`, `/sign-up/phone` | Signing in, and the phone number after Google | Visitors |
| `/forgot-password`, `/reset-password` | A new password, by email | Everyone |
| `/verify-email`, `/confirm-email` | Links from emails | Everyone |
| `/welcome` | The introduction on the first visit | Everyone |
| `/~offline` | Shown without a connection, when there is no copy of the page | Everyone |

Paths are written in one place, `src/shared/config/routes.ts`.

## How a page is drawn

A page is a **frame** that is made when the app is built, with **holes** for what depends on
the person or on fresh data. The frame shows at once; the holes fill as the answers arrive.

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as This app's server
  participant A as Backend
  B->>N: GET /buildings/princess-tower…
  N->>N: is there a session cookie?
  N-->>B: the frame, at once
  N->>A: is the session alive?
  N->>A: the building
  A-->>N: answers
  N-->>B: the building's facts, in the same response
```

- Holes are `<Suspense>` around components that run on the server and wait for data
  (`catalogue-service.ts`). Cookies are read only inside them, because `cacheComponents` is on.
- Only parts that react to the person are sent as JavaScript.
- Tabs that are out of sight stay alive with their state, so coming back is instant. A part
  that must start afresh clears itself when it is hidden.
- Members-only pages are checked twice: `src/proxy.ts` looks for the cookie and sends visitors
  to sign-up; then `AuthGate` asks the backend. Only the second is security.

### Moving between pages

A page opened from another slides over it, going back slides it off again, and tabs change with
a short fade (ADR-032). `PageMotion` in the root layout finds the direction by comparing the two
addresses, so a new page needs nothing for it. Good to know:

- The way back is `BackButton`, or `ParentLink` where a link names the page above. Both go back
  in the history when that is possible.
- The browser's own Back and a phone's swipe are not animated by the app. The phone does it.
- A tab comes back as it was left: its address, its state and its place on the screen
  (`src/shared/layout/tab-memory.ts`).
- A search changes its results and leaves the page alone
  (`src/features/search/components/search-form.tsx`).

### When a page cannot be loaded

If the backend gives no answer, one message takes the place of the page, with "Try again" to
ask once more (ADR-029):

| What failed | What shows | File |
| --- | --- | --- |
| A tab | The message, and the tab bar stays | `src/app/(main)/error.tsx` |
| Any other page | The message, with a way to Home | `src/app/error.tsx` |
| The frame of the app itself | The message on a page of its own | `src/app/global-error.tsx` |
| There is no such page | "We couldn't find that page" | `src/app/not-found.tsx` |
| No connection and no copy | "You're offline" | `src/app/~offline/page.tsx` |

All of them are the same screen, `StatusScreen` in `src/shared/layout/`. The small reference
number under the message also stands in the server's log, next to the cause (`digest`).

## Where things are kept

| What | Where |
| --- | --- |
| Search filters, the map's camera, the chosen building | In the address, so a link shows the same thing |
| The session | Cookie `dr_session`, which page scripts cannot read |
| The saved list | In the account, with a copy in the device database |
| Homes someone opened | On the device only. The account does not need to know |
| The last six buildings someone opened, for "Where you left off" on Home | `localStorage`, until they clear them, sign out or delete the account |
| Theme, map layers, whether the introduction was seen, when installing was suggested | `localStorage` |
| Where each tab was left, and how far down | In memory, until the page is loaded again |
| Answers fetched by the browser | TanStack Query, in memory |

## Signing in

```mermaid
sequenceDiagram
  participant P as Person
  participant N as This app's server
  participant A as Backend
  P->>N: email and password (Server Action)
  N->>N: checks the form with Zod
  N->>A: sign in
  A-->>N: a random session token
  N-->>P: cookie dr_session, and back to where they were going
  P->>N: any page, with the cookie
  N->>A: request with the token
```

- The same Zod rules check the form in the browser and again on the server.
- The backend decides on every request whether the token is still good. It can be ended from
  another device.
- The page someone wanted travels in the address: `/sign-up?gate=1&next=/saved`. The sign-in
  pages keep it in a cookie for 30 minutes, because the way can lead through Google or an email
  (ADR-030). `safeReturnTo` lets only this app's members-only pages through.
- When a session has ended, `/api/auth/session-ended` asks the backend once more, removes the
  cookie and asks to sign in again, then returns to the same page.
- Google sign-in starts at `/api/auth/google/start` and comes back to
  `/api/auth/google/callback`. Someone new adds a UAE mobile number before the account is made.
- Signing in or out removes the pages that the service worker kept.

## Talking to the backend

`npm run api:generate` writes functions and types into `src/shared/api/generated/` from the
backend's `openapi.json`. They are committed and never edited. Every call goes through
`src/shared/api/fetcher.ts`, which adds the private key and gives up after 10 seconds.

What the browser itself asks for goes through this app's own small addresses:

| Address | For |
| --- | --- |
| `GET /api/search/suggest` | Suggestions while typing |
| `GET /api/map/tiles/…` | The map's own tiles: market, places, homes |
| `GET /api/map/building` | The building under a tap |
| `GET /api/buildings/[id]/views` | Views of the chosen building |
| `GET /api/listings` | Homes, once there are any |
| `POST /api/saved` | Changes to the saved list |
| `GET /api/account/export` | A person's own data, as a file |
| `/api/auth/…` | Google sign-in, and ended sessions |

Errors carry a code, never a sentence. `src/entities/session/lib/action-errors.ts` turns the
code into this app's own words.

## The saved list

A tap on a heart changes the device first, so it works without a connection. The change is
sent a moment later to `/api/saved`, and the answer is the account's whole list, which
replaces the copy on the device (ADR-026).

- Visitors can save, too. Their list joins the account they sign in to.
- Failed sends are repeated every 30 seconds, and when the app comes back to the front.
- If someone else signs in on the device, the list of the person before is removed first.
- The code for this loads after the page is up, through `src/entities/saved/lib/commands.ts`.

The device database is called `dubai-radar` (`src/shared/db/app-db.ts`). In use are the saved
list with its unsent changes, and the homes someone opened. Its tables for buildings, files and
regions are prepared for offline downloads and still empty.

## Installed and offline

### The installed app

The app can be installed from the browser, on phones and on computers. A sheet suggests it
after real use: when someone has saved something, or comes back on another day. Members always
find it in Profile (ADR-031). All of it is in `src/features/pwa/`:

| File | What it does |
| --- | --- |
| `lib/install-way.ts` | How this browser installs: with its own dialog, or by steps |
| `lib/install-timing.ts`, `components/install-host.tsx` | When the sheet comes by itself |
| `components/installed-app.tsx` | After an hour out of sight it asks for fresh data and a newer version. Shortcuts open in the window that is there |
| `components/pull-to-refresh.tsx` | Pulling a page down asks for it again |

`src/app/manifest.ts` describes the app to the device: icons, shortcuts, and the pictures for
the browser's install window (`public/screenshots/`). `npm run icons` draws the icons and the
launch pictures for iPhone and iPad, one for each screen size. The status bar takes the colour
of the page below it (`src/shared/lib/theme.ts`).

In styles `standalone:` means the installed app, in code `isInstalledApp()`.

### Without a connection

The service worker (`src/app/sw.ts`) does little on purpose (ADR-002):

| Request | What happens |
| --- | --- |
| The app's own files | Kept from the first visit on. The pictures of Home and the introduction, once they were shown |
| Loading a page | From the network. If that takes over 5 seconds or fails, the copy from the last time it was loaded, up to 7 days old |
| Loading a page without such a copy | `/~offline`. It opens the page by itself once the connection is back |
| Pictures | The kept copy at once, and a fresh one for next time, for 7 days |
| Data, forms and everything else | Straight to the network |

Moving between tabs loads no page, so the app keeps a copy of a tab itself: when it has been
open for 3 seconds, and at most once an hour (`src/shared/lib/kept-pages.ts`, ADR-029). Such a
copy is up to 270 KB (Home). A page that failed to load is not kept, so the older copy stays. Signing
in, signing out and a new version of the app remove all copies.

What a person can do without a connection (tested in Edge on 23 December 2026):

- **It drops while the app is open:** the tabs keep working. The saved list can be read and
  changed, and the changes are sent later. Home, Search and the map wait for their data, and a
  message says so.
- **The app is started without one:** every tab that was open before shows its last copy, with
  the figures of that time. The saved list can be read and changed here too. Home shows the
  buildings opened last, and its sky in the light of now: with the picture if it was shown
  before, otherwise in that sky's colours. A tab without a copy shows `/~offline`.
- **Known limits:** after such a start, other links wait until the connection is back, for
  example a building in a list. A search made inside the app has no copy of its own.

A new version waits until the person accepts it, so nothing changes under their hands. In
development the service worker is switched off.

## Staying light

| Page | JavaScript, compressed |
| --- | ---: |
| Introduction | 196 KB |
| Home | 202 KB |
| Search | 203 KB |
| Sign-in | 244 KB |
| Map | 261 KB, and the map engine after the page is up |

Measured on 23 December 2026. The styles of a page are 23 to 26 KB. Pictures come on top: 133 KB
for Home on a phone and 153 KB on a computer, 242 KB for the introduction on a phone. This is
how it stays so:

- **What only some people need comes later:** the map engine, 3D and the device database load
  with `import()` after the page is up.
- **Glass styles are cut to what is used** while building (`scripts/trim-glass-css.mjs`).
- **The theme is set before the first paint** by a small script in the page's head
  (`src/shared/lib/boot-script.ts`), so nothing flashes. It also works out the light over Dubai
  at this hour, so Home loads the one picture it shows.
- **Pictures of the city are drawn in advance,** not live, and small buildings are plain SVG from
  the server ([ADR-034, ADR-035](DECISIONS.md)). `scripts/pictures/README.md` tells how.
- **Movement is left to the browser:** only place and opacity change, and at rest nothing runs.
- **3D draws only when something changes,** not all the time.

## Made with

| Library | For |
| --- | --- |
| [Next.js](https://nextjs.org) 16, [React](https://react.dev) 19 | Pages, server and routing |
| TypeScript 5.9, Zod 4 | Types while writing, checks while running |
| Tailwind CSS 4, [Glassy UI](https://glassyui.com/), Radix, Lucide | Styles, glass controls, accessible basics, icons |
| MapLibre GL 6 | The map |
| Three.js, React Three Fiber | 3D pages |
| TanStack Query, Zustand, React Hook Form | Fetched data, small shared state, forms |
| Dexie, Serwist | Device database, service worker |
| Orval | The API client |

The version numbers that count are in `package.json`. Nothing here is replaced without a
reason that is written down first.
