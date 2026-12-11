/**
 * Imperative wrapper around the single Leaflet map instance.
 *
 * React owns the container element but never the map itself — see FlightMap.jsx for why
 * the mount node's className has to stay constant.
 */
import {
  ARC_STEPS, MAP_OPTIONS, ROUTE_STYLE, TILE_OPTIONS, TILE_URL, WORLD_VIEW,
} from '../constants/index.js';
import { bearing, gcArc, hasPlottableRoute } from '../util/index.js';
import { airportIcon, planeIcon } from './icons.js';
import { getLeaflet, loadLeaflet, prefetchLeaflet } from './leafletLoader.js';

let map = null;
let tileLayer = null;
let flightLayers = [];
let onResize = null;

export { prefetchLeaflet as prefetchMap };

function ensureTileLayer() {
  if (tileLayer || !map) return;
  tileLayer = getLeaflet().tileLayer(TILE_URL, TILE_OPTIONS).addTo(map);
}

function clearFlightLayers() {
  flightLayers.forEach(layer => { try { map?.removeLayer(layer); } catch (_) {} });
  flightLayers = [];
}

/** Create the map on `container`, loading Leaflet first. Safe to call repeatedly. */
export async function initMap(container) {
  await loadLeaflet();
  const L = getLeaflet();

  // If a map already exists on THIS container, reuse it (handles StrictMode double-invoke)
  if (map) {
    try {
      if (map.getContainer() === container) return map;
    } catch (_) {}
    // Container changed (e.g. HMR) — destroy the old map first
    destroyMap();
  }

  map = L.map(container, {
    zoomControl:        false,
    attributionControl: false,
    center:             WORLD_VIEW.center,
    zoom:               WORLD_VIEW.zoom,
    minZoom:            MAP_OPTIONS.minZoom,
  });

  // Loop the world horizontally. After any pan, a center outside one world copy is
  // shifted back by a world width, so the jump is at most the overshoot of one gesture
  // (worldCopyJump only reacts to drags longer than half a world, which slow drags skip).
  map.on('moveend', () => {
    const center = map.getCenter();
    if (center.lng > 180) map.setView([center.lat, center.lng - 360], map.getZoom(), { animate: false });
    else if (center.lng < -180) map.setView([center.lat, center.lng + 360], map.getZoom(), { animate: false });
  });

  // Tiles are attached later, by ensureTileLayer() — see the note in drawFlight().

  L.control.zoom({ position: 'bottomleft' }).addTo(map);
  L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);

  // One listener for the lifetime of the module — re-initialising must not stack them up
  if (!onResize) {
    onResize = () => map?.invalidateSize();
    window.addEventListener('resize', onResize);
  }

  return map;
}

/**
 * Draw one flight's route and return the layers it created. `onSelect` makes the
 * aircraft marker clickable; `labels` can be turned off when many flights share the map.
 */
function renderFlight(flight, { onSelect, labels = true } = {}) {
  const L = getLeaflet();
  const { origin: o, destination: d, progress } = flight;
  const arc = gcArc(o.lat, o.lng, d.lat, d.lng, ARC_STEPS);
  const flownIdx = Math.max(1, Math.min(arc.length - 1, Math.round(progress * arc.length)));

  // Flown segment — solid; remaining — dashed and dim
  const flown = L.polyline(arc.slice(0, flownIdx + 1), {
    color: ROUTE_STYLE.dest, weight: 3.5, opacity: 0.95,
    lineJoin: 'round', lineCap: 'round',
  }).addTo(map);

  const remaining = L.polyline(arc.slice(flownIdx), {
    color: ROUTE_STYLE.dest, weight: 2, opacity: 0.35,
    dashArray: '10 7',
  }).addTo(map);

  const originDot = L.circleMarker([o.lat, o.lng], {
    radius: 8, color: ROUTE_STYLE.ink, weight: 2.5,
    fillColor: ROUTE_STYLE.origin, fillOpacity: 1,
  }).addTo(map);

  const destDot = L.circleMarker([d.lat, d.lng], {
    radius: 8, color: ROUTE_STYLE.ink, weight: 2.5,
    fillColor: ROUTE_STYLE.dest, fillOpacity: 1,
  }).addTo(map);

  const labels_ = labels ? [
    L.marker([o.lat, o.lng], {
      icon: airportIcon(o.code, o.city, ROUTE_STYLE.origin),
      interactive: false, zIndexOffset: 500,
    }).addTo(map),
    L.marker([d.lat, d.lng], {
      icon: airportIcon(d.code, d.city, ROUTE_STYLE.dest),
      interactive: false, zIndexOffset: 500,
    }).addTo(map),
  ] : [];

  // Aircraft sits at the flown/remaining boundary, pointing along the track
  const at   = arc[flownIdx];
  const prev = arc[Math.max(0, flownIdx - 1)];
  const plane = L.marker(at, {
    icon: planeIcon(bearing(prev[0], prev[1], at[0], at[1])),
    zIndexOffset: 1000,
  }).addTo(map);

  if (onSelect) {
    plane.on('click', () => onSelect(flight));
    plane.bindTooltip(flight.flightNumber, { direction: 'top', offset: [0, -12] });
    const el = plane.getElement();
    if (el) el.style.cursor = 'pointer';
  }

  return [flown, remaining, originDot, destDot, ...labels_, plane];
}

/**
 * Draw a flight's route, replacing whatever was drawn before.
 *
 * Pass `animate: false` when the map is still hidden behind an overlay — an animated fit
 * requests intermediate-zoom tiles and then cancels them (net::ERR_ABORTED) for frames
 * nobody sees.
 */
export function drawFlight(flight, { animate = true } = {}) {
  if (!map) return;
  const L = getLeaflet();

  // Attach tiles only once the view is about to be positioned. Leaflet needs a
  // center/zoom before a layer can be added, so the map is created on the world view —
  // attaching tiles there would fire a batch of world-zoom requests that the fitBounds
  // below cancels a moment later.
  ensureTileLayer();
  if (!flight) return;

  clearFlightLayers();
  if (!hasPlottableRoute(flight)) {
    setTimeout(() => map?.invalidateSize(), 100);
    return;
  }

  flightLayers = renderFlight(flight);

  const { origin: o, destination: d } = flight;
  map.fitBounds(L.latLngBounds([[o.lat, o.lng], [d.lat, d.lng]]), {
    padding:  MAP_OPTIONS.fitPadding,
    maxZoom:  MAP_OPTIONS.fitMaxZoom,
    duration: MAP_OPTIONS.fitDuration,
    animate,
  });

  // Trigger resize in case the container changed size while it was hidden
  setTimeout(() => map?.invalidateSize(), 100);
}

/**
 * Draw every flight at once (the fleet view). Each aircraft marker calls
 * `onSelect(flight)`, so the caller owns what clicking a plane does.
 */
export function drawFleet(flights, onSelect) {
  if (!map) return;
  ensureTileLayer();
  clearFlightLayers();

  const points = [];
  const showLabels = flights.length <= 6; // avoid a wall of airport tags on live fleets
  for (const flight of flights) {
    if (!hasPlottableRoute(flight)) continue;
    flightLayers.push(...renderFlight(flight, { onSelect, labels: showLabels }));
    points.push(
      [flight.origin.lat, flight.origin.lng],
      [flight.destination.lat, flight.destination.lng],
    );
  }

  if (points.length) {
    map.fitBounds(getLeaflet().latLngBounds(points), {
      padding:  MAP_OPTIONS.fitPadding,
      maxZoom:  MAP_OPTIONS.fitMaxZoom,
      duration: MAP_OPTIONS.fitDuration,
    });
  }

  setTimeout(() => map?.invalidateSize(), 100);
}

/** Remove the drawn route and return to the neutral world view. */
export function clearMap() {
  clearFlightLayers();
  // Jump, don't animate. The container is being hidden as we run, so nobody sees this
  // reset — and an animated zoom would request a run of intermediate tiles, then prune
  // them mid-flight and cancel the requests (a burst of net::ERR_ABORTED PNGs).
  if (map) map.setView(WORLD_VIEW.center, WORLD_VIEW.zoom, { animate: false });
}

export function destroyMap() {
  if (map) {
    try { map.remove(); } catch (_) {}
    map = null;
    tileLayer = null;
    flightLayers = [];
  }
  if (onResize) {
    window.removeEventListener('resize', onResize);
    onResize = null;
  }
}

export function invalidateMapSize() {
  map?.invalidateSize();
}
