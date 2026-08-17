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

/** Proxied through Vite (see vite.config.js) on both `server` and `preview`. */
export const TILE_URL = '/osm-tiles/{z}/{x}/{y}.png';
export const TILE_OPTIONS = {
  maxZoom: 19,
  attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors',
};

export const ROUTE_STYLE = {
  ink:    '#0A0A0A',
  origin: '#FFE500',
  dest:   '#0052FF',
};

/** Points sampled along the great-circle route polyline. */
export const ARC_STEPS = 80;
