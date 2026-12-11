# Track A Flight

A fast, mobile-first flight tracker. Type a flight number, get the route drawn on a live map with real schedules, aircraft, gates and progress.

[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?logo=leaflet&logoColor=white)](https://leafletjs.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Deploy](https://img.shields.io/badge/deploy-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-5FA04E?logo=node.js&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **Live:** [track-a-flight.vercel.app](https://track-a-flight.vercel.app)

![Neo-brutalist flight tracker showing a great-circle route from Miami to Mexico City with a details panel](docs/screenshot.png)

---

## What it does

Enter a flight number such as `BA112`, `UAL2202` or `AA 257`. The app resolves it against
[AeroDataBox](https://rapidapi.com/aedbx-aedbx/api/aerodatabox), draws the great-circle route on an
OpenStreetMap canvas, positions the aircraft along the track from the real timetable, and shows the
operational detail airlines actually publish — terminal, gate, baggage belt, aircraft type and
registration, revised departure and arrival times.

A strip along the bottom of the map switches between **yesterday / today / tomorrow** for the same
service, so you can look at a flight that has already landed or has not left yet.

A **Demo / Live** toggle sits in the top-right of the search screen. **Demo** lists the bundled
flights and tracks them instantly, with no network request and no API key. **Live** sends the flight
number to the provider; the same flights stay in the list as quick picks, but selecting one there
always performs a real lookup rather than showing bundled data. Submitting an incomplete code such
as `UA` asks for confirmation before spending a request.

## Why it's useful

- **Genuinely real data.** Status, times, duration, aircraft, gate and terminal come from the
  provider. Where live telemetry is not included in the plan, fields show `—` rather than a
  plausible-looking fake.
- **Loads in ~205 KB.** Leaflet (150 KB) and GSAP (71 KB) sit behind dynamic imports and are
  prefetched only once you commit to a search, so they never block first paint.
- **A 3.1 MB airport database that costs 17 KB.** 28,814 airports are sharded by ICAO prefix into
  649 files; a lookup fetches only the one or two shards it needs. See
  [Airport database](#airport-database).
- **Mobile-first, not mobile-tolerated.** The map is sized to sit between the navbar and the detail
  sheet at every breakpoint, and the day strip is reachable on a phone.

  <img src="docs/screenshot-mobile.png" alt="The same flight on a phone: map, day strip and detail sheet all visible" width="300">

- **Never a blank screen.** If the provider is unreachable or out of quota, the app falls back to
  bundled demo flights and says so plainly.

## Architecture

Layered, with a strict dependency direction. Every pure helper lives behind a single `util/` barrel;
nothing in `util/` touches the DOM, the network or Leaflet.

```mermaid
graph TD
    subgraph browser["Browser"]
        A["App.jsx<br/><i>composition only</i>"] --> B["hooks/useFlightTracker<br/><i>state machine</i>"]
        A --> C["components/<br/><i>one component per file</i>"]
        B --> D["services/<br/>flights · airports"]
        B --> E["map/mapController<br/><i>imperative Leaflet</i>"]
        B --> F["animation/transitions<br/><i>GSAP, lazy</i>"]
        D --> G["util/<br/><i>pure: geo · format · schedule</i>"]
        E --> G
        E --> H["map/leafletLoader<br/><i>dynamic import</i>"]
        C --> G
        G --> I["constants/"]
    end

    subgraph edge["Vercel"]
        J["api/flight/[number].js<br/><i>relay, holds the API key</i>"]
    end

    D -->|"/api/flight/:number"| J
    J -->|"X-RapidAPI-Key"| K["AeroDataBox"]
    E -->|"direct &lt;img&gt;"| L["OpenStreetMap tiles"]
    D -->|"static JSON"| M["public/airports/*.json"]
```

### Why the API is proxied

AeroDataBox is reached through a serverless function rather than from the browser, for two reasons:
the RapidAPI key must never ship in client JavaScript, and RapidAPI does not permit browser origins.
Responses are cached at the edge so repeat lookups do not each spend quota.

Map tiles are the opposite case — they are `<img>` loads, so CORS never applies and no proxy is
needed. Relaying them would only add latency and burn function invocations.

### A lookup, end to end

```mermaid
sequenceDiagram
    participant U as User
    participant A as App
    participant F as /api/flight/:number
    participant D as AeroDataBox
    participant T as Tile server

    U->>A: submits "BA112"
    A->>A: prefetch Leaflet + GSAP chunks
    A->>F: GET /api/flight/BA112
    F->>D: GET /flights/number/BA112 (+ key)
    D-->>F: flight records
    F-->>A: JSON (edge-cached 5 min)
    A->>A: pick operating carrier, map to flight record
    A->>A: derive yesterday / today / tomorrow
    A->>T: tiles for the fitted route
    T-->>A: 256px tiles
    A-->>U: map, route arc, aircraft, detail panel
```

## Getting started

### Prerequisites

- **Node.js 18 or newer**
- A **RapidAPI** account subscribed to
  [AeroDataBox](https://rapidapi.com/aedbx-aedbx/api/aerodatabox) — the free plan is enough

### Install

```bash
git clone https://github.com/netshdev/track-a-flight.git
cd track-a-flight
npm install
```

### Configure

Copy the template and paste in your RapidAPI key:

```bash
cp .env.example .env
```

```ini
# .env
RAPIDAPI_KEY=your_rapidapi_key_here
```

`.env` is git-ignored. Never commit it.

### Run

The flight API needs a server side, because the key must stay off the client. Two modes:

```bash
npm run dev:api   # full app + /api routes + .env  (uses vercel dev)
npm run dev       # UI only — flight lookups fall back to demo data
```

`npm run dev:api` is the one to use for real data. Plain `npm run dev` is faster for pure UI work.
With the toggle set to **Demo**, neither needs a key: the bundled flights are tracked entirely
offline.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server, no `/api` routes |
| `npm run dev:api` | `vercel dev` — serves the UI *and* the serverless function |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the build locally (no `/api` routes) |
| `npm run airports` | Regenerate the sharded airport database |

### Try it

Open the dev server, type a flight number, press Enter:

```
BA112      → London Heathrow  →  New York JFK
UAL2202    → three-letter ICAO callsigns work too
AA 257     → spaces are fine
```

Verify the API layer directly:

```bash
curl http://localhost:3000/api/flight/BA112
```

The relay reports configuration problems plainly instead of hanging:

| Status | Meaning |
| --- | --- |
| `503` | `RAPIDAPI_KEY` is not set on this deployment |
| `502` | Key rejected — check the key and that the subscription is active |
| `429` | Free-tier quota exhausted |
| `404` | Valid key, no such flight number |

## Deployment

The project targets [Vercel](https://vercel.com) zero-config: the Vite build is detected
automatically and `api/` becomes a serverless function.

1. Import the repository into Vercel
2. **Settings → Environment Variables →** add `RAPIDAPI_KEY`
3. Deploy

Environment variables only apply to new builds — redeploy after adding the key, or every lookup
silently falls back to demo data.

> **Static hosts will not work.** GitHub Pages, S3 and similar cannot run `api/`, so flight lookups
> have no way to reach the provider. The map tiles would still render.

## Project layout

```
api/flight/[number].js   Serverless relay — holds the RapidAPI key
src/
  App.jsx                Composition only; no logic
  hooks/                 useFlightTracker — the whole state machine
  components/            One component per file
  services/              Network I/O: flights, airports
  map/                   Leaflet loader, icons, imperative controller
  animation/             GSAP loader and screen transitions
  util/index.js          Barrel for every pure helper
  constants/             Static data and configuration
public/airports/         649 shards + IATA index
scripts/                 fetch-airports.mjs — regenerates the shards
```

### Airport database

`scripts/fetch-airports.mjs` downloads the upstream airports dataset, compacts each record to
`[iata, city, lat, lng]`, and splits it by two-character ICAO prefix:

| | Value |
| --- | --- |
| Airports | 28,814 |
| Shard files | 649 (+ a 6,519-entry IATA index) |
| Total on disk | ~1.24 MB |
| **Transferred per lookup** | **~17 KB** |

Regenerate with `npm run airports`. It rewrites `public/airports/`, so commit the result.

### Two invariants worth knowing before you edit the map

Both of these caused real, hard-to-diagnose bugs. They are documented in
[`src/components/FlightMap.jsx`](src/components/FlightMap.jsx):

1. **The element Leaflet mounts into must keep a constant `className`.** Leaflet adds
   `.leaflet-container` and friends imperatively; if React rewrites that element's class list it
   wipes them, every rule in `leaflet.css` scoped under `.leaflet-container` stops applying, and
   tiles collapse to zero width — a blank map with a correctly drawn route on top of it. All
   dynamic classes belong on the wrapper.
2. **The wrapper must stay `isolate`.** Leaflet's `.leaflet-map-pane` sits at `z-index: 400` and its
   controls at `1000`. Without a stacking context they escape into the root and paint over the
   navbar and the mobile sheet.

## Known limitations

- **Yesterday and tomorrow are extrapolated**, not fetched — the same service at the same time on
  the neighbouring date. Making them real costs one API call per day shown.
- **Live telemetry depends on your plan.** Altitude, speed and heading come from the provider's
  position payload; on plans without it they show `—`.
- **Weather is not wired up.** The panel has the slot; [Open-Meteo](https://open-meteo.com) would
  fill it with no API key.
- **Quick picks in live mode are shortcuts, not data.** The search list shows the bundled flights in
  both modes; in live mode choosing one performs a real lookup, so bundled values are never shown as
  live.
- **OpenStreetMap tiles** are fetched under the public
  [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Fine at personal
  traffic; move to a keyed provider such as MapTiler before promoting the app widely.

## Getting help

- **Bugs and feature requests** — [open an issue](https://github.com/netshdev/track-a-flight/issues)
- **Provider behaviour and response fields** —
  [AeroDataBox documentation](https://rapidapi.com/aedbx-aedbx/api/aerodatabox)
- **Map API** — [Leaflet reference](https://leafletjs.com/reference.html)
- **Serverless functions and env vars** —
  [Vercel Functions docs](https://vercel.com/docs/functions)

When reporting a bug, the output of `curl <your-host>/api/flight/BA112` is usually the fastest way to
tell a configuration problem from an application one.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, commit
convention and the architectural rules to follow.

In short: this project uses [Conventional Commits](https://www.conventionalcommits.org/), keeps every
pure function in `src/util/`, and allows exactly one component per file.

## Maintainer

**Nitish Kafle** — [@netshdev](https://github.com/netshdev)

## Acknowledgements

- [AeroDataBox](https://rapidapi.com/aedbx-aedbx/api/aerodatabox) — flight schedules and status
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) — map tiles
- [Leaflet](https://leafletjs.com) · [GSAP](https://gsap.com) · [Vite](https://vitejs.dev)

## License

Released under the MIT License — see [LICENSE](LICENSE).
