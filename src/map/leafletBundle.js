/**
 * Leaflet (~150 KB) + its stylesheet, kept behind a dynamic import boundary so both land
 * in the on-demand map chunk instead of the initial bundle. Only leafletLoader.js imports
 * this, and only when the user actually reaches tracked mode.
 *
 * Do not add a static import of this file anywhere — that pulls Leaflet back into the
 * entry chunk and silently undoes the code split.
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default L;
