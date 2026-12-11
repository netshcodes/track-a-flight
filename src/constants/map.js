/** Leaflet-independent map configuration. */

/** Neutral world view the map opens on and returns to when a flight is cleared. */
export const WORLD_VIEW = { center: [25, 10], zoom: 2 };

export const MAP_OPTIONS = {
  minZoom: 2,
  /** Cap on how far fitBounds may zoom in on a short route. */
  fitMaxZoom: 7,
  fitPadding: [80, 80],
  fitDuration: 1.2,
};

/**
 * Requested straight from the browser — tiles are <img> loads, so CORS does not apply
 * and no proxy is needed. Relaying them through a serverless function would only add
 * latency and burn invocations.
 *
 * Note this puts us under the OSM tile usage policy, which is fine at personal traffic
 * but not for anything popular. Swap in a keyed provider (MapTiler, Stadia) if it grows.
 */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_OPTIONS = {
  maxZoom: 19,
  // Keep a few extra rings of tiles loaded so the anti-meridian snap never shows blanks
  keepBuffer: 4,
  attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};

export const ROUTE_STYLE = {
  ink:    '#0A0A0A',
  origin: '#FFE500',
  dest:   '#0052FF',
};

/** Points sampled along the great-circle route polyline. */
export const ARC_STEPS = 80;
