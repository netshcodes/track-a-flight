/** Owns the lazily-loaded Leaflet namespace so the rest of the map layer can reach it. */
let L = null;
let promise = null;

/** Resolves once Leaflet + its CSS are loaded. Fetches the chunk at most once. */
export function loadLeaflet() {
  promise ??= import('./leafletBundle.js').then(mod => { L = mod.default; return L; });
  return promise;
}

/** The Leaflet namespace, or null before loadLeaflet() has resolved. */
export function getLeaflet() {
  return L;
}

/** Warm the chunk on user intent (search submit) so tracked mode never waits on it. */
export function prefetchLeaflet() {
  loadLeaflet().catch(() => {});
}
