# Getting started

How to run the web app on your computer, set it up, and fix the usual problems. It needs the
backend. To set up both from nothing, with a database and data, follow
`docs/GETTING_STARTED.md` in the backend's repository, `dubai_radar_backend`, first.

## What you need

- [Node.js](https://nodejs.org) 22.21 or newer. npm comes with it.
- The backend, running at `http://127.0.0.1:8080`. Keep its folder beside this one:

  ```
  dubai_radar/            this web app
  dubai_radar_backend/    the backend
  ```

- A browser with WebGL 2, which every current one has, for the map and the 3D pages.

## Start it

```sh
cp .env.example .env.local
npm install
```

In `.env.local`, set `DR_INTERNAL_API_KEY` to the `INTERNAL_API_KEY` from the backend's
`.env`. Then:

```sh
npm run dev
```

Open <http://localhost:3000>. The first page takes a few seconds, because it is built when
you ask for it. Emails that the app sends in development are at <http://127.0.0.1:8025>.

Only one `npm run dev` can run in a folder at a time.

## Settings

`.env.local` is never committed. Values that start with `NEXT_PUBLIC_` end up in the browser,
so never put a secret in one. Restart the app after a change, and build again when a
`NEXT_PUBLIC_` value changed.

| Setting | Needed | What it does |
| --- | --- | --- |
| `DR_API_URL` | Yes | The backend's address. The server calls it, never the browser |
| `DR_INTERNAL_API_KEY` | Yes | Proves to the backend that this server is calling. The same value as its `INTERNAL_API_KEY`. **Secret** |
| `NEXT_PUBLIC_SITE_URL` | In production | The app's public address, for shared links and for Google sign-in |
| `NEXT_PUBLIC_MAPTILER_KEY` | In production | Satellite imagery from MapTiler. Without it the map uses Esri's imagery, which is for development only. The key is public, so limit it to the app's domains at MapTiler |
| `DR_OPENAPI` | No | Where `npm run api:generate` finds the API's description, if not in `../dubai_radar_backend` |

**Google sign-in** is set up in the backend (`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`).
Add this app's address with `/api/auth/google/callback` behind it to the backend's
`GOOGLE_REDIRECT_URIS`, and to the list in Google's console. Without it the button says that
Google sign-in is not available.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | The app for development, with changes shown at once |
| `npm run build` | The production build |
| `npx next start -p 3100` | Runs that build. Needed to try the installed app, offline use and the update message. Its own port keeps it apart from development |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the rules, the layers, and that no files import each other in a circle |
| `npm run api:generate` | Writes the API client again, from the backend's `openapi.json` |
| `npm run data:district` | Fetches the recorded part of Creek Harbour from OpenStreetMap ([more](MAP_AND_3D.md#creek-harbour)) |
| `npm run icons` | Draws the app's icons, and the launch pictures for iPhone and iPad |
| `npm run pictures` | Draws the pictures of Home and the introduction again. First `npm run pictures:data`, which reads the shapes from the backend's database ([more](../scripts/pictures/README.md)) |
| `npm run vendor` | Copies the map engine's worker into `public/vendor/`. `dev` and `build` do it themselves |
| `node scripts/glass-contrast.mjs` | Checks that text on glass stays readable, after changing a glass colour |

## Try it on a phone

1. Connect the phone to the same network as the computer.
2. Find the computer's address there. On Windows, `ipconfig` shows it as the IPv4 address of
   the Wi-Fi. The address that Next.js prints after `Network:` can belong to a virtual
   machine instead.
3. Add it to `allowedDevOrigins` in `next.config.ts`, without `http://` and without the port,
   and restart. Otherwise the development server refuses the phone.
4. Open `http://<the address>:3000` on the phone.

## Try the installed app

Installing and offline use work only on `https` or on `localhost`, and only in a production
build: `npm run build`, then `npx next start -p 3100`.

- **On a computer:** open <http://localhost:3100> in Chrome or Edge, sign in, and choose
  "Install the app" in Profile. The menu of its window removes it again.
- **Without installing:** on Windows `start msedge --app=http://localhost:3100` opens the same
  kind of window. The app then behaves as if it were installed.
- **On a phone:** put the production build behind an `https` address. On an iPhone, installing
  is in Safari's Share menu.
- **The suggestion to install** stays away for 30 days after "Not now". To see it again, remove
  `dr:install-dismissed` from the site's local storage and open a new tab.

## Run it for others

The app is a Node.js server, not a folder of files.

```sh
npm ci
npm run build
npm run start
```

It answers on port 3000, or on the one in `PORT`.

- **Settings:** the first four above. The two `NEXT_PUBLIC_` values are built in, so they must
  be there for `npm run build`. The other two are read while the app runs.
- **`https` in front.** The session cookie is sent over `https` only.
- **The visitor's address.** The proxy in front must add the visitor's address as the last
  entry of `X-Forwarded-For`. The backend limits sign-in attempts by it.
- **The backend** stays on a private network, reachable from this server only. After its API
  changed, release the backend first, then the app.
- **The service worker** at `/serwist/sw.js` must never be cached. The app sends the right
  header; the proxy must not change it.

No hosting has been chosen yet. That belongs to Phase 9.

## When something goes wrong

### "We can't load this right now"

The server did not get an answer from the backend. Its terminal says why, next to the
reference number that the page shows:

- `fetch failed` with `ECONNREFUSED`: the backend is not running, or `DR_API_URL` is wrong.
  <http://127.0.0.1:8080/readyz> must answer `ready`.
- `answered 403`: `DR_INTERNAL_API_KEY` is not the backend's key. Restart the app after
  changing it.

### Pages open, but there is nothing in them

The backend's database is empty. Its getting-started guide shows how to fill it.

### The map shows buildings, but no pictures of the ground

The imagery comes from the internet. A company network or a proxy may block
`server.arcgisonline.com` or `api.maptiler.com`.

### The service worker does not register

It is switched off in development. Use the production build: `npm run build`, then
`npx next start -p 3100`.

### Changes do not show in development

A production build ran on the same port before, and its service worker still answers. Remove
it in the browser's developer tools (Application, Service workers, Unregister), and give
production builds a port of their own.

### `npm run api:generate` cannot find its input

The backend's folder is not beside this one. Set `DR_OPENAPI` to the path of its
`openapi.json`.

### `npm run data:district` or a call to the internet fails behind a proxy

Set `HTTPS_PROXY`. This command follows it by itself; for the app's own server set
`NODE_USE_ENV_PROXY=1` as well, with `NO_PROXY=127.0.0.1,localhost`.
