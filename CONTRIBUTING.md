# Contributing

Thanks for your interest in improving Track A Flight.

## Getting set up

See [Getting started](README.md#getting-started) in the README. The short version:

```bash
npm install
cp .env.example .env     # add your RapidAPI key
npm run dev:api          # full app, including /api routes
```

Use `npm run dev:api` rather than `npm run dev` when touching anything that fetches flight data —
plain `vite` has no server side, so the API key cannot be injected and lookups fall back to demo
data.

## Before opening a pull request

```bash
npm run build            # must pass
```

Then exercise the real flow in a browser at **both** a desktop and a mobile viewport (390×844 is a
good check). The map is the part most likely to break silently, so confirm:

- tiles actually render — a route drawn over a blank background means the map is broken
- the navbar and the mobile detail sheet are not covered by the map
- the day strip is visible and clickable on mobile
- back → search → track again still works, and leaves exactly one map instance

## Commit messages

This project uses [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(map): draw the aircraft from its live position
fix(api): resolve endpoint from req.url instead of req.query.path
chore: bump vite to 5.4
docs: document the airport shard pipeline
```

Common scopes: `api`, `map`, `ui`, `util`, `core`, `services`, `animation`, `airports`.

Write the body to explain *why*, not what — the diff already says what. If a change alters
deployment requirements, add a `BREAKING CHANGE:` footer.

## Architectural rules

These are not stylistic preferences; breaking them has caused real bugs.

1. **Every pure function lives in `src/util/`** and is exported through
   [`src/util/index.js`](src/util/index.js). Nothing in `util/` may touch the DOM, the network,
   Leaflet or React.
2. **One component per file.** No sub-components declared alongside another component.
3. **Network I/O belongs in `src/services/`.** Components and `util/` never call `fetch`.
4. **Secrets never reach the client.** Anything requiring a key goes through `api/`.
5. **Do not statically import `src/map/leafletBundle.js`.** It is reached only through the dynamic
   import in [`leafletLoader.js`](src/map/leafletLoader.js); a static import pulls ~150 KB of
   Leaflet back into the entry chunk and silently undoes the code split. Check `dist/index.html`
   for an unexpected `modulepreload` if you suspect this.
6. **Never move dynamic classes onto the element Leaflet mounts into.** See the comment in
   [`src/components/FlightMap.jsx`](src/components/FlightMap.jsx) — React rewriting that
   `className` wipes Leaflet's own classes and collapses every tile to zero width.

## Performance expectations

The initial load is intentionally small. If a change pushes the entry chunk up noticeably, say so in
the pull request with before/after numbers from `npm run build`.

- Leaflet and GSAP must stay out of the initial bundle
- the airport database must stay sharded — never fetch the whole set
- avoid adding dependencies that duplicate something already present

## Reporting bugs

[Open an issue](https://github.com/netshdev/track-a-flight/issues) with:

- the flight number you searched
- viewport size, or that it is mobile
- the output of `curl <your-host>/api/flight/BA112`, which separates a configuration problem from an
  application one
- any console errors
