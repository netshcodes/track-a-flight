/** Leaflet divIcon factories. Requires Leaflet to be loaded (see leafletLoader.js). */
import { ROUTE_STYLE } from '../constants/index.js';
import { getLeaflet } from './leafletLoader.js';

/** Airport label pinned beside its dot, accented in the endpoint's colour. */
export function airportIcon(code, city, accent) {
  return getLeaflet().divIcon({
    html: `<div style="
      font-family: Inter, sans-serif;
      display: inline-block;
      background: #FFFEF0;
      border: 2.5px solid ${ROUTE_STYLE.ink};
      box-shadow: 3px 3px 0 ${ROUTE_STYLE.ink};
      padding: 3px 8px 3px 8px;
      border-left: 5px solid ${accent};
      white-space: nowrap;
      margin-top: 10px;
      margin-left: 12px;
    ">
      <span style="font-weight:900; font-size:11px; letter-spacing:1.5px; color:${ROUTE_STYLE.ink}">${code}</span>
      <span style="font-weight:500; font-size:9px; color:#666; margin-left:5px">${city}</span>
    </div>`,
    className: '',
    iconSize:   [0, 0],
    iconAnchor: [0, 0],
  });
}

/** Aircraft glyph rotated to its heading. */
export function planeIcon(headingDeg) {
  return getLeaflet().divIcon({
    html: `<div style="
      font-size: 26px;
      line-height: 1;
      transform: rotate(${headingDeg - 45}deg);
      filter: drop-shadow(1px 1px 0 #000) drop-shadow(0 0 10px rgba(255,229,0,0.85));
      pointer-events: none;
    ">✈</div>`,
    className:  '',
    iconSize:   [30, 30],
    iconAnchor: [15, 15],
  });
}
